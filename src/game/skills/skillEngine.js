import { SKILLS, TOKENS } from "./skills"
import { ROW_SIZE } from "../constants"

// The skill engine works on "battle units": mutable copies of the characters with a
// team (0 = player, 1 = enemy), a row ("front"/"back") and a column.
// Everything that happens is also recorded in battle.events, so the UI can play it back.

// ---------------------------------------------------------------------------
// Board helpers: the only place that knows what the board looks like
// ---------------------------------------------------------------------------
export const alive = team => team.filter(u => u.hp > 0)
const otherRow = row => (row === "front" ? "back" : "front")
const unitAt = (team, row, col) => alive(team).find(u => u.row === row && u.col === col)

// Where a unit stands, in the terms the UI uses: side + slot index 0-7
export function positionOf(unit) {
    return {
        side: unit.team === 0 ? "team" : "enemy",
        index: (unit.row === "front" ? 0 : ROW_SIZE) + unit.col,
    }
}

function emit(battle, type, unit, extra = {}) {
    battle.events.push({ type, unit: positionOf(unit), ...extra })
}

export function pickRandom(list, count = 1) {
    const copy = [...list]
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy.slice(0, count)
}

// All units in the same row within "radius" columns of the center.
// radius 0 = only the center, radius 1 = also left and right, ...
function around(team, center, radius = 1, skipCenter = false) {
    if (!center) return []
    return alive(team).filter(u =>
        u.row === center.row &&
        Math.abs(u.col - center.col) <= radius &&
        !(skipCenter && u === center)
    )
}

// Looks in the preferred row first, then in the other one
function freeSlot(team, preferredRow = "front") {
    for (const row of [preferredRow, otherRow(preferredRow)]) {
        for (let col = 0; col < ROW_SIZE; col++) {
            if (!unitAt(team, row, col)) return { row, col }
        }
    }
    return null
}

// ---------------------------------------------------------------------------
// Selectors: WHO is affected
// ---------------------------------------------------------------------------
const SELECTORS = {
    self: c => [c.self],
    target: c => (c.target ? [c.target] : []),
    attacker: c => (c.attacker ? [c.attacker] : []),
    previous: c => c.previous ?? [],

    behindTarget: c => {
        const u = c.target && unitAt(c.enemies, otherRow(c.target.row), c.target.col)
        return u ? [u] : []
    },
    aroundTarget: (c, a) => around(c.enemies, c.target, a.radius, a.skipCenter),
    aroundSelf: (c, a) => around(c.allies, c.self, a.radius, a.skipCenter),

    randomEnemy: (c, a) => pickRandom(alive(c.enemies), a.count),
    randomEnemyFront: (c, a) => pickRandom(alive(c.enemies).filter(u => u.row === "front"), a.count),
    randomEnemyBack: (c, a) => pickRandom(alive(c.enemies).filter(u => u.row === "back"), a.count),
    randomAlly: (c, a) => pickRandom(alive(c.allies).filter(u => u !== c.self), a.count),

    weakestAlly: c => alive(c.allies).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp).slice(0, 1),
    frontAllies: c => alive(c.allies).filter(u => u.row === "front"),
    allAllies: c => alive(c.allies),
    allEnemies: c => alive(c.enemies),
    alliesOfRace: c => alive(c.allies).filter(u => u.race === c.self.race),
}

// ---------------------------------------------------------------------------
// How much: one formula for damage, healing, buffs and statuses
// ---------------------------------------------------------------------------
function amount(a, c, unit) {
    const v = a.value ?? 0
    switch (a.base) {
        case "strength": return Math.round(c.self.strength * v)
        case "maxHp": return Math.round(c.self.maxHp * v)
        case "targetMaxHp": return Math.round(unit.maxHp * v)
        case "damage": return Math.round((c.damage ?? 0) * v) // damage dealt or taken
        case "raceCount": return v * alive(c.allies).filter(u => u !== c.self && u.race === c.self.race).length
        default: return v // fixed value
    }
}

// ---------------------------------------------------------------------------
// Effects: WHAT happens (these are all the mechanics of the game)
// ---------------------------------------------------------------------------
const EFFECTS = {
    // A reaction (onHit) doesn't trigger another reaction, so thorns vs thorns can't loop forever
    damage: (u, n, a, c) => dealDamage(c.battle, u, n, c.self, c.trigger !== "onHit"),

    heal: (u, n, a, c) => {
        const healed = Math.min(u.maxHp - u.hp, n)
        if (healed <= 0) return
        u.hp += healed
        emit(c.battle, "heal", u, { amount: healed })
    },

    buff: (u, n, a, c) => {
        const before = u[a.stat]
        u[a.stat] = Math.max(0, u[a.stat] + n)
        if (a.stat === "maxHp") u.hp += n
        const change = u[a.stat] - before
        if (change !== 0) emit(c.battle, "buff", u, { stat: a.stat, amount: change })
    },

    // shield, poison, stun, taunt, flying, revive. A value of 0 removes the status.
    status: (u, n, a, c) => {
        const value = a.stack ? (u.status[a.status] ?? 0) + n : n
        if ((u.status[a.status] ?? 0) === value) return
        u.status[a.status] = value
        emit(c.battle, "status", u, { status: a.status, value })
    },

    push: (u, n, a, c) => {
        const team = c.battle.teams[u.team]
        const other = unitAt(team, otherRow(u.row), u.col)
        const from = positionOf(u)
        if (other) other.row = u.row
        u.row = otherRow(u.row)
        c.battle.events.push({ type: "move", unit: from, to: positionOf(u) })
    },

    summon: (u, n, a, c) => {
        for (let i = 0; i < (a.count ?? 1); i++) summon(c.battle, c.self, a.token)
    },
}

// ---------------------------------------------------------------------------
// Running skills
// ---------------------------------------------------------------------------
export function initSkills(unit, skillIds = []) {
    unit.skills = [].concat(skillIds)
    unit.status = {}
    unit.counters = {}
}

// Evolved: the fields in "evo" override those of every action
export function resolveSkill(id, unit) {
    const skill = SKILLS[id]
    if (!unit.evolved || !skill.evo) return skill
    const { every, ...overrides } = skill.evo
    return {
        ...skill,
        every: every ?? skill.every,
        actions: skill.actions.map(a => ({ ...a, ...overrides })),
    }
}

export function fireSkills(battle, trigger, unit, extra = {}) {
    if (unit.hp <= 0) return

    for (const id of unit.skills) {
        const skill = resolveSkill(id, unit)
        if (skill.trigger !== trigger) continue

        if (skill.every) {
            unit.counters[id] = (unit.counters[id] ?? 0) + 1
            if (unit.counters[id] % skill.every !== 0) continue
        }

        const ctx = {
            battle,
            trigger,
            self: unit,
            allies: battle.teams[unit.team],
            enemies: battle.teams[1 - unit.team],
            ...extra,
        }

        battle.events.push({ type: "skill", unit: positionOf(unit), skill: id, name: skill.name })
        for (const a of skill.actions) {
            const targets = SELECTORS[a.target](ctx, a)
            for (const t of targets) EFFECTS[a.effect](t, amount(a, ctx, t), a, ctx)
            ctx.previous = targets
        }
    }
}

export function fireAll(battle, trigger) {
    for (const team of battle.teams) {
        for (const u of alive(team)) fireSkills(battle, trigger, u)
    }
}

// ---------------------------------------------------------------------------
// Battle rules used by the battle loop
// ---------------------------------------------------------------------------
export function dealDamage(battle, unit, n, source, react = true) {
    if (n <= 0 || unit.hp <= 0) return 0
    if (unit.status.shield > 0) {
        unit.status.shield--
        emit(battle, "block", unit)
        return 0
    }

    unit.hp -= n
    emit(battle, "damage", unit, { amount: n })
    if (unit.hp <= 0) handleDeath(battle, unit, source)
    else if (react && source && source !== unit) {
        fireSkills(battle, "onHit", unit, { attacker: source, damage: n })
    }
    return n
}

function handleDeath(battle, unit, killer) {
    if (unit.status.revive) {
        unit.hp = Math.max(1, Math.round(unit.maxHp * unit.status.revive))
        unit.status.revive = 0
        emit(battle, "revive", unit, { hp: unit.hp })
        return
    }
    unit.hp = 0
    emit(battle, "death", unit)

    if (killer && killer !== unit) fireSkills(battle, "onKill", killer, { target: unit })

    for (const team of battle.teams) {
        for (const u of alive(team)) {
            fireSkills(battle, u.team === unit.team ? "allyDeath" : "enemyDeath", u, { target: unit })
            fireSkills(battle, "anyDeath", u, { target: unit })
        }
    }
}

function summon(battle, owner, tokenId) {
    const team = battle.teams[owner.team]
    const token = TOKENS[tokenId]
    const slot = freeSlot(team, token.row)
    if (!slot) return // board full: the summon fizzles

    const unit = {
        uid: battle.nextUid++,
        id: null,
        name: token.name,
        race: token.race ?? owner.race,
        hp: token.hp,
        maxHp: token.hp,
        strength: token.strength,
        ...slot,
        team: owner.team,
        evolved: false,
        isToken: true,
        tokenId,
    }
    initSkills(unit, token.skills ?? [])
    team.push(unit)
    emit(battle, "summon", unit, { name: unit.name })
    fireSkills(battle, "battleStart", unit)
}

// The backline can only be reached once the enemy frontline is completely dead.
// Taunt only works from the frontline and comes first.
// Flying is the only exception to the backline protection.
export function chooseTarget(attacker, enemies) {
    const pool = alive(enemies)
    const front = pool.filter(u => u.row === "front")
    const back = pool.filter(u => u.row === "back")

    const taunters = front.filter(u => u.status.taunt)
    if (taunters.length) return pickRandom(taunters)[0]

    if (attacker.status.flying && back.length) return pickRandom(back)[0]

    return pickRandom(front.length ? front : back)[0]
}

// Returns false when the unit is stunned this turn
export function canAttack(battle, unit) {
    if (unit.status.stun > 0) {
        unit.status.stun--
        emit(battle, "stunned", unit)
        return false
    }
    return true
}

// Called at the start of every unit's turn, before canAttack.
// 1. Poison ticks: it ignores shields and drops by 1 every turn of the poisoned unit.
// 2. Then the unit's "onTurn" skills go off (heals, shields, ...).
export function startTurn(battle, unit) {
    if (unit.hp <= 0) return
    if (unit.status.poison > 0) {
        const tick = unit.status.poison
        unit.hp -= tick
        unit.status.poison--
        emit(battle, "poison", unit, { amount: tick })
        if (unit.hp <= 0) {
            handleDeath(battle, unit, null)
            if (unit.hp <= 0) return
        }
    }
    fireSkills(battle, "onTurn", unit)
}
