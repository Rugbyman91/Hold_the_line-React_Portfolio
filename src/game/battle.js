import { factions } from "../data/characters"
import { TEAM_SIZE, ROW_SIZE } from './constants'
import { skillsOf } from './skills/skills'
import {
    alive, initSkills, fireAll, dealDamage, chooseTarget, startTurn, positionOf, fireSkills,
    applyRivalry, attackDamage, burnBeforeAttack, reactToHit, canFight, strengthOf, isSummoned,
} from './skills/skillEngine'

// Battle rules
// - Sides take turns, the player ("team") always starts.
// - Each side attacks with its next living unit: frontline left to right, then backline,
//   then back to the first living unit. Tokens never attack and are skipped.
// - The defender is random, but the frontline must be defeated before the backline can
//   be hit (taunt changes that, see chooseTarget).
// - A side without a unit that can still fight (alive, not a token, strength above 0) loses.
//   If both sides are out at the same time, the player wins.
// - Skills (src/game/skills) react to the start of the battle, turns, attacks, hits and deaths.
//
// The UI works with two arrays of 8 slots per side; the engine with battle units that have
// a row and a column. createBattle and battleSnapshot convert between the two.

const SIDES = ["team", "enemy"]

const slotIndex = unit => (unit.row === "front" ? 0 : ROW_SIZE) + unit.col

export function hasLivingUnits(team) {
    return team.some(unit => unit !== null)
}

// From { team, enemy } (arrays of 8 slots) to a battle with mutable battle units.
// skills: false switches every skill (and Rivalry) off, for the balance simulation.
export function createBattle(teams, { skills = true } = {}) {
    const battle = {
        teams: [[], []],
        events: [],
        nextUid: 1,
        lastSlot: [-1, -1],
        firstDeath: [false, false],
        skillsOn: skills,
    }

    SIDES.forEach((side, teamIndex) => {
        teams[side].forEach((character, index) => {
            if (!character) return
            const unit = {
                ...character,
                uid: battle.nextUid++,
                kind: "unit",
                team: teamIndex,
                row: index < ROW_SIZE ? "front" : "back",
                col: index % ROW_SIZE,
                maxHp: character.hp,
            }
            initSkills(unit, skills ? skillsOf(character.id) : [])
            battle.teams[teamIndex].push(unit)
        })
    })

    return battle
}

// Back to { team, enemy } arrays of 8 slots, for the board.
// strength is what the unit hits for right now (after weaken); tokens have none.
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
                hero: unit.hero ?? false,
                hard: unit.hard ?? false,
                kind: unit.kind,
                isToken: isSummoned(unit),
                tokenId: unit.tokenId ?? null,
                hp: unit.hp,
                maxHp: unit.maxHp,
                strength: unit.kind === "token" ? null : strengthOf(unit),
                status: { ...unit.status },
            }
        }
    })

    return snapshot
}

// Next attacker after the last one that attacked, wrapping around to the first
function nextAttacker(battle, teamIndex) {
    const units = alive(battle.teams[teamIndex])
        .filter(unit => unit.kind !== "token")
        .sort((a, b) => slotIndex(a) - slotIndex(b))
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

// Rivalry, then the skills that fire before the first attack (buffs, statuses, pre-battle hits)
export function startBattle(battle) {
    return collectEvents(battle, () => {
        if (battle.skillsOn) applyRivalry(battle)
        fireAll(battle, "battleStart")
    })
}

// One turn of one side:
// poison -> onTurn skills -> burn -> attack -> the target's reactions -> onAttack skills
// -> allyAttack skills of its side (itself too), when the attacker is hurt and still alive.
// A unit without strength (weakened to 0) skips its attack.
export function takeTurn(battle, teamIndex) {
    return collectEvents(battle, () => {
        const attacker = nextAttacker(battle, teamIndex)
        if (!attacker) return

        startTurn(battle, attacker)
        if (attacker.hp <= 0 || strengthOf(attacker) <= 0) return

        burnBeforeAttack(battle, attacker)
        if (attacker.hp <= 0) return

        const target = chooseTarget(attacker, battle.teams[1 - teamIndex])
        if (!target) return

        battle.events.push({ type: "attack", unit: positionOf(attacker), target: positionOf(target) })
        const damage = dealDamage(battle, target, attackDamage(battle, attacker, target), attacker, "attack")
        reactToHit(battle, target, attacker, damage)
        fireSkills(battle, "onAttack", attacker, { target, damage })
        if (attacker.hp > 0 && attacker.hp < attacker.maxHp) {
            const aura = { healed: 0 } // the share of max health healed after this attack, for capped heals
            for (const ally of alive(battle.teams[teamIndex])) fireSkills(battle, "allyAttack", ally, { attacker, aura })
        }
    })
}

// "win" or "lose" once a side has nobody left who can fight, otherwise null.
// If both sides are out at the same time, the player wins: no enemies left means no danger.
export function battleOutcome(battle) {
    if (!battle.teams[1].some(canFight)) return "win"
    if (!battle.teams[0].some(canFight)) return "lose"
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

    // No turn limit: the rules are made so that every battle ends (see the balance simulation)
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

// The enemy board of a wave (see getWave in waves.js): 8 slots
export function createEnemyTeam(wave) {
    return wave.team.map(unit => (unit ? { ...unit } : null))
}

// The enemy factions of a run: count different factions the player doesn't play
export function getEnemyFactions(selectedFactions, count = 1) {
    const available = factions.filter(faction => !selectedFactions.includes(faction))
    const picked = []
    while (picked.length < count && available.length) {
        picked.push(available.splice(Math.floor(Math.random() * available.length), 1)[0])
    }
    return picked
}

// The rows of a wave: [front faction, back faction], drawn anew for every wave (not predictable)
export function rowOrder(enemyFactions) {
    if (enemyFactions.length < 2) return [enemyFactions[0], enemyFactions[0]]
    return Math.random() < 0.5 ? [enemyFactions[0], enemyFactions[1]] : [enemyFactions[1], enemyFactions[0]]
}

// "orc horde", "orc & undead horde"
export const hordeName = enemyFactions => `${enemyFactions.join(" & ")} horde`
