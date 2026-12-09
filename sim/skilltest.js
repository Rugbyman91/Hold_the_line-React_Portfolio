// Skill test: does a weak skill need a small tweak or a new design?
// For every skill under test, in the line-ups of the run simulation that have its character:
//   - diagnosis: how often it does something per battle (fires, share of the unit's attacks it
//     boosts, health healed, units summoned);
//   - scaling: its value (winrate with − without the skill, in pp) with its numbers × 1, × 2, × 3.
// A skill that grows with its numbers can be tweaked; one that stays near 0 needs a new design.
// The skills are only changed in this process (SKILLS is the game's own object).
//
// Run:   npm run sim:skilltest                      the elf and dragon skills
//        npm run sim:skilltest -- --skills=radiance,feyRing
//        npm run sim:skilltest -- --runs=10 --battles=30
// Output: a report in the terminal + sim/results/skilltest/skilltest.csv

import { SKILLS, skillsOf } from "../src/game/skills/skills"
import { seed, fight, mean, pad, lpad, writeCsv, progress } from "./lib"
import { characterOf, NO_SKILLS, loadRuns, enemyBoard, difficultyOf } from "./lineups"

const args = process.argv.slice(2)
const option = name => args.find(a => a.startsWith(`--${name}=`))?.split("=")[1]
const RUNS = Number(option("runs") ?? 10)
const BATTLES = Number(option("battles") ?? 30)
const SOURCE = option("from") ?? "sim/results/runs"
const DIFFICULTY = difficultyOf(SOURCE) // the waves the line-ups were made against
const OUT_DIR = "sim/results/skilltest"
const SEED = 20261211
const SCALES = [1, 2, 3]

// The skills under test: [race, class] of the character that has it
const TARGETS = {
    shadowStep: ["elf", "rogue"],
    healingLight: ["elf", "cleric"],
    radiance: ["elf", "paladin"],
    feyRing: ["elf", "summoner"],
    ancientAura: ["dragon", "paladin"],
    shadowBreath: ["dragon", "rogue"],
    elementalAttunement: ["dragon", "cleric"],
    whelpClutch: ["dragon", "summoner"],
    // references: skills that work well
    fireball: ["human", "mage"],
    raiseDead: ["undead", "mage"],
}
const ONLY = option("skills")?.split(",") ?? Object.keys(TARGETS)

// ---------------------------------------------------------------------------
// Scaling a skill's numbers (value, evoValue, action values; not summons or counts)
// ---------------------------------------------------------------------------
const original = JSON.parse(JSON.stringify(SKILLS))
const scaleNumber = (v, m) => (Number.isInteger(v) ? Math.round(v * m) : +(v * m).toFixed(3))

function scaleSkill(key, m) {
    const skill = SKILLS[key], base = original[key]
    for (const field of ["value", "evoValue"]) if (typeof base[field] === "number") skill[field] = scaleNumber(base[field], m)
    skill.actions?.forEach((action, i) => {
        const from = base.actions[i]
        if (typeof from.value === "number") action.value = scaleNumber(from.value, m)
        if (typeof from.evo?.value === "number") action.evo = { ...from.evo, value: scaleNumber(from.evo.value, m) }
    })
}
const scalable = key => typeof original[key].value === "number" || original[key].actions?.some(a => typeof a.value === "number")

// ---------------------------------------------------------------------------
// The line-ups with the character, per wave
// ---------------------------------------------------------------------------
// (every run with the character's faction, alone or in a duo)
const lineUps = Object.entries(loadRuns(`${SOURCE}/waves.csv`, RUNS)).flatMap(([player, list]) => list.flatMap((run, r) =>
    run.boards.map((board, i) => ({ player, enemy: run.enemy, wave: i + 1, board, seed: SEED + r * 1000 + i * 37 }))))

function battles(entry, board, keep = false) {
    const enemy = enemyBoard(entry.player, entry.enemy, entry.wave, true, DIFFICULTY) // both row orders with 2 enemy factions
    const results = []
    for (let k = 0; k < BATTLES; k++) {
        seed(entry.seed + k * 7919)
        results.push(fight(board, enemy[k % enemy.length].map(u => (u ? { ...u } : null)), { aStarts: true, keepBattle: keep }))
    }
    return results
}
const rateOf = results => mean(results.map(r => r.score))

// What the skill did in one battle (player side only)
function diagnose(events, key, slots) {
    const d = { fires: 0, attacks: 0, healed: 0, summoned: 0 }
    let inSkill = false
    for (const event of events) {
        const own = event.unit?.side === "team"
        if (event.type === "skill") inSkill = own && event.skill === key
        else if (event.type === "attack") inSkill = false
        if (event.type === "skill" && own && event.skill === key) d.fires++
        if (event.type === "attack" && own && slots.includes(event.unit.index)) d.attacks++
        if (inSkill && event.type === "heal") d.healed += event.amount
        if (inSkill && event.type === "summon") d.summoned++
    }
    return d
}

// ---------------------------------------------------------------------------
const rows = []
const keys = ONLY.filter(k => TARGETS[k])
console.log(`Skill test on the line-ups of ${SOURCE}, ${DIFFICULTY} (at most ${RUNS} runs per factions and enemy, ${BATTLES} battles per line-up)`)

keys.forEach((key, n) => {
    const [race, cls] = TARGETS[key]
    const ids = [characterOf(race, cls, false).id]
    const own = lineUps.filter(e => e.player.split("+").includes(race) && e.board.some(u => u && ids.includes(u.id)))
    const off = board => board.map(u => (u && ids.includes(u.id) ? { ...u, id: NO_SKILLS } : u))

    const without = own.map(e => rateOf(battles(e, off(e.board))))
    const effect = {}
    for (const m of SCALES) {
        if (m !== 1 && !scalable(key)) continue
        scaleSkill(key, m)
        effect[m] = mean(own.map((e, i) => rateOf(battles(e, e.board)) - without[i]))
        scaleSkill(key, 1)
    }

    const diag = own.flatMap(e => {
        const slots = e.board.map((u, i) => (u && ids.includes(u.id) ? i : -1)).filter(i => i >= 0)
        return battles(e, e.board, true).map(r => diagnose(r.events, key, slots))
    })
    const per = field => mean(diag.map(d => d[field]))
    rows.push({ key, race, cls, lineUps: own.length, effect, fires: per("fires"), attacks: per("attacks"), healed: per("healed"), summoned: per("summoned") })
    progress("Skills", n + 1, keys.length)
})

const fx = v => (v === undefined ? "  -  " : (v * 100).toFixed(1))
console.log(`\nValue = winrate with − without the skill (pp, mean over the line-ups that have the character). Per battle: what it did.`)
console.log(`  ${pad("skill", 22)}${pad("character", 22)}${lpad("line-ups", 9)}${SCALES.map(m => lpad(`×${m}`, 7)).join("")}${lpad("fires", 8)}${lpad("attacks", 9)}${lpad("healed", 8)}${lpad("summons", 9)}`)
for (const r of rows) {
    const c = characterOf(r.race, r.cls, false)
    console.log(`  ${pad(SKILLS[r.key].name, 22)}${pad(`${c.name} (T${c.tier})`, 22)}${lpad(r.lineUps, 9)}${SCALES.map(m => lpad(fx(r.effect[m]), 7)).join("")}` +
        `${lpad(r.fires.toFixed(2), 8)}${lpad(r.attacks.toFixed(2), 9)}${lpad(r.healed.toFixed(0), 8)}${lpad(r.summoned.toFixed(2), 9)}`)
}
writeCsv(OUT_DIR, "skilltest", ["skill", "race", "class", "line_ups", ...SCALES.map(m => `value_x${m}`), "fires", "attacks", "healed", "summoned"],
    rows.map(r => [r.key, r.race, r.cls, r.lineUps, ...SCALES.map(m => r.effect[m] ?? ""), r.fires, r.attacks, r.healed, r.summoned]))
console.log(`\nCSV in ${OUT_DIR}/ (skills checked: ${keys.map(k => skillsOf(characterOf(...TARGETS[k], false).id).join("+")).join(", ")})`)
