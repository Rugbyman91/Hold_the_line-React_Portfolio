// Balance simulation, as described in Extra/sim.md.
// Uses the game's own data, battle engine and skills (imported, never copied).
//
// Run:   npm run sim              (full: 5000 battles per character per budget for test A)
//        npm run sim -- --quick   (about 10x fewer battles, for a fast impression)
// Output: a report in the terminal + raw results as CSV (";" separated) in sim/results/.

import { mkdirSync, writeFileSync } from "node:fs"
import { baseCharacters, evolutionCharacters, factions } from "../src/data/characters"
import { createBattle, startBattle, takeTurn, battleOutcome } from "../src/game/battle"
import { initSkills } from "../src/game/skills/skillEngine"
import { skillsOf, SKILLS } from "../src/game/skills/skills"
import { TEAM_SIZE, ROW_SIZE } from "../src/game/constants"

const QUICK = process.argv.includes("--quick")
const BUDGETS = [4, 8, 14, 22]
const N_CHARACTER = QUICK ? 500 : 5000 // test A, per character per budget
const N_RACE = QUICK ? 200 : 2000 // test B, per race pair per budget
const N_EVOLUTION = QUICK ? 300 : 3000 // test C, per character per comparison
const N_SKILL = QUICK ? 300 : 2000 // test D, per character per budget (paired)
const EVO_CHANCE = 0.35
const MAX_ATTACKS = 400 // simulation only: a longer battle counts as a draw
const FILLER_BUDGET = 8 // test C: the same random filler on both sides
const OUT_DIR = "sim/results"

const evolvedOf = Object.fromEntries(evolutionCharacters.map(c => [c.id, c]))
const pick = list => list[Math.floor(Math.random() * list.length)]

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

// Random purchases within the budget until nothing is affordable or the team has 8 units.
// Every purchase has a 35% chance to be an evolved version (3x the price) if affordable.
function buyTeam(pool, budget, { forced = null, maxUnits = TEAM_SIZE } = {}) {
    const units = []
    let gold = budget
    if (forced) { units.push(forced); gold -= forced.price }

    while (units.length < maxUnits) {
        const affordable = pool.filter(c => c.price <= gold)
        if (!affordable.length) break
        const character = pick(affordable)
        if (character.price * 3 <= gold && Math.random() < EVO_CHANCE) {
            units.push(evolvedOf[character.id]); gold -= character.price * 3
        } else {
            units.push(character); gold -= character.price
        }
    }
    return units
}

// Rule of thumb: the half (rounded up, max 4) with the most hp in the frontline
function placeTeam(units) {
    const sorted = [...units].sort((a, b) => b.hp - a.hp)
    const frontCount = Math.min(ROW_SIZE, Math.ceil(sorted.length / 2))
    const board = Array(TEAM_SIZE).fill(null)
    sorted.forEach((unit, i) => {
        board[i < frontCount ? i : ROW_SIZE + (i - frontCount)] = unit
    })
    return board
}

// ---------------------------------------------------------------------------
// One battle with the real engine. Who starts is random (in the game the player
// always starts; here the sides are symmetric, so a coin flip keeps it fair).
// disabledSkillsOf: a character id whose skills are switched off in team A (test D).
// ---------------------------------------------------------------------------
function fight(unitsA, unitsB, { disabledSkillsOf = null } = {}) {
    const aStarts = Math.random() < 0.5
    const boardA = placeTeam(unitsA)
    const boardB = placeTeam(unitsB)
    const battle = createBattle({ team: aStarts ? boardA : boardB, enemy: aStarts ? boardB : boardA })
    const aIndex = aStarts ? 0 : 1

    if (disabledSkillsOf !== null) {
        for (const unit of battle.teams[aIndex]) if (unit.id === disabledSkillsOf) initSkills(unit, [])
    }

    startBattle(battle)
    let side = 0, attacks = 0, rounds = 0
    const cycled = [false, false]

    while (true) {
        const outcome = battleOutcome(battle)
        if (outcome) {
            const winnerIndex = outcome === "win" ? 0 : 1
            return { score: winnerIndex === aIndex ? 1 : 0, draw: false, attacks, rounds }
        }
        if (attacks >= MAX_ATTACKS) return { score: 0.5, draw: true, attacks, rounds }

        const before = battle.lastSlot[side]
        takeTurn(battle, side)
        attacks++
        if (battle.lastSlot[side] <= before) cycled[side] = true // back at the start: a full cycle
        if (cycled[0] && cycled[1]) { rounds++; cycled[0] = cycled[1] = false }
        side = 1 - side
    }
}

// ---------------------------------------------------------------------------
// Statistics helpers
// ---------------------------------------------------------------------------
const mean = values => values.reduce((a, b) => a + b, 0) / values.length
const sd = values => { const m = mean(values); return Math.sqrt(mean(values.map(v => (v - m) ** 2))) }
const pct = v => `${(v * 100).toFixed(1)}%`
const pad = (text, n) => String(text).padEnd(n)
const classes = [...new Set(baseCharacters.map(c => c.class))]

function writeCsv(name, header, rows) {
    mkdirSync(OUT_DIR, { recursive: true })
    const csv = [header, ...rows].map(row => row.map(v => (typeof v === "number" ? String(v).replace(".", ",") : v)).join(";")).join("\n")
    writeFileSync(`${OUT_DIR}/${name}.csv`, csv + "\n")
}

function progress(label, done, total) {
    process.stderr.write(`\r${label}: ${Math.round((done / total) * 100)}%   `)
    if (done === total) process.stderr.write("\n")
}

// ---------------------------------------------------------------------------
// Test A: characters in mixed teams (+ test E: battle duration)
// ---------------------------------------------------------------------------
function testCharacters() {
    const results = []
    const duration = Object.fromEntries(BUDGETS.map(b => [b, { attacks: 0, rounds: 0, n: 0, draws: 0 }]))

    baseCharacters.forEach((character, i) => {
        const perBudget = {}
        for (const budget of BUDGETS) {
            if (character.price > budget) continue
            let score = 0, draws = 0
            for (let n = 0; n < N_CHARACTER; n++) {
                const r = fight(buyTeam(baseCharacters, budget, { forced: character }), buyTeam(baseCharacters, budget))
                score += r.score; if (r.draw) draws++
                const d = duration[budget]; d.attacks += r.attacks; d.rounds += r.rounds; d.n++; if (r.draw) d.draws++
            }
            perBudget[budget] = { winrate: score / N_CHARACTER, draws }
        }
        const winrates = Object.values(perBudget).map(r => r.winrate)
        results.push({ character, perBudget, winrate: mean(winrates), draws: Object.values(perBudget).reduce((a, r) => a + r.draws, 0) })
        progress("Test A (characters)", i + 1, baseCharacters.length)
    })
    return { results, duration }
}

// ---------------------------------------------------------------------------
// Test B: races, mono-race against mono-race (never the same race)
// ---------------------------------------------------------------------------
function testRaces() {
    const score = Object.fromEntries(factions.map(r => [r, Object.fromEntries(BUDGETS.map(b => [b, { score: 0, n: 0, draws: 0 }]))]))
    const pools = Object.fromEntries(factions.map(r => [r, baseCharacters.filter(c => c.race === r)]))
    const pairs = factions.flatMap((a, i) => factions.slice(i + 1).map(b => [a, b]))
    let done = 0

    for (const budget of BUDGETS) {
        for (const [a, b] of pairs) {
            for (let n = 0; n < N_RACE; n++) {
                const r = fight(buyTeam(pools[a], budget), buyTeam(pools[b], budget))
                score[a][budget].score += r.score; score[a][budget].n++
                score[b][budget].score += 1 - r.score; score[b][budget].n++
                if (r.draw) { score[a][budget].draws++; score[b][budget].draws++ }
            }
            progress("Test B (races)", ++done, BUDGETS.length * pairs.length)
        }
    }
    return score
}

// ---------------------------------------------------------------------------
// Test C: evolution. 1 evolved + filler against 2 (and 3) loose copies + the same filler
// ---------------------------------------------------------------------------
function testEvolution() {
    return baseCharacters.map((character, i) => {
        const result = { character, vs2: 0, vs3: 0 }
        for (const copies of [2, 3]) {
            let score = 0
            for (let n = 0; n < N_EVOLUTION; n++) {
                const filler = buyTeam(baseCharacters, FILLER_BUDGET, { maxUnits: TEAM_SIZE - copies })
                const evolvedSide = [evolvedOf[character.id], ...filler]
                const looseSide = [...Array(copies).fill(character), ...filler]
                score += fight(evolvedSide, looseSide).score
            }
            result[`vs${copies}`] = score / N_EVOLUTION
        }
        progress("Test C (evolution)", i + 1, baseCharacters.length)
        return result
    })
}

// ---------------------------------------------------------------------------
// Test D: the effect of each character's own skill (paired: same teams, skill on/off)
// ---------------------------------------------------------------------------
function testSkills() {
    return baseCharacters.map((character, i) => {
        let on = 0, off = 0, n = 0
        for (const budget of BUDGETS) {
            if (character.price > budget) continue
            for (let k = 0; k < N_SKILL; k++) {
                const a = buyTeam(baseCharacters, budget, { forced: character })
                const b = buyTeam(baseCharacters, budget)
                on += fight(a, b).score
                off += fight(a, b, { disabledSkillsOf: character.id }).score
                n++
            }
        }
        progress("Test D (skills)", i + 1, baseCharacters.length)
        return { character, skills: skillsOf(character.id).map(id => SKILLS[id].name).join(" + "), on: on / n, off: off / n, effect: (on - off) / n }
    })
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
const started = Date.now()
const { results: chars, duration } = testCharacters()
const races = testRaces()
const evolution = testEvolution()
const skills = testSkills()

const label = c => `${c.race} ${c.class} (${c.name})`
const winrates = chars.map(r => r.winrate)
const sorted = [...chars].sort((a, b) => b.winrate - a.winrate)

console.log(`\n=== BALANCE SIMULATION ${QUICK ? "(quick)" : ""} — ${((Date.now() - started) / 1000).toFixed(0)}s ===`)
console.log(`Limits: random purchases (no synergy-seeking player), rule-of-thumb placement, no tiers per wave.`)

console.log(`\n--- Test A: characters (mixed teams), average over the budgets they are affordable in ---`)
console.log(`mean ${pct(mean(winrates))}  sd ${(sd(winrates) * 100).toFixed(1)}  min ${pct(Math.min(...winrates))}  max ${pct(Math.max(...winrates))}  draws ${chars.reduce((a, r) => a + r.draws, 0)}`)
console.log(`Top 6:`); sorted.slice(0, 6).forEach(r => console.log(`  ${pad(pct(r.winrate), 7)} ${label(r.character)}`))
console.log(`Bottom 6:`); sorted.slice(-6).reverse().forEach(r => console.log(`  ${pad(pct(r.winrate), 7)} ${label(r.character)}`))

console.log(`\nPer class (mixed):`)
classes.forEach(cls => console.log(`  ${pad(cls, 10)} ${pct(mean(chars.filter(r => r.character.class === cls).map(r => r.winrate)))}`))
console.log(`Per race (mixed):`)
factions.forEach(race => console.log(`  ${pad(race, 10)} ${pct(mean(chars.filter(r => r.character.race === race).map(r => r.winrate)))}`))

console.log(`\n--- Test B: races, mono against mono ---`)
console.log(`  ${pad("race", 10)} ${BUDGETS.map(b => pad(`${b} gold`, 9)).join("")} draws`)
factions.forEach(race => console.log(`  ${pad(race, 10)} ${BUDGETS.map(b => pad(pct(races[race][b].score / races[race][b].n), 9)).join("")} ${BUDGETS.reduce((a, b) => a + races[race][b].draws, 0)}`))

console.log(`\n--- Test C: evolution (1 evolved vs 2 / 3 loose copies, same filler). Target 70-80% / 30-40% ---`)
classes.forEach(cls => {
    const rows = evolution.filter(r => r.character.class === cls)
    console.log(`  ${pad(cls, 10)} vs 2: ${pad(pct(mean(rows.map(r => r.vs2))), 7)} vs 3: ${pct(mean(rows.map(r => r.vs3)))}`)
})

console.log(`\n--- Test D: effect of the own skill (paired, in percentage points) ---`)
const bySkill = [...skills].sort((a, b) => b.effect - a.effect)
console.log(`Strongest 8:`); bySkill.slice(0, 8).forEach(r => console.log(`  ${pad(`+${(r.effect * 100).toFixed(1)}`, 7)} ${pad(r.skills, 24)} ${label(r.character)}`))
console.log(`Weakest 8:`); bySkill.slice(-8).reverse().forEach(r => console.log(`  ${pad((r.effect * 100).toFixed(1), 7)} ${pad(r.skills, 24)} ${label(r.character)}`))

console.log(`\n--- Test E: battle duration ---`)
BUDGETS.forEach(b => { const d = duration[b]; console.log(`  ${pad(`${b} gold`, 8)} ${pad((d.rounds / d.n).toFixed(1), 5)} full rounds  ${(d.attacks / d.n).toFixed(1)} turns  draws ${d.draws}`) })

// Raw results
writeCsv("characters", ["id", "race", "class", "name", "price", ...BUDGETS.map(b => `winrate_${b}`), "winrate", "draws"],
    chars.map(r => [r.character.id, r.character.race, r.character.class, r.character.name, r.character.price,
        ...BUDGETS.map(b => r.perBudget[b] ? +r.perBudget[b].winrate.toFixed(4) : ""), +r.winrate.toFixed(4), r.draws]))
writeCsv("races_mono", ["race", ...BUDGETS.map(b => `winrate_${b}`), "draws"],
    factions.map(race => [race, ...BUDGETS.map(b => +(races[race][b].score / races[race][b].n).toFixed(4)), BUDGETS.reduce((a, b) => a + races[race][b].draws, 0)]))
writeCsv("evolution", ["id", "race", "class", "name", "vs2", "vs3"],
    evolution.map(r => [r.character.id, r.character.race, r.character.class, r.character.name, +r.vs2.toFixed(4), +r.vs3.toFixed(4)]))
writeCsv("skills", ["id", "race", "class", "name", "skills", "with_skill", "without_skill", "effect"],
    skills.map(r => [r.character.id, r.character.race, r.character.class, r.character.name, r.skills, +r.on.toFixed(4), +r.off.toFixed(4), +r.effect.toFixed(4)]))
writeCsv("duration", ["budget", "rounds", "turns", "draws"],
    BUDGETS.map(b => [b, +(duration[b].rounds / duration[b].n).toFixed(2), +(duration[b].attacks / duration[b].n).toFixed(2), duration[b].draws]))
console.log(`\nCSV files written to ${OUT_DIR}/`)
