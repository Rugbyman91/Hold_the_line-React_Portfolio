import { getCharacterById, getEvoCharacterById, factions } from '../Data/Characters/characterManager'
import { TEAM_SIZE, ROW_SIZE } from './constants'

// Battle rules
// - Sides take turns, the player ("team") always starts.
// - Each side attacks with its next living unit, left to right, frontrow before backrow.
// - The defender is random, but the frontrow must be defeated before the backrow can be hit.
// All functions here are pure: teams are never mutated, a hit returns a new team.

const OPPONENT = { team: "enemy", enemy: "team" }

export function hasLivingUnits(team) {
    return team.some(unit => unit !== null)
}

// Next living unit from startIndex on, wrapping around to the start
export function selectAttacker(team, startIndex) {
    for (let i = startIndex; i < TEAM_SIZE; i++) {
        if (team[i] !== null) return i
    }
    for (let i = 0; i < startIndex; i++) {
        if (team[i] !== null) return i
    }
    return null
}

function livingIndexes(team, from, to) {
    const indexes = []
    for (let i = from; i < to; i++) {
        if (team[i] !== null) indexes.push(i)
    }
    return indexes
}

// Random living frontrow unit; only when the frontrow is gone, a random backrow unit
export function selectDefender(team) {
    const frontrow = livingIndexes(team, 0, ROW_SIZE)
    const candidates = frontrow.length > 0 ? frontrow : livingIndexes(team, ROW_SIZE, TEAM_SIZE)

    if (candidates.length === 0) return null
    return candidates[Math.floor(Math.random() * candidates.length)]
}

// Returns a new team in which the defender lost `damage` hp (and is removed at 0 hp)
export function applyAttack(team, defenderIndex, damage) {
    const defender = team[defenderIndex]
    const hp = defender.hp - damage

    return team.map((unit, index) =>
        index !== defenderIndex ? unit
        : hp > 0 ? { ...defender, hp }
        : null
    )
}

// Plays out a battle turn by turn. Timing and visuals are injected so this stays testable:
// - animate({ side, attacker, defender }) runs before a hit is applied
// - onUpdate(teams) receives the new { team, enemy } after every hit
// - pause() runs between turns, isCancelled() stops the battle (e.g. page left)
// Resolves to "win", "lose" or "cancelled".
export async function runBattle({ teams: startTeams, animate, onUpdate, pause, isCancelled }) {
    let teams = startTeams
    const nextAttacker = { team: 0, enemy: 0 }
    let side = "team"

    while (true) {
        const opponent = OPPONENT[side]
        const attacker = selectAttacker(teams[side], nextAttacker[side])
        const defender = attacker === null ? null : selectDefender(teams[opponent])

        if (attacker === null || defender === null) {
            nextAttacker[side] = 0
        } else {
            await animate({ side, attacker, defender })
            if (isCancelled()) return "cancelled"

            const damage = teams[side][attacker].strength
            teams = { ...teams, [opponent]: applyAttack(teams[opponent], defender, damage) }
            onUpdate(teams)
            nextAttacker[side] = attacker + 1
        }

        if (!hasLivingUnits(teams[opponent])) {
            return side === "team" ? "win" : "lose"
        }

        await pause()
        if (isCancelled()) return "cancelled"

        side = opponent
    }
}

export function createEnemyTeam(wave) {
    const enemyTeam = Array(TEAM_SIZE).fill(null)

    wave.enemies.forEach(enemy => {
        enemyTeam[enemy.position] = enemy.evolved
            ? getEvoCharacterById(enemy.character)
            : getCharacterById(enemy.character)
    })

    return enemyTeam
}

export function getEnemyFaction(selectedFactions) {
    const availableFactions = factions.filter(
        faction => !selectedFactions.includes(faction)
    )

    return availableFactions[Math.floor(Math.random() * availableFactions.length)]
}
