// The line-ups the run simulation chose (sim/results/runs/<dir>/*_waves.csv), to fight the waves
// again with changes (analyse.js, skilltest.js).

import { readFileSync } from "node:fs"
import { buildRoster } from "../src/data/characters"
import { getWave, blueprintKey } from "../src/data/waves"

export const { baseCharacters, evolutionCharacters } = buildRoster()
export const CLASSES = [...new Set(baseCharacters.map(c => c.class))]
export const characterOf = (race, cls, evolved) => (evolved ? evolutionCharacters : baseCharacters).find(c => c.race === race && c.class === cls)

export const NO_SKILLS = 0 // a character id without skills

// runs[player] = [{ enemy, boards: [20 boards of 8 slots] }], the first `maxRuns` runs per matchup
export function loadRuns(file, maxRuns) {
    const lines = readFileSync(file, "utf8").trim().split(/\r?\n/).slice(1)
    const byName = race => Object.fromEntries([
        ...baseCharacters.filter(c => c.race === race).map(c => [c.name, c]),
        ...evolutionCharacters.filter(c => c.race === race).map(c => [`*${c.name}`, c]),
    ])
    const runs = {}
    for (const line of lines) {
        const [player, enemy, run, wave, , , , , , , , board] = line.split(";")
        if (Number(run) > maxRuns) continue
        const names = byName(player)
        const list = (runs[player] ??= {})
        const entry = (list[`${enemy}#${run}`] ??= { enemy, boards: [] })
        entry.boards[Number(wave) - 1] = board.split("|").map(n => (n === "-" ? null : names[n]))
    }
    return Object.fromEntries(Object.entries(runs).map(([p, list]) => [p, Object.values(list)]))
}

// The enemy wave the player faced (normal difficulty); enemySkills false = their skills off
export function enemyBoard(player, enemy, wave, enemySkills = true) {
    const team = getWave(wave, enemy, blueprintKey("normal", [player])).team
    return enemySkills ? team : team.map(u => (u ? { ...u, id: NO_SKILLS } : null))
}
