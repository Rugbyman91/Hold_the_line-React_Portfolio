// Faction analysis: why are some factions stronger than others in the run simulation?
// Reuses the line-ups the run simulation chose (sim/results/runs/normal/*_waves.csv, made with
// npm run sim:runs -- --runs=60 --out=normal) and lets them fight the waves again with changes:
//
//   1. stats:  every character against the same class in the other factions
//   2. usage:  which characters the player model fields, random shop vs perfect shop
//   3. skills: the same line-ups with no skills, or with the skills of another faction
//              (same class, same evolved state; race, stats and Rivalry stay)
//   4. per character: its skill switched off in the line-ups that have it
//   5. matchups: player skills and enemy skills on/off, per player × enemy faction
//
// The chance to win a run = the product of the 20 wave winrates of one run's line-ups (as in runs.js).
//
// Run:   npm run sim:analyse                  all parts
//        npm run sim:analyse -- --runs=10     line-ups of this many runs per matchup (default 10)
//        npm run sim:analyse -- --battles=30  battles per line-up and wave (default 30)
//        npm run sim:analyse -- --shop=perfect   only the line-ups of one shop mode
// Output: a report in the terminal + CSV files in sim/results/analyse/.

import { factions } from "../src/data/characters"
import { skillsOf, SKILLS } from "../src/game/skills/skills"
import { seed, fight, mean, pad, lpad, writeCsv as writeCsvTo, progress } from "./lib"
import { CLASSES, characterOf, NO_SKILLS, loadRuns as loadRunsFrom, enemyBoard } from "./lineups"

const args = process.argv.slice(2)
const option = name => args.find(a => a.startsWith(`--${name}=`))?.split("=")[1]
const RUNS = Number(option("runs") ?? 10)
const BATTLES = Number(option("battles") ?? 30)
const SHOPS = option("shop")?.split(",") ?? ["perfect", "random"]
const SOURCE = option("from") ?? "sim/results/runs/normal"
const OUT_DIR = "sim/results/analyse"
const SEED = 20261210
const WAVES = Array.from({ length: 20 }, (_, i) => i + 1)
const writeCsv = (name, header, rows) => writeCsvTo(OUT_DIR, name, header, rows)
const pp = v => (v * 100).toFixed(1)

const worth = c => Math.sqrt(c.hp * c.strength)
const skillName = id => skillsOf(id).map(s => SKILLS[s].name).join(" + ")

// ---------------------------------------------------------------------------
// The line-ups of the run simulation: runs[shop][player] = [{ enemy, boards: [20 boards] }]
// ---------------------------------------------------------------------------
const loadRuns = shop => loadRunsFrom(`${SOURCE}/${shop}_waves.csv`, RUNS)

// ---------------------------------------------------------------------------
// Battles: the same dice for every variant of a line-up (seeds)
// ---------------------------------------------------------------------------
const withSkillsOf = (unit, race) => (unit ? { ...unit, id: race === null ? NO_SKILLS : characterOf(race, unit.class, unit.evolved).id } : null)

function winrate(board, enemy, seedBase) {
    let score = 0
    for (let k = 0; k < BATTLES; k++) {
        seed(seedBase + k * 7919)
        score += fight(board, enemy.map(u => (u ? { ...u } : null)), { aStarts: true }).score
    }
    return score / BATTLES
}

// Per run: the winrate of every wave; returns { perWave: [20 means], chance: mean of the products }
function measure(runs, player, transform, { enemySkills = true } = {}) {
    const perWave = WAVES.map(() => [])
    const chances = []
    runs.forEach((run, r) => {
        let product = 1
        run.boards.forEach((board, i) => {
            const p = winrate(board.map(transform), enemyBoard(player, run.enemy, i + 1, enemySkills), SEED + r * 1000 + i * 37)
            perWave[i].push(p)
            product *= p
        })
        chances.push(product)
    })
    return { perWave: perWave.map(mean), chance: mean(chances) }
}

// ---------------------------------------------------------------------------
// 1. Stats per character against its class in the other factions
// ---------------------------------------------------------------------------
function reportStats() {
    console.log(`\n=== 1. Stats: √(hp × str) of every character as % of its class's mean over the 7 factions (price in brackets) ===`)
    console.log(`  ${pad("class (tier)", 14)}${factions.map(f => lpad(f, 11)).join("")}`)
    const rows = []
    for (const cls of CLASSES) {
        const chars = factions.map(f => characterOf(f, cls, false))
        const avg = mean(chars.map(worth))
        console.log(`  ${pad(`${cls} (${chars[0].tier})`, 14)}${chars.map(c => lpad(`${Math.round(worth(c) / avg * 100)} (${c.price})`, 11)).join("")}`)
        chars.forEach(c => rows.push([c.race, cls, c.tier, c.name, c.hp, c.strength, c.price, worth(c), worth(c) / avg, worth(characterOf(c.race, cls, true))]))
    }
    console.log(`  per gold (√(hp × str) / price, mean over the classes):`)
    console.log(`  ${pad("", 14)}${factions.map(f => lpad(mean(CLASSES.map(cls => { const c = characterOf(f, cls, false); return worth(c) / c.price })).toFixed(1), 11)).join("")}`)
    writeCsv("1_stats", ["race", "class", "tier", "name", "hp", "strength", "price", "worth", "vs_class_mean", "evolved_worth"], rows)
}

// ---------------------------------------------------------------------------
// 2. Usage: share of the line-ups a character is in, at some waves
// ---------------------------------------------------------------------------
function reportUsage(all) {
    const at = [6, 10, 15, 20]
    console.log(`\n=== 2. Usage: % of line-ups with the character (base or evolved), waves ${at.join(", ")}; random shop / perfect shop ===`)
    const rows = []
    for (const player of factions) {
        console.log(`  ${player}`)
        for (const cls of CLASSES) {
            const c = characterOf(player, cls, false)
            const share = (shop, w) => {
                const runs = all[shop]?.[player] ?? []
                return mean(runs.map(run => (run.boards[w - 1].some(u => u && u.id === c.id) ? 1 : 0)))
            }
            const cells = at.map(w => `${lpad(Math.round(share("random", w) * 100), 4)}/${pad(Math.round(share("perfect", w) * 100), 3)}`)
            console.log(`    ${pad(`${c.name} (T${c.tier} ${cls})`, 34)}${cells.join(" ")}`)
            rows.push([player, cls, c.tier, c.name, ...at.flatMap(w => [share("random", w), share("perfect", w)])])
        }
    }
    writeCsv("2_usage", ["race", "class", "tier", "name", ...at.flatMap(w => [`random_w${w}`, `perfect_w${w}`])], rows)
}

// ---------------------------------------------------------------------------
// 3. Skills: own, none, or another faction's
// ---------------------------------------------------------------------------
function testSkills(all, shop) {
    const result = {} // result[player][source] = { perWave, chance }; source = faction or "none"
    const sources = ["none", ...factions]
    let done = 0
    for (const player of factions) {
        result[player] = {}
        for (const source of sources) {
            result[player][source] = measure(all[shop][player], player, u => withSkillsOf(u, source === "none" ? null : source))
            progress(`3. skills (${shop})`, ++done, factions.length * sources.length)
        }
    }
    return result
}

function reportSkills(result, shop) {
    console.log(`\n=== 3. Skills (${shop} shop line-ups): chance to win a run (%). Rows: the faction's units (stats, race); columns: whose skills they get ===`)
    console.log(`  ${pad("stats \\ skills", 15)}${lpad("none", 7)}${factions.map(f => lpad(f, 8)).join("")}`)
    const rows = []
    for (const player of factions) {
        const r = result[player]
        console.log(`  ${pad(player, 15)}${lpad(pp(r.none.chance), 7)}${factions.map(f => lpad(`${pp(r[f].chance)}${f === player ? "*" : ""}`, 8)).join("")}`)
        rows.push([player, r.none.chance, ...factions.map(f => r[f].chance)])
    }
    console.log(`  (* = own skills, the real game)`)
    console.log(`  Mean per skill set (over all stat sets): ${factions.map(f => `${f} ${pp(mean(factions.map(p => result[p][f].chance)))}`).join(", ")}`)
    console.log(`  Skill value per faction (own − none): ${factions.map(f => `${f} ${pp(result[f][f].chance - result[f].none.chance)}`).join(", ")}`)
    writeCsv(`3_skills_${shop}`, ["stats_faction", "no_skills", ...factions.map(f => `skills_${f}`)], rows)

    console.log(`  Winrate per wave (%) with own skills / no skills:`)
    console.log(`  ${pad("", 8)}${WAVES.map(w => lpad(`w${w}`, 8)).join("")}`)
    for (const player of factions) {
        const r = result[player]
        console.log(`  ${pad(player, 8)}${WAVES.map(w => lpad(`${Math.round(r[player].perWave[w - 1] * 100)}/${Math.round(r.none.perWave[w - 1] * 100)}`, 8)).join("")}`)
    }
}

// ---------------------------------------------------------------------------
// 4. Per character: its own skill switched off, in the line-ups that have it
// ---------------------------------------------------------------------------
function testCharacters(all, shop) {
    const rows = []
    let done = 0
    for (const player of factions) {
        const runs = all[shop][player]
        for (const cls of CLASSES) {
            const c = characterOf(player, cls, false)
            let on = 0, off = 0, n = 0
            runs.forEach((run, r) => run.boards.forEach((board, i) => {
                if (!board.some(u => u && u.id === c.id)) return
                const enemy = enemyBoard(player, run.enemy, i + 1)
                const s = SEED + r * 1000 + i * 37
                on += winrate(board, enemy, s)
                off += winrate(board.map(u => (u && u.id === c.id ? { ...u, id: NO_SKILLS } : u)), enemy, s)
                n++
            }))
            rows.push({ player, cls, c, n, effect: n ? (on - off) / n : NaN })
            progress(`4. characters (${shop})`, ++done, factions.length * CLASSES.length)
        }
    }
    return rows
}

function reportCharacters(rows, shop) {
    console.log(`\n=== 4. Skill per character (${shop} shop line-ups): winrate with − without its skill, in pp, mean over the waves it fights in ===`)
    for (const player of factions) {
        const own = rows.filter(r => r.player === player)
        console.log(`  ${pad(player, 7)} ${own.map(r => `${r.c.name} ${Number.isFinite(r.effect) ? (r.effect * 100).toFixed(1) : "-"}`).join(", ")}`)
    }
    writeCsv(`4_characters_${shop}`, ["race", "class", "tier", "name", "skill", "boards", "effect_pp"],
        rows.map(r => [r.player, r.cls, r.c.tier, r.c.name, skillName(r.c.id), r.n, r.effect]))
}

// ---------------------------------------------------------------------------
// 5. Matchups: player × enemy faction, skills on/off on either side
// ---------------------------------------------------------------------------
function testMatchups(all, shop) {
    const cases = [
        ["both on", u => u, true],
        ["player off", u => withSkillsOf(u, null), true],
        ["enemy off", u => u, false],
        ["both off", u => withSkillsOf(u, null), false],
    ]
    const result = {}
    let done = 0
    for (const player of factions) {
        for (const enemy of factions.filter(e => e !== player)) {
            const runs = all[shop][player].filter(run => run.enemy === enemy)
            result[`${player}>${enemy}`] = Object.fromEntries(cases.map(([name, transform, enemySkills]) =>
                [name, measure(runs, player, transform, { enemySkills }).chance]))
            progress(`5. matchups (${shop})`, ++done, factions.length * (factions.length - 1))
        }
    }
    return { result, cases: cases.map(c => c[0]) }
}

function reportMatchups({ result, cases }, shop) {
    console.log(`\n=== 5. Matchups (${shop} shop line-ups): chance to win a run (%), player (rows) vs enemy (columns) ===`)
    for (const name of cases) {
        console.log(`  -- skills ${name}`)
        console.log(`  ${pad("", 8)}${factions.map(f => lpad(f, 8)).join("")}`)
        for (const player of factions) {
            console.log(`  ${pad(player, 8)}${factions.map(e => lpad(e === player ? "-" : pp(result[`${player}>${e}`][name]), 8)).join("")}`)
        }
    }
    writeCsv(`5_matchups_${shop}`, ["player", "enemy", ...cases.map(c => c.replace(" ", "_"))],
        Object.entries(result).map(([key, r]) => [...key.split(">"), ...cases.map(c => r[c])]))
}

// ---------------------------------------------------------------------------
const started = Date.now()
console.log(`Faction analysis on the line-ups of ${SOURCE}: ${RUNS} runs per matchup, ${BATTLES} battles per line-up and wave`)
const all = Object.fromEntries(["perfect", "random"].map(shop => [shop, loadRuns(shop)]))
reportStats()
reportUsage(all)
for (const shop of SHOPS) {
    reportSkills(testSkills(all, shop), shop)
    reportCharacters(testCharacters(all, shop), shop)
    reportMatchups(testMatchups(all, shop), shop)
}
console.log(`\n(${((Date.now() - started) / 1000).toFixed(0)} s) CSV files in ${OUT_DIR}/`)
