// Shared by the simulations (simulate.js, runs.js): a seedable random generator for the engine
// and the simulation, one battle with the real engine, and small report helpers.

import { mkdirSync, writeFileSync } from "node:fs"
import { createBattle, startBattle, takeTurn, battleOutcome } from "../src/game/battle"
import { initSkills, canFight } from "../src/game/skills/skillEngine"

// ---------------------------------------------------------------------------
// Random numbers: one seedable generator for the engine and the simulation
// ---------------------------------------------------------------------------
let rngState = 0
export function seed(value) { rngState = value >>> 0 }
Math.random = () => {
    rngState = (rngState + 0x6D2B79F5) >>> 0
    let t = rngState
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const pick = list => list[Math.floor(Math.random() * list.length)]

// ---------------------------------------------------------------------------
// One battle with the real engine.
// A and B are symmetric in the balance tests, so a coin flip decides who starts;
// against the waves the player always starts, as in the game.
// ---------------------------------------------------------------------------
export const MAX_ATTACKS = 800 // measurement only: a longer battle counts as "endless"

// keepBattle: the result also holds the battle and all its events, for diagnostics
export function fight(boardA, boardB, { skills = true, aStarts = Math.random() < 0.5, disabledSkillsOf = null, keepBattle = false } = {}) {
    const battle = createBattle({ team: aStarts ? boardA : boardB, enemy: aStarts ? boardB : boardA }, { skills })
    const aIndex = aStarts ? 0 : 1

    if (disabledSkillsOf !== null) {
        for (const unit of battle.teams[aIndex]) if (unit.id === disabledSkillsOf) initSkills(unit, [])
    }

    // the engine hands out the events per step; for diagnostics they are kept for the whole battle
    const events = []
    const keep = list => { if (keepBattle && list) events.push(...list) }
    keep(startBattle(battle))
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
            return { score: winnerIndex === aIndex ? 1 : 0, kind, attacks, rounds, ...(keepBattle && { battle, events }) }
        }
        if (attacks >= MAX_ATTACKS) return { score: 0.5, kind: "endless", attacks, rounds, ...(keepBattle && { battle, events }) }

        const before = battle.lastSlot[side]
        keep(takeTurn(battle, side))
        attacks++
        if (battle.lastSlot[side] <= before) cycled[side] = true // back at the start: a full cycle
        if (cycled[0] && cycled[1]) { rounds++; cycled[0] = cycled[1] = false }
        side = 1 - side
    }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export const mean = values => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : NaN)
export const sd = values => { const m = mean(values); return Math.sqrt(mean(values.map(v => (v - m) ** 2))) }
export const pct = v => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}` : "  -  ")
export const pad = (text, width) => String(text).padEnd(width)
export const lpad = (text, width) => String(text).padStart(width)
export const counter = () => ({ score: 0, n: 0 })
export const add = (c, score) => { c.score += score; c.n++ }
export const rate = c => (c && c.n ? c.score / c.n : NaN)

// CSV with ";" and decimal commas (Excel in Dutch)
export function writeCsv(dir, name, header, rows) {
    mkdirSync(dir, { recursive: true })
    const csv = [header, ...rows].map(row => row.map(v => (typeof v === "number" ? String(+v.toFixed(4)).replace(".", ",") : v)).join(";")).join("\n")
    writeFileSync(`${dir}/${name}.csv`, csv + "\n")
}

export function progress(label, done, total) {
    if (done % Math.max(1, Math.floor(total / 50)) === 0 || done === total) {
        process.stderr.write(`\r${label}: ${Math.round((done / total) * 100)}%   `)
    }
    if (done === total) process.stderr.write("\n")
}

// The chance to win a run from the winrate per wave, with one revive: the first lost wave is
// fought again (same winrate); a second loss ends the run. ends[w] = chance the run ends on wave w.
export function runOdds(ps) {
    let fresh = 1 // not lost yet
    let revived = 0 // lost once, still going
    const ends = ps.map(p => {
        const end = fresh * (1 - p) * (1 - p) + revived * (1 - p)
        revived = fresh * (1 - p) * p + revived * p
        fresh *= p
        return end
    })
    return { chance: fresh + revived, ends }
}
