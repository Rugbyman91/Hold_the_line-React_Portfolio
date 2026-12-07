// Balance simulation, as described in Extra/SIMULATIE.md.
// Uses the game's own data, battle engine and skills (imported, never copied).
//
// Run:   npm run sim                      all tests (A-H)
//        npm run sim -- --quick           30% of the battle counts
//        npm run sim -- --tune            tier tuning (OVERHAUL.md §8) + evolution check, then all tests
//        npm run sim -- --only=A,D        only some tests
//        npm run sim -- --seed=123        another random seed
//        npm run sim -- --out=before      CSV files in sim/results/before/
//        npm run sim -- --only=H --tune-waves   wave scale tuning (BLUEPRINTS-HEROES.md §7.4), then test H
// Output: a report in the terminal + CSV files (";" separated) in sim/results/.

import { mkdirSync, writeFileSync } from "node:fs"
import * as gameData from "../src/data/characterData"
import { buildRoster, factions } from "../src/data/characters"
import { waveBlueprints, waveGold, getWave, BLUEPRINT_KEYS } from "../src/data/waves"
import { createBattle, startBattle, takeTurn, battleOutcome } from "../src/game/battle"
import { initSkills, canFight } from "../src/game/skills/skillEngine"
import { skillsOf, SKILLS } from "../src/game/skills/skills"
import { getTier } from "../src/game/rules"
import { TEAM_SIZE, ROW_SIZE } from "../src/game/constants"

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
const args = process.argv.slice(2)
const flag = name => args.includes(`--${name}`)
const option = name => args.find(a => a.startsWith(`--${name}=`))?.split("=")[1]

const SCALE = flag("quick") ? 0.3 : 1
const ONLY = option("only")?.split(",") ?? ["A", "B", "C", "D", "E", "F", "G", "H"]
const SEED = Number(option("seed") ?? 20261207)
const n = count => Math.max(1, Math.round(count * SCALE))

const CHECKPOINTS = [2, 4, 6, 9, 12, 16, 20]
const N_A = n(30000) // per wave
const N_B = n(15000) // per wave
const N_D = n(1200) // per character per wave
const D_WAVES = [4, 9, 16]
const N_E = n(800) // per character per comparison
const N_H = n(1500) // per set of waves, per wave, per enemy faction
const N_H_TUNE = n(500) // the same, per round of the wave scale tuning (--tune-waves)
const N_TUNE = n(14000) // per wave per tuning iteration
const MAX_ATTACKS = 800 // measurement only: a longer battle counts as "endless"
const OUT_DIR = `sim/results${option("out") ? `/${option("out")}` : ""}`

// Tier -> the checkpoint waves its winrate is measured on (OVERHAUL.md §8)
const TIER_WAVES = { 1: [2, 4], 2: [4, 6], 3: [6, 9, 12], 4: [9, 12, 16, 20] }

// ---------------------------------------------------------------------------
// Random numbers: one seedable generator for the engine and the simulation
// ---------------------------------------------------------------------------
let rngState = SEED >>> 0
function seed(value) { rngState = value >>> 0 }
Math.random = () => {
    rngState = (rngState + 0x6D2B79F5) >>> 0
    let t = rngState
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = list => list[Math.floor(Math.random() * list.length)]

// ---------------------------------------------------------------------------
// Roster and economy
// ---------------------------------------------------------------------------
function makeRoster(overrides = {}) {
    const { baseCharacters, evolutionCharacters } = buildRoster({ ...gameData, ...overrides })
    return {
        base: baseCharacters,
        evolved: Object.fromEntries(evolutionCharacters.map(c => [c.id, c])),
        byId: Object.fromEntries(baseCharacters.map(c => [c.id, c])),
    }
}

const budgetAt = wave => waveGold().slice(0, wave).reduce((sum, gold) => sum + gold, 0)

// ---------------------------------------------------------------------------
// The player model (SIMULATIE.md §3)
// ---------------------------------------------------------------------------
const power = c => c.hp * c.strength

// Random purchases within the factions and unlocked tiers. Returns the units and unspent gold.
function buyTeam(roster, teamFactions, wave, { forced = null, budget = budgetAt(wave) } = {}) {
    const tier = getTier(wave)
    const pool = roster.base.filter(c => teamFactions.includes(c.race) && c.tier <= tier)
    const units = [] // { id, evolved }
    let gold = budget

    const loose = id => units.filter(u => u.id === id && !u.evolved).length
    const owned = id => units.some(u => u.id === id)
    const statsOf = u => (u.evolved ? roster.evolved[u.id] : roster.byId[u.id])
    const sellValue = u => statsOf(u).sellValue

    function buy(character) {
        gold -= character.price
        units.push({ id: character.id, evolved: false })
        if (loose(character.id) >= 3) { // 3 equal -> evolved
            for (let k = 0; k < 3; k++) units.splice(units.findIndex(u => u.id === character.id && !u.evolved), 1)
            units.push({ id: character.id, evolved: true })
        }
    }
    function sell(unit) {
        gold += sellValue(unit)
        units.splice(units.indexOf(unit), 1)
    }

    if (forced) buy(forced)

    for (let guard = 0; guard < 80; guard++) {
        const affordable = pool.filter(c => c.price <= gold)

        if (units.length < TEAM_SIZE) {
            if (!affordable.length) break
            // characters you already have are 3x as likely
            const weighted = affordable.flatMap(c => (owned(c.id) ? [c, c, c] : [c]))
            buy(pick(weighted))
            continue
        }

        // Board full: a third copy still fits (it merges)
        const mergeable = affordable.filter(c => loose(c.id) === 2)
        if (mergeable.length) { buy(pick(mergeable)); continue }

        // Sell the 2 weakest units and build an evolved unit of a higher tier
        const weakest = [...units].sort((a, b) => power(statsOf(a)) - power(statsOf(b))).slice(0, 2)
        const refund = weakest.reduce((sum, u) => sum + sellValue(u), 0)
        const soldTier = Math.max(...weakest.map(u => roster.byId[u.id].tier))
        const upgrades = pool.filter(c => c.tier > soldTier && c.price * 3 <= gold + refund)
        if (upgrades.length) {
            weakest.forEach(sell)
            const target = pick(upgrades)
            for (let k = 0; k < 3; k++) buy(target)
            continue
        }

        // Sell the cheapest loose unit to make a pair of something you have once
        const looseUnits = units.filter(u => !u.evolved).sort((a, b) => statsOf(a).price - statsOf(b).price)
        const cheapest = looseUnits[0]
        const singles = cheapest
            ? pool.filter(c => c.id !== cheapest.id && loose(c.id) === 1 && c.price <= gold + sellValue(cheapest))
            : []
        if (singles.length) {
            sell(cheapest)
            buy(pick(singles))
            continue
        }
        break
    }

    return { units: units.map(statsOf), gold }
}

// Rule of thumb: the half (rounded up, max 4) with the most health in the frontline
function placeTeam(units) {
    const sorted = [...units].sort((a, b) => b.hp - a.hp)
    const frontCount = Math.min(ROW_SIZE, Math.ceil(sorted.length / 2))
    const board = Array(TEAM_SIZE).fill(null)
    sorted.forEach((unit, i) => { board[i < frontCount ? i : ROW_SIZE + (i - frontCount)] = unit })
    return board
}

// ---------------------------------------------------------------------------
// One battle with the real engine.
// A and B are symmetric in the balance tests, so a coin flip decides who starts;
// in the difficulty test (H) the player always starts, as in the game.
// ---------------------------------------------------------------------------
function fight(boardA, boardB, { skills = true, aStarts = Math.random() < 0.5, disabledSkillsOf = null } = {}) {
    const battle = createBattle({ team: aStarts ? boardA : boardB, enemy: aStarts ? boardB : boardA }, { skills })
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
            const out = [0, 1].map(i => !battle.teams[i].some(canFight))
            const anyAlive = i => battle.teams[i].some(u => u.hp > 0 && u.kind !== "token")
            const kind = out[0] && out[1]
                ? (anyAlive(0) || anyAlive(1) ? "bothZero" : "bothDead")
                : "normal"
            const winnerIndex = outcome === "win" ? 0 : 1
            return { score: winnerIndex === aIndex ? 1 : 0, kind, attacks, rounds }
        }
        if (attacks >= MAX_ATTACKS) return { score: 0.5, kind: "endless", attacks, rounds }

        const before = battle.lastSlot[side]
        takeTurn(battle, side)
        attacks++
        if (battle.lastSlot[side] <= before) cycled[side] = true // back at the start: a full cycle
        if (cycled[0] && cycled[1]) { rounds++; cycled[0] = cycled[1] = false }
        side = 1 - side
    }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const mean = values => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : NaN)
const sd = values => { const m = mean(values); return Math.sqrt(mean(values.map(v => (v - m) ** 2))) }
const pct = v => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}` : "  -  ")
const pad = (text, width) => String(text).padEnd(width)
const lpad = (text, width) => String(text).padStart(width)
const otherFaction = exclude => pick(factions.filter(f => !exclude.includes(f)))
const counter = () => ({ score: 0, n: 0 })
const add = (c, score) => { c.score += score; c.n++ }
const rate = c => (c && c.n ? c.score / c.n : NaN)

function writeCsv(name, header, rows) {
    mkdirSync(OUT_DIR, { recursive: true })
    const csv = [header, ...rows].map(row => row.map(v => (typeof v === "number" ? String(+v.toFixed(4)).replace(".", ",") : v)).join(";")).join("\n")
    writeFileSync(`${OUT_DIR}/${name}.csv`, csv + "\n")
}

function progress(label, done, total) {
    if (done % Math.max(1, Math.floor(total / 50)) === 0 || done === total) {
        process.stderr.write(`\r${label}: ${Math.round((done / total) * 100)}%   `)
    }
    if (done === total) process.stderr.write("\n")
}

// ---------------------------------------------------------------------------
// Test A (+ G with skills off, + F duration): mono faction against another mono faction
// Both sides count: the result is a data point for both factions.
// ---------------------------------------------------------------------------
function testFactions(roster, { battles = N_A, skills = true, label = "A", track = null } = {}) {
    const result = Object.fromEntries(CHECKPOINTS.map(w => [w, Object.fromEntries(factions.map(f => [f, counter()]))]))
    const duration = Object.fromEntries(CHECKPOINTS.map(w => [w, { rounds: 0, attacks: 0, n: 0, endless: 0, bothZero: 0, bothDead: 0, unspent: 0 }]))
    let done = 0
    const total = CHECKPOINTS.length * battles

    for (const wave of CHECKPOINTS) {
        for (let i = 0; i < battles; i++) {
            const a = factions[i % factions.length]
            const b = otherFaction([a])
            const teamA = buyTeam(roster, [a], wave)
            const teamB = buyTeam(roster, [b], wave)
            const r = fight(placeTeam(teamA.units), placeTeam(teamB.units), { skills })
            add(result[wave][a], r.score)
            add(result[wave][b], 1 - r.score)
            track?.(teamA.units, r.score, wave)
            track?.(teamB.units, 1 - r.score, wave)

            const d = duration[wave]
            d.rounds += r.rounds; d.attacks += r.attacks; d.n++
            d.unspent += (teamA.gold + teamB.gold) / 2
            if (r.kind === "endless") d.endless++
            if (r.kind === "bothZero") d.bothZero++
            if (r.kind === "bothDead") d.bothDead++
            progress(`Test ${label}`, ++done, total)
        }
    }
    return { result, duration }
}

// Per faction: mean over the waves
const factionMean = (result, faction, waves = CHECKPOINTS) => mean(waves.map(w => rate(result[w][faction])))

// ---------------------------------------------------------------------------
// Test B: two factions against a mono faction they don't play
// ---------------------------------------------------------------------------
const PAIRS = factions.flatMap((a, i) => factions.slice(i + 1).map(b => [a, b]))

function testPairs(roster, track) {
    const perPair = Object.fromEntries(CHECKPOINTS.map(w => [w, Object.fromEntries(PAIRS.map(p => [p.join("+"), counter()]))]))
    let done = 0
    const total = CHECKPOINTS.length * N_B
    for (const wave of CHECKPOINTS) {
        for (let i = 0; i < N_B; i++) {
            const pair = PAIRS[i % PAIRS.length]
            const enemy = otherFaction(pair)
            const team = buyTeam(roster, pair, wave)
            const opponent = buyTeam(roster, [enemy], wave)
            const r = fight(placeTeam(team.units), placeTeam(opponent.units))
            add(perPair[wave][pair.join("+")], r.score)
            track?.(team.units, r.score, wave)
            track?.(opponent.units, 1 - r.score, wave)
            progress("Test B", ++done, total)
        }
    }
    return perPair
}

// ---------------------------------------------------------------------------
// Test D: the own skill of one character, paired (same teams and same dice, skill on/off)
// ---------------------------------------------------------------------------
function testSkills(roster) {
    const rows = []
    let done = 0
    const total = roster.base.length * D_WAVES.length
    for (const character of roster.base) {
        const row = { character, effect: {} }
        for (const wave of D_WAVES) {
            if (character.tier > getTier(wave) || character.price > budgetAt(wave)) { progress("Test D", ++done, total); continue }
            let on = 0, off = 0
            for (let k = 0; k < N_D; k++) {
                const team = buyTeam(roster, [character.race], wave, { forced: character })
                const opponent = buyTeam(roster, [otherFaction([character.race])], wave)
                const boardA = placeTeam(team.units), boardB = placeTeam(opponent.units)
                const battleSeed = Math.floor(Math.random() * 2 ** 32)
                const aStarts = Math.random() < 0.5
                const after = Math.floor(Math.random() * 2 ** 32)
                seed(battleSeed); on += fight(boardA, boardB, { aStarts }).score
                seed(battleSeed); off += fight(boardA, boardB, { aStarts, disabledSkillsOf: character.id }).score
                seed(after)
            }
            row.effect[wave] = (on - off) / N_D
            progress("Test D", ++done, total)
        }
        rows.push(row)
    }
    return rows
}

// ---------------------------------------------------------------------------
// Test E: 1 evolved + 4 fillers against 2 and 3 loose copies + the same fillers
// ---------------------------------------------------------------------------
function testEvolution(roster) {
    let done = 0
    return roster.base.map(character => {
        const fillerPool = roster.base.filter(c => c.race === character.race && c.tier <= 2)
        const row = { character }
        for (const copies of [2, 3]) {
            let score = 0
            for (let k = 0; k < N_E; k++) {
                const fillers = Array.from({ length: 4 }, () => pick(fillerPool))
                const evolvedSide = [roster.evolved[character.id], ...fillers]
                const looseSide = [...Array(copies).fill(character), ...fillers]
                score += fight(placeTeam(evolvedSide), placeTeam(looseSide)).score
            }
            row[`vs${copies}`] = score / N_E
        }
        progress("Test E", ++done, roster.base.length)
        return row
    })
}

// ---------------------------------------------------------------------------
// Test H: difficulty (BLUEPRINTS-HEROES.md §7). Per set of waves (normal/hard × std/he), per wave,
// per enemy faction: the random player (50% one faction, 50% two; never the enemy's faction;
// "he" only players with human or elf, "std" only without) against the wave. The player starts.
// ---------------------------------------------------------------------------
const H_TARGET = { normal: 0.8, hard: 0.6 }
const WAVE_IDS = Array.from({ length: 20 }, (_, i) => i + 1)
const targetOf = key => H_TARGET[key.split("_")[0]]
const playsHE = playerFactions => playerFactions.some(f => f === "human" || f === "elf")

function playerFactionsFor(key, enemyFaction) {
    const wantHE = key.endsWith("_he")
    const options = factions.filter(f => f !== enemyFaction)
    while (true) {
        const chosen = [pick(options)]
        if (Math.random() < 0.5) chosen.push(pick(options.filter(f => f !== chosen[0])))
        if (playsHE(chosen) === wantHE) return chosen
    }
}

// Every stat of one wave × m (the wave scale "s" of §7.4), written into the game's own
// blueprint data (only in this process), so getWave builds the boards exactly like the game.
const originalUnits = Object.fromEntries(BLUEPRINT_KEYS.map(key =>
    [key, waveBlueprints[key].waves.map(w => w.units.map(u => [...u]))]))

function applyWaveScale(key, scales) {
    waveBlueprints[key].waves.forEach((wave, i) => {
        const m = scales[i]
        wave.units = originalUnits[key][i].map(([slot, cls, evo, hp, str]) =>
            [slot, cls, evo, Math.max(1, Math.round(hp * m)), Math.max(1, Math.round(str * m))])
    })
}

function measureWave(roster, key, wave, battles) {
    const perFaction = {}
    const totals = { endless: 0, rounds: 0, n: 0 }
    for (const enemyFaction of factions) {
        const { team: enemyBoard } = getWave(wave, enemyFaction, key)
        let score = 0
        for (let k = 0; k < battles; k++) {
            const playerFactions = playerFactionsFor(key, enemyFaction)
            const player = placeTeam(buyTeam(roster, playerFactions, wave).units)
            const result = fight(player, enemyBoard.map(u => (u ? { ...u } : null)), { aStarts: true })
            score += result.score
            if (result.kind === "endless") totals.endless++
            totals.rounds += result.rounds
            totals.n++
        }
        perFaction[enemyFaction] = score / battles
    }
    return { perFaction, mean: mean(factions.map(f => perFaction[f])), ...totals }
}

function measureSet(roster, key, battles, label) {
    const waves = {}
    WAVE_IDS.forEach(wave => {
        waves[wave] = measureWave(roster, key, wave, battles)
        progress(label, wave, WAVE_IDS.length)
    })
    return waves
}

// §7.4 step 1: wave scale per wave until the mean is within ±2 pp of the target (max 10 rounds).
// The step is the one of §7.4, m <- m × (1 + 0.6 × (winrate − target)). The winrate can react very
// steeply to the stats (small early waves), so once a wave has been on both sides of the target
// the next m stays between those two (bisection when the step jumps past them).
// At the end every wave gets the scale whose measurement came closest to the target.
function tuneWaveScale(roster, key, battles) {
    const target = targetOf(key)
    const scales = WAVE_IDS.map(() => 1)
    const low = WAVE_IDS.map(() => null) // a scale that was too easy (winrate above target)
    const high = WAVE_IDS.map(() => null) // a scale that was too hard
    const best = WAVE_IDS.map(() => ({ scale: 1, miss: Infinity }))

    for (let round = 1; round <= 10; round++) {
        applyWaveScale(key, scales)
        const waves = measureSet(roster, key, battles, `${key} scale round ${round}`)
        const off = []
        for (const w of WAVE_IDS) {
            const i = w - 1
            const miss = waves[w].mean - target
            if (Math.abs(miss) < best[i].miss) best[i] = { scale: scales[i], miss: Math.abs(miss) }
            if (Math.abs(miss) <= 0.02) continue
            off.push(w)
            if (miss > 0) low[i] = scales[i]; else high[i] = scales[i]
            let next = scales[i] * (1 + 0.6 * miss)
            if (low[i] !== null && high[i] !== null && !(next > low[i] && next < high[i])) next = (low[i] + high[i]) / 2
            scales[i] = +next.toFixed(4)
        }
        console.log(`  ${key} round ${round}: ${off.length} waves outside ±2 pp${off.length ? ` (${off.join(", ")})` : ""}`)
        if (!off.length) break
    }

    const chosen = best.map(b => b.scale)
    applyWaveScale(key, chosen)
    return { scales: chosen }
}

// Run survival with 1 extra life (a loss = a bonus shop round and the same wave again),
// from the measured winrates per wave and enemy faction (waves independent).
function runSurvival(waves) {
    return mean(factions.map(f => {
        const p = WAVE_IDS.map(w => waves[w].perFaction[f])
        const all = p.reduce((a, b) => a * b, 1)
        const oneLoss = p.reduce((sum, pw, i) => sum + (1 - pw) * pw * p.reduce((a, b, j) => (j === i ? a : a * b), 1), 0)
        return all + oneLoss
    }))
}

function testDifficulty(roster, { tune = false } = {}) {
    const result = {}
    for (const key of BLUEPRINT_KEYS) {
        if (tune) {
            const { scales } = tuneWaveScale(roster, key, N_H_TUNE)
            result[key] = { scales }
        }
        result[key] = { ...result[key], waves: measureSet(roster, key, N_H, `Test H ${key}`) }
    }
    return result
}

function reportDifficulty(H) {
    for (const key of BLUEPRINT_KEYS) {
        const { waves, scales } = H[key]
        const target = targetOf(key)
        const band = WAVE_IDS.map(w => (w <= 3 ? 0.2 : 0.15))
        console.log(`\n  ${key} (target ${pct(target)}%): wave  mean  min-max${scales ? "  scale" : ""}`)
        for (const w of WAVE_IDS) {
            const rates = factions.map(f => waves[w].perFaction[f])
            const lo = Math.min(...rates), hi = Math.max(...rates)
            const flags = [
                Math.abs(waves[w].mean - target) > 0.02 && "mean",
                (target - lo > band[w - 1] || hi - target > band[w - 1]) && "faction",
            ].filter(Boolean)
            console.log(`    ${lpad(w, 4)} ${lpad(pct(waves[w].mean), 5)}  ${lpad(pct(lo), 5)}-${pad(pct(hi), 5)}${scales ? lpad(scales[w - 1].toFixed(3), 7) : ""}  ${flags.length ? `<- ${flags.join(", ")}` : ""}`)
        }
        console.log(`    per enemy faction (mean over the waves, target ±4 pp):`)
        console.log(`    ${factions.map(f => {
            const m = mean(WAVE_IDS.map(w => waves[w].perFaction[f]))
            return `${f} ${pct(m)}${Math.abs(m - target) > 0.04 ? "!" : ""}`
        }).join("  ")}`)
        const endless = WAVE_IDS.reduce((s, w) => s + waves[w].endless, 0)
        const rounds = WAVE_IDS.reduce((s, w) => s + waves[w].rounds, 0) / WAVE_IDS.reduce((s, w) => s + waves[w].n, 0)
        console.log(`    endless ${endless}, mean rounds ${rounds.toFixed(1)}, run survival with 1 extra life ${pct(runSurvival(waves))}%`)

        writeCsv(`H_${key}`, ["wave", "mean", ...factions, "endless", "rounds", ...(scales ? ["scale"] : [])],
            WAVE_IDS.map(w => [w, waves[w].mean, ...factions.map(f => waves[w].perFaction[f]), waves[w].endless,
                waves[w].rounds / waves[w].n, ...(scales ? [scales[w - 1]] : [])]))
    }

    console.log(`\n  Hero check (§7.6): wave 20 factor per enemy faction (> 1.10 or < 0.90: hero maybe too weak / too strong)`)
    for (const f of factions) {
        const values = BLUEPRINT_KEYS.map(key => waveBlueprints[key].wave20Factor[f])
        const flag = values.some(v => v > 1.1) ? "maybe too weak" : values.some(v => v < 0.9) ? "maybe too strong" : ""
        console.log(`    ${pad(f, 7)} ${BLUEPRINT_KEYS.map((key, i) => `${key} ${values[i].toFixed(2)}`).join("  ")}  ${flag}`)
    }
}

// ---------------------------------------------------------------------------
// Tier tuning (OVERHAUL.md §8): m <- m × (1 + 0.6 × (0.5 - winrate)), at most 10 rounds
// ---------------------------------------------------------------------------
function tuneTiers() {
    const multipliers = JSON.parse(JSON.stringify(gameData.tierMultipliers))
    const history = []
    for (let round = 1; round <= 10; round++) {
        const roster = makeRoster({ tierMultipliers: multipliers })
        const { result } = testFactions(roster, { battles: N_TUNE, label: `tuning round ${round}` })
        let worst = 0
        const rates = {}
        for (const faction of factions) {
            rates[faction] = {}
            for (const tier of [1, 2, 3, 4]) {
                const wr = factionMean(result, faction, TIER_WAVES[tier])
                rates[faction][tier] = wr
                worst = Math.max(worst, Math.abs(0.5 - wr))
            }
        }
        history.push({ round, worst, rates: JSON.parse(JSON.stringify(rates)), multipliers: JSON.parse(JSON.stringify(multipliers)) })
        console.log(`  round ${round}: worst faction/tier is ${(worst * 100).toFixed(1)} pp from 50%`)
        if (worst < 0.02) break
        for (const faction of factions) {
            for (const tier of [1, 2, 3, 4]) {
                multipliers[faction][tier] = +(multipliers[faction][tier] * (1 + 0.6 * (0.5 - rates[faction][tier]))).toFixed(4)
            }
        }
    }
    return { multipliers, history }
}

// Evolution factors: only changed for classes outside the target (vs 3 loose 30-40%, vs 2 loose 70-85%)
function tuneEvolution(tierMultipliers) {
    const classStats = JSON.parse(JSON.stringify(gameData.classStats))
    const classes = Object.keys(classStats)
    for (let round = 1; round <= 6; round++) {
        const roster = makeRoster({ tierMultipliers, classStats })
        const rows = testEvolution(roster)
        let changed = false
        for (const cls of classes) {
            const own = rows.filter(r => r.character.class === cls)
            const vs3 = mean(own.map(r => r.vs3)), vs2 = mean(own.map(r => r.vs2))
            let step = 0
            if (vs3 > 0.40 || vs2 > 0.85) step = -Math.max(vs3 - 0.35, vs2 - 0.775) * 0.5
            else if (vs3 < 0.30 || vs2 < 0.70) step = Math.max(0.35 - vs3, 0.775 - vs2) * 0.5
            if (step) {
                classStats[cls].evoFactor = +(classStats[cls].evoFactor * (1 + step)).toFixed(3)
                changed = true
            }
        }
        console.log(`  evolution round ${round}: ${changed ? "adjusted" : "all classes on target"}`)
        if (!changed) break
    }
    return Object.fromEntries(classes.map(cls => [cls, classStats[cls].evoFactor]))
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
function runAll(roster, title) {
    console.log(`\n================ ${title} ================`)
    const started = Date.now()
    const tests = {}
    writeCsv("roster", ["id", "race", "class", "tier", "name", "price", "hp", "strength", "evo_hp", "evo_strength"],
        roster.base.map(c => [c.id, c.race, c.class, c.tier, c.name, c.price, c.hp, c.strength, roster.evolved[c.id].hp, roster.evolved[c.id].strength]))
    const presence = {} // test C: id -> counter
    const track = (units, score) => {
        for (const id of new Set(units.map(u => u.id))) add(presence[id] ??= counter(), score)
    }

    if (ONLY.some(t => "ACF".includes(t))) tests.A = testFactions(roster, { track })
    if (ONLY.some(t => "BC".includes(t))) tests.B = testPairs(roster, track)
    if (ONLY.includes("D")) tests.D = testSkills(roster)
    if (ONLY.includes("E")) tests.E = testEvolution(roster)
    if (ONLY.includes("G")) tests.G = testFactions(roster, { skills: false, label: "G" })
    if (ONLY.includes("H")) tests.H = testDifficulty(roster, { tune: flag("tune-waves") })
    console.log(`(${((Date.now() - started) / 1000).toFixed(0)} s)`)

    const waveHeader = CHECKPOINTS.map(w => lpad(`w${w}`, 6)).join("")
    const factionTable = (result, name) => {
        console.log(`  ${pad("faction", 8)}${waveHeader}  ${lpad("mean", 6)}`)
        for (const f of factions) {
            console.log(`  ${pad(f, 8)}${CHECKPOINTS.map(w => lpad(pct(rate(result[w][f])), 6)).join("")}  ${lpad(pct(factionMean(result, f)), 6)}`)
        }
        writeCsv(name, ["faction", ...CHECKPOINTS.map(w => `wave_${w}`), "mean"],
            factions.map(f => [f, ...CHECKPOINTS.map(w => rate(result[w][f])), factionMean(result, f)]))
    }

    if (tests.A && ONLY.includes("A")) {
        console.log(`\n--- A: 1 faction against another faction (${N_A} battles per wave). Target 45-55% mean, 40-60% per wave ---`)
        factionTable(tests.A.result, "A_factions")
    }

    if (tests.B) {
        const monoRate = (f, w) => rate(tests.A?.result[w][f])
        console.log(`\n--- B: 2 factions against a faction they don't play (${N_B} per wave). Target: pair >= mean of both monos + 2 pp ---`)
        const rows = PAIRS.map(pair => {
            const key = pair.join("+")
            const pairRate = mean(CHECKPOINTS.map(w => rate(tests.B[w][key])))
            const monoMean = mean(CHECKPOINTS.map(w => mean(pair.map(f => monoRate(f, w)))))
            const bestMono = mean(CHECKPOINTS.map(w => Math.max(...pair.map(f => monoRate(f, w)))))
            return { key, pairRate, vsMean: pairRate - monoMean, vsBest: pairRate - bestMono }
        }).sort((a, b) => b.pairRate - a.pairRate)
        console.log(`  mean gain vs both monos: ${(mean(rows.map(r => r.vsMean)) * 100).toFixed(1)} pp, vs the best mono: ${(mean(rows.map(r => r.vsBest)) * 100).toFixed(1)} pp; pairs worse than their best mono: ${rows.filter(r => r.vsBest < 0).length}/${rows.length}`)
        console.log(`  per faction (mean of its pairs):`)
        for (const f of factions) {
            const own = rows.filter(r => r.key.split("+").includes(f))
            console.log(`    ${pad(f, 8)} ${lpad(pct(mean(own.map(r => r.pairRate))), 6)}  vs monos ${lpad((mean(own.map(r => r.vsMean)) * 100).toFixed(1), 5)} pp`)
        }
        console.log(`  best 5 pairs:  ${rows.slice(0, 5).map(r => `${r.key} ${pct(r.pairRate)}`).join(", ")}`)
        console.log(`  worst 5 pairs: ${rows.slice(-5).map(r => `${r.key} ${pct(r.pairRate)}`).join(", ")}`)
        writeCsv("B_pairs", ["pair", ...CHECKPOINTS.map(w => `wave_${w}`), "mean", "vs_mono_mean", "vs_best_mono"],
            rows.map(r => [r.key, ...CHECKPOINTS.map(w => rate(tests.B[w][r.key])), r.pairRate, r.vsMean, r.vsBest]))
    }

    if (ONLY.includes("C") && Object.keys(presence).length) {
        const rows = roster.base.map(c => ({ c, wr: rate(presence[c.id]), n: presence[c.id]?.n ?? 0 })).filter(r => r.n)
        const values = rows.map(r => r.wr)
        rows.sort((a, b) => b.wr - a.wr)
        console.log(`\n--- C: characters (teams it is in, from A+B). Target sd <= 7, all 35-65% ---`)
        console.log(`  mean ${pct(mean(values))}  sd ${(sd(values) * 100).toFixed(1)}  min ${pct(Math.min(...values))}  max ${pct(Math.max(...values))}  outside 35-65: ${rows.filter(r => r.wr < 0.35 || r.wr > 0.65).length}`)
        console.log(`  top 10:    ${rows.slice(0, 10).map(r => `${r.c.name} ${pct(r.wr)}`).join(", ")}`)
        console.log(`  bottom 10: ${rows.slice(-10).reverse().map(r => `${r.c.name} ${pct(r.wr)}`).join(", ")}`)
        writeCsv("C_characters", ["id", "race", "class", "tier", "name", "hp", "strength", "winrate", "battles"],
            rows.map(r => [r.c.id, r.c.race, r.c.class, r.c.tier, r.c.name, r.c.hp, r.c.strength, r.wr, r.n]))
    }

    if (tests.D) {
        console.log(`\n--- D: own skill, paired (${N_D} per character per wave), in pp. Target: T1-2 <= ~15 at wave 4, none > 30, near 0 = does nothing ---`)
        const rows = tests.D.map(r => ({ ...r, skill: skillsOf(r.character.id).map(id => SKILLS[id].name).join(" + "), avg: mean(Object.values(r.effect)) }))
        const line = r => `${pad(r.character.name, 16)} ${pad(r.skill, 21)} ${D_WAVES.map(w => lpad(r.effect[w] === undefined ? "-" : (r.effect[w] * 100).toFixed(1), 6)).join("")}`
        console.log(`  ${pad("", 16)} ${pad("", 21)} ${D_WAVES.map(w => lpad(`w${w}`, 6)).join("")}`)
        ;[...rows].sort((a, b) => b.avg - a.avg).forEach(r => console.log(`  ${line(r)}`))
        writeCsv("D_skills", ["id", "race", "class", "tier", "name", "skill", ...D_WAVES.map(w => `effect_wave_${w}`)],
            rows.map(r => [r.character.id, r.character.race, r.character.class, r.character.tier, r.character.name, r.skill, ...D_WAVES.map(w => r.effect[w] ?? "")]))
    }

    if (tests.E) {
        console.log(`\n--- E: evolution (${N_E} per character). Target vs 3 loose 30-40%, vs 2 loose 70-85% ---`)
        for (const cls of Object.keys(gameData.classStats)) {
            const own = tests.E.filter(r => r.character.class === cls)
            const vs2 = mean(own.map(r => r.vs2)), vs3 = mean(own.map(r => r.vs3))
            const ok = vs3 >= 0.3 && vs3 <= 0.4 && vs2 >= 0.7 && vs2 <= 0.85
            console.log(`  ${pad(cls, 9)} vs 2: ${lpad(pct(vs2), 5)}  vs 3: ${lpad(pct(vs3), 5)}  ${ok ? "" : "<- outside target"}`)
        }
        writeCsv("E_evolution", ["id", "race", "class", "name", "vs2", "vs3"],
            tests.E.map(r => [r.character.id, r.character.race, r.character.class, r.character.name, r.vs2, r.vs3]))
    }

    if (tests.A && ONLY.includes("F")) {
        console.log(`\n--- F: duration and edge cases (from A). Target: endless = 0 ---`)
        console.log(`  ${pad("wave", 6)}${lpad("rounds", 8)}${lpad("turns", 8)}${lpad("endless", 9)}${lpad("0-str", 7)}${lpad("both dead", 11)}${lpad("unspent", 9)}`)
        for (const w of CHECKPOINTS) {
            const d = tests.A.duration[w]
            console.log(`  ${pad(w, 6)}${lpad((d.rounds / d.n).toFixed(1), 8)}${lpad((d.attacks / d.n).toFixed(1), 8)}${lpad(d.endless, 9)}${lpad(d.bothZero, 7)}${lpad(d.bothDead, 11)}${lpad((d.unspent / d.n).toFixed(1), 9)}`)
        }
        writeCsv("F_duration", ["wave", "rounds", "turns", "endless", "both_zero_strength", "both_dead", "unspent_gold"],
            CHECKPOINTS.map(w => { const d = tests.A.duration[w]; return [w, d.rounds / d.n, d.attacks / d.n, d.endless, d.bothZero, d.bothDead, d.unspent / d.n] }))
    }

    if (tests.G) {
        console.log(`\n--- G: test A with every skill (and Rivalry) off: base strength per faction ---`)
        factionTable(tests.G.result, "G_no_skills")
    }

    if (tests.H) {
        console.log(`
--- H: difficulty against the waves (${N_H} battles per set, wave and enemy faction). Target normal 78-82%, hard 58-62% ---`)
        reportDifficulty(tests.H)
        if (flag("tune-waves")) {
            mkdirSync(OUT_DIR, { recursive: true })
            writeFileSync(`${OUT_DIR}/wave-scales.json`, JSON.stringify(Object.fromEntries(BLUEPRINT_KEYS.map(k => [k, tests.H[k].scales])), null, 2))
            console.log(`  Wave scales written to ${OUT_DIR}/wave-scales.json`)
        }
    }
    return tests
}

// ---------------------------------------------------------------------------
console.log(`Balance simulation${SCALE < 1 ? " (quick)" : ""}, seed ${SEED}`)
console.log(`Budget per checkpoint: ${CHECKPOINTS.map(w => `w${w} ${budgetAt(w)}g (T${getTier(w)})`).join(", ")}`)

if (flag("tune")) {
    console.log(`\n=== Tier tuning (${N_TUNE} battles per wave per round) ===`)
    const { multipliers, history } = tuneTiers()
    console.log(`\n=== Evolution check ===`)
    const evoFactors = tuneEvolution(multipliers)
    mkdirSync(OUT_DIR, { recursive: true })
    writeFileSync(`${OUT_DIR}/tuning.json`, JSON.stringify({ multipliers, evoFactors, history }, null, 2))
    console.log(`\nTier multipliers and evolution factors written to ${OUT_DIR}/tuning.json`)
    const classStats = JSON.parse(JSON.stringify(gameData.classStats))
    for (const [cls, f] of Object.entries(evoFactors)) classStats[cls].evoFactor = f
    runAll(makeRoster({ tierMultipliers: multipliers, classStats }), "AFTER TUNING (candidate configuration)")
} else {
    runAll(makeRoster(), "CURRENT GAME DATA")
}
console.log(`\nCSV files in ${OUT_DIR}/`)
