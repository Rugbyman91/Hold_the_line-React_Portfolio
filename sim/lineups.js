// The line-ups the run simulation chose (sim/results/runs[/<dir>]/waves.csv), to fight the waves
// again with changes (analyse.js, skilltest.js). A player is one faction ("orc") or several ("orc+elf").

import { readFileSync, existsSync } from "node:fs"
import { buildRoster } from "../src/data/characters"
import { getWave, blueprintKey } from "../src/data/waves"

export const { baseCharacters, evolutionCharacters } = buildRoster()
export const CLASSES = [...new Set(baseCharacters.map(c => c.class))]
export const characterOf = (race, cls, evolved) => (evolved ? evolutionCharacters : baseCharacters).find(c => c.race === race && c.class === cls)

export const NO_SKILLS = 0 // a character id without skills

// runs[player] = [{ enemy, boards: [20 boards of 8 slots] }], at most `maxRuns` runs per player and enemy
export function loadRuns(file, maxRuns = Infinity) {
    const lines = readFileSync(file, "utf8").trim().split(/\r?\n/).slice(1)
    const byName = player => Object.fromEntries([
        ...baseCharacters.filter(c => player.split("+").includes(c.race)).map(c => [c.name, c]),
        ...evolutionCharacters.filter(c => player.split("+").includes(c.race)).map(c => [`*${c.name}`, c]),
    ])
    const runs = {}
    const count = {}
    for (const line of lines) {
        const [player, enemy, run, wave, , , , , , , , board] = line.split(";")
        const list = (runs[player] ??= {})
        const id = `${enemy}#${run}`
        if (!list[id]) {
            const matchup = `${player}>${enemy}`
            if ((count[matchup] ?? 0) >= maxRuns) continue
            count[matchup] = (count[matchup] ?? 0) + 1
            list[id] = { enemy, boards: [] }
        }
        const names = byName(player)
        list[id].boards[Number(wave) - 1] = board.split("|").map(n => (n === "-" ? null : names[n]))
    }
    return Object.fromEntries(Object.entries(runs).map(([p, list]) => [p, Object.values(list)]))
}

// The difficulty a run simulation was made on (from the blueprint sets in its runs.csv)
export function difficultyOf(dir) {
    const file = `${dir}/runs.csv`
    if (!existsSync(file)) return "normal"
    const [header, first] = readFileSync(file, "utf8").split(/\r?\n/)
    const key = first?.split(";")[header.split(";").indexOf("blueprints")] ?? "normal_std"
    return key.split("_")[0]
}

// The enemy waves the player could face: a list of boards. One enemy faction = 1 board;
// "a+b" (2 enemy factions, hard) = both row orders, as the player doesn't know which one comes.
// enemySkills false = their skills off.
export function enemyBoard(player, enemy, wave, enemySkills = true, difficulty = "normal") {
    const pair = enemy.split("+")
    const orders = pair.length > 1 ? [pair, [...pair].reverse()] : [pair]
    const key = blueprintKey(difficulty, player.split("+"))
    return orders.map(order => {
        const team = getWave(wave, order, key).team
        return enemySkills ? team : team.map(u => (u ? { ...u, id: NO_SKILLS } : null))
    })
}
