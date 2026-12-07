import { getCharacterById, getEvoCharacterById, factions } from "../data/characters"
import { TEAM_SIZE, ROW_SIZE } from './constants'
import { skillsOf } from './skills/skills'
import {
    alive, initSkills, fireAll, fireSkills, dealDamage, chooseTarget, canAttack, startTurn, positionOf,
} from './skills/skillEngine'

// Battle rules
// - Sides take turns, the player ("team") always starts.
// - Each side attacks with its next living unit: frontline left to right, then backline,
//   then back to the first living unit.
// - The defender is random, but the frontline must be defeated before the backline can
//   be hit (taunt and flying change that, see chooseTarget).
// - Skills (src/game/skills) react to the start of the battle, turns, attacks, hits and deaths.
//
// The UI works with two arrays of 8 slots per side; the engine with battle units that have
// a row and a column. createBattle and battleSnapshot convert between the two.

const SIDES = ["team", "enemy"]

const slotIndex = unit => (unit.row === "front" ? 0 : ROW_SIZE) + unit.col

export function hasLivingUnits(team) {
    return team.some(unit => unit !== null)
}

// From { team, enemy } (arrays of 8 slots) to a battle with mutable battle units
export function createBattle(teams) {
    const battle = { teams: [[], []], events: [], nextUid: 1, lastSlot: [-1, -1] }

    SIDES.forEach((side, teamIndex) => {
        teams[side].forEach((character, index) => {
            if (!character) return
            const unit = {
                ...character,
                uid: battle.nextUid++,
                team: teamIndex,
                row: index < ROW_SIZE ? "front" : "back",
                col: index % ROW_SIZE,
                maxHp: character.hp,
            }
            initSkills(unit, skillsOf(character.id))
            battle.teams[teamIndex].push(unit)
        })
    })

    return battle
}

// Back to { team, enemy } arrays of 8 slots, for the board
export function battleSnapshot(battle) {
    const snapshot = { team: Array(TEAM_SIZE).fill(null), enemy: Array(TEAM_SIZE).fill(null) }

    battle.teams.forEach((units, teamIndex) => {
        for (const unit of alive(units)) {
            snapshot[SIDES[teamIndex]][slotIndex(unit)] = {
                id: unit.id,
                name: unit.name,
                race: unit.race,
                class: unit.class,
                image: unit.image,
                detailImage: unit.detailImage,
                evolved: unit.evolved,
                isToken: Boolean(unit.isToken),
                tokenId: unit.tokenId ?? null,
                hp: unit.hp,
                maxHp: unit.maxHp,
                strength: unit.strength,
                status: { ...unit.status },
            }
        }
    })

    return snapshot
}

// Next living unit after the last one that attacked, wrapping around to the first
function nextAttacker(battle, teamIndex) {
    const units = alive(battle.teams[teamIndex]).sort((a, b) => slotIndex(a) - slotIndex(b))
    if (!units.length) return null

    const next = units.find(unit => slotIndex(unit) > battle.lastSlot[teamIndex]) ?? units[0]
    battle.lastSlot[teamIndex] = slotIndex(next)
    return next
}

function collectEvents(battle, action) {
    battle.events = []
    action()
    return battle.events
}

// Skills that fire before the first attack (shields, summons, pre-battle hits, buffs)
export function startBattle(battle) {
    return collectEvents(battle, () => fireAll(battle, "battleStart"))
}

// One turn of one side: poison, onTurn skills, then (unless stunned) an attack.
// Every stack of berserk gives one extra attack in the same turn (berserk 2 = 3 attacks);
// each attack picks a new target and fires the attacker's onAttack skills again.
export function takeTurn(battle, teamIndex) {
    return collectEvents(battle, () => {
        const attacker = nextAttacker(battle, teamIndex)
        if (!attacker) return

        startTurn(battle, attacker)
        if (attacker.hp <= 0 || !canAttack(battle, attacker)) return

        const enemies = battle.teams[1 - teamIndex]
        const attacks = 1 + (attacker.status.berserk ?? 0)

        for (let i = 0; i < attacks; i++) {
            if (attacker.hp <= 0 || !alive(enemies).length) return

            const target = chooseTarget(attacker, enemies)
            battle.events.push({ type: "attack", unit: positionOf(attacker), target: positionOf(target) })
            const damage = dealDamage(battle, target, attacker.strength, attacker)
            fireSkills(battle, "onAttack", attacker, { target, damage })
        }
    })
}

// "win" or "lose" once a side is wiped out, otherwise null.
// If both sides fall at the same time, the player wins: no enemies left means no danger.
export function battleOutcome(battle) {
    if (!alive(battle.teams[1]).length) return "win"
    if (!alive(battle.teams[0]).length) return "lose"
    return null
}

// Plays out a battle turn by turn. Timing and visuals are injected so this stays testable:
// - animate(events) plays back what happened in one step (start of battle, or one turn)
// - onUpdate(teams) receives the new { team, enemy } boards after every step
// - pause() runs between turns, isCancelled() stops the battle (e.g. page left)
// Resolves to "win", "lose" or "cancelled".
export async function runBattle({ teams: startTeams, animate, onUpdate, pause, isCancelled }) {
    const battle = createBattle(startTeams)

    async function show(events) {
        if (!events.length) return
        await animate(events)
        if (!isCancelled()) onUpdate(battleSnapshot(battle))
    }

    await show(startBattle(battle))
    if (isCancelled()) return "cancelled"

    // No turn limit: the skills are balanced so that every battle ends
    let side = 0
    while (true) {
        const outcome = battleOutcome(battle)
        if (outcome) return outcome

        await show(takeTurn(battle, side))
        if (isCancelled()) return "cancelled"

        if (!battleOutcome(battle)) {
            await pause()
            if (isCancelled()) return "cancelled"
        }
        side = 1 - side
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
