// Finds battles that never end (no winner after 400 turns) and shows who is left standing.
// Run: npm run sim:stalemates
import { baseCharacters, evolutionCharacters } from "../src/data/characters"
import { createBattle, startBattle, takeTurn, battleOutcome } from "../src/game/battle"
import { alive } from "../src/game/skills/skillEngine"
import { TEAM_SIZE, ROW_SIZE } from "../src/game/constants"

const BATTLES = 20000
const MAX_TURNS = 400
const BUDGETS = [8, 14, 22]
const evolvedOf = Object.fromEntries(evolutionCharacters.map(c => [c.id, c]))
const pick = list => list[Math.floor(Math.random() * list.length)]

function buyTeam(budget) {
    const units = []
    let gold = budget
    while (units.length < TEAM_SIZE) {
        const affordable = baseCharacters.filter(c => c.price <= gold)
        if (!affordable.length) break
        const c = pick(affordable)
        if (c.price * 3 <= gold && Math.random() < 0.35) { units.push(evolvedOf[c.id]); gold -= c.price * 3 }
        else { units.push(c); gold -= c.price }
    }
    const sorted = units.sort((a, b) => b.hp - a.hp)
    const front = Math.min(ROW_SIZE, Math.ceil(sorted.length / 2))
    const board = Array(TEAM_SIZE).fill(null)
    sorted.forEach((u, i) => { board[i < front ? i : ROW_SIZE + i - front] = u })
    return board
}

const describe = u => `${u.name}${u.evolved ? "*" : ""} [${u.race} ${u.class ?? "token"}] hp ${u.hp}/${u.maxHp} str ${u.strength}` +
    ` skills: ${u.skills.join(",") || "-"} status: ${JSON.stringify(Object.fromEntries(Object.entries(u.status).filter(([, v]) => v)))}`

let stalemates = 0
const causes = {}
const examples = []

for (let i = 0; i < BATTLES; i++) {
    const budget = pick(BUDGETS)
    const battle = createBattle({ team: buyTeam(budget), enemy: buyTeam(budget) })
    startBattle(battle)
    let side = 0, turns = 0
    while (!battleOutcome(battle) && turns < MAX_TURNS) { takeTurn(battle, side); side = 1 - side; turns++ }
    if (battleOutcome(battle)) continue

    stalemates++
    const survivors = battle.teams.flatMap(team => alive(team))
    const allZeroStrength = battle.teams.map(team => alive(team).every(u => u.strength === 0))
    const key = allZeroStrength.some(Boolean)
        ? "a side has only 0-strength units left"
        : survivors.some(u => (u.status.shield ?? 0) > 0) ? "shields keep blocking" : "other (heals outpace damage)"
    causes[key] = (causes[key] ?? 0) + 1
    for (const u of survivors) for (const s of u.skills) causes[`  survivor has ${s}`] = (causes[`  survivor has ${s}`] ?? 0) + 1
    if (examples.length < 6) examples.push(battle.teams.map(team => alive(team).map(describe)))
}

console.log(`${stalemates} of ${BATTLES} battles (${(stalemates / BATTLES * 100).toFixed(2)}%) had no winner after ${MAX_TURNS} turns`)
Object.entries(causes).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`${String(v).padStart(5)}  ${k}`))
examples.forEach((teams, i) => {
    console.log(`\nExample ${i + 1}`)
    teams.forEach((units, t) => { console.log(`  ${t === 0 ? "side A" : "side B"}:`); units.forEach(u => console.log(`    ${u}`)) })
})
