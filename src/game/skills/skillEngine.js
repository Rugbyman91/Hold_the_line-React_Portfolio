import { SKILLS, TOKENS, AILMENTS } from "./skills"
import { ROW_SIZE } from "../constants"

// The skill engine works on "battle units": mutable copies of the characters with a
// team (0 = player, 1 = enemy), a row ("front"/"back"), a column and a kind:
//   "unit"   a bought character
//   "minion" summoned, attacks; one stat: strength = health
//   "token"  summoned, never attacks and doesn't count as a fighter
// Everything that happens is also recorded in battle.events, so the UI can play it back.

const POISON_BURN_RATE = 0.05 // poison and burn: 5% of max health per stack
const WEAKEN_RATE = 0.1 // weaken: -10% strength per stack
const DAZE_FACTOR = 0.5 // a dazed attack does half damage
const TAUNT_HEAL = 0.05 // a taunting unit heals 5% when an attack hits it

// ---------------------------------------------------------------------------
// Board helpers: the only place that knows what the board looks like
// ---------------------------------------------------------------------------
export const alive = team => team.filter(u => u.hp > 0)
export const isSummoned = unit => unit.kind !== "unit"
const otherRow = row => (row === "front" ? "back" : "front")
const unitAt = (team, row, col) => team.find(u => u.hp > 0 && u.row === row && u.col === col)
const neighbours = (team, unit) => alive(team).filter(u => u.row === unit.row && Math.abs(u.col - unit.col) === 1)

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

function freeColumns(team, row) {
    return Array.from({ length: ROW_SIZE }, (_, col) => col).filter(col => !unitAt(team, row, col))
}

// Looks in the preferred row first, then in the other one
function freeSlot(team, preferredRow = "front") {
    for (const row of [preferredRow, otherRow(preferredRow)]) {
        const [col] = freeColumns(team, row)
        if (col !== undefined) return { row, col }
    }
    return null
}

// ---------------------------------------------------------------------------
// Strength: weaken lowers it, minions use their health, tokens never attack
// ---------------------------------------------------------------------------
export function strengthOf(unit) {
    if (unit.kind === "token") return 0
    if (unit.kind === "minion") return unit.hp
    return Math.max(0, Math.round(unit.strength * (1 - WEAKEN_RATE * (unit.status.weaken ?? 0))))
}

// A unit that can still win the battle: alive, not a token, and with strength to attack
export const canFight = unit => unit.hp > 0 && unit.kind !== "token" && strengthOf(unit) > 0

const ailmentsOn = unit => AILMENTS.filter(status => (unit.status[status] ?? 0) > 0)

// ---------------------------------------------------------------------------
// Selectors: WHO is affected
// ---------------------------------------------------------------------------
const living = unit => (unit && unit.hp > 0 ? [unit] : [])

const SELECTORS = {
    self: c => [c.self],
    target: c => living(c.target),
    attacker: c => living(c.attacker),
    killer: c => living(c.killer),
    previous: c => (c.previous ?? []).filter(u => u.hp > 0),

    targetNeighbors: c => (c.target ? neighbours(c.enemies, c.target) : []),
    targetAndNeighbors: c => (c.target ? [...living(c.target), ...neighbours(c.enemies, c.target)] : []),
    restOfTargetRow: c => (c.target ? alive(c.enemies).filter(u => u.row === c.target.row && u !== c.target) : []),
    selfNeighbors: c => neighbours(c.allies, c.self),

    randomEnemy: (c, a) => pickRandom(alive(c.enemies).filter(u => !(a.skipTokens && u.kind === "token")), a.count),
    randomEnemyFront: (c, a) => pickRandom(alive(c.enemies).filter(u => u.row === "front"), a.count),
    randomEnemyBack: (c, a) => pickRandom(alive(c.enemies).filter(u => u.row === "back"), a.count),
    randomAllies: (c, a) => pickRandom(alive(c.allies).filter(u => u !== c.self), a.count),
    randomFrontAllies: (c, a) => pickRandom(alive(c.allies).filter(u => u.row === "front"), a.count),
    randomInOwnRow: (c, a) => pickRandom(alive(c.allies).filter(u => u.row === c.self.row), a.count),
    randomOthersInOwnRow: (c, a) => pickRandom(alive(c.allies).filter(u => u.row === c.self.row && u !== c.self), a.count),
    othersInOwnRow: c => alive(c.allies).filter(u => u.row === c.self.row && u !== c.self),
    selfAndNeighbors: c => [c.self, ...neighbours(c.allies, c.self)],
    otherAllies: c => alive(c.allies).filter(u => u !== c.self && !isSummoned(u)),
    weakestAlly: c => alive(c.allies).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp).slice(0, 1),
    // The strongest other allies that are not summoned (highest strength right now)
    strongestAllies: (c, a) => alive(c.allies)
        .filter(u => u !== c.self && !isSummoned(u))
        .sort((x, y) => strengthOf(y) - strengthOf(x))
        .slice(0, a.count),
    summonedAlly: c => living(c.summoned),

    // One status, picked at random from all statuses on all enemies (Elemental Attunement)
    enemyAilment: c => {
        const options = alive(c.enemies).flatMap(u => ailmentsOn(u).map(status => ({ u, status })))
        if (!options.length) return []
        const [pick] = pickRandom(options)
        c.pickedStatus = pick.status
        return [pick.u]
    },
}

// ---------------------------------------------------------------------------
// How much: one formula for damage, healing, buffs and statuses
// ---------------------------------------------------------------------------
function amount(a, c, unit) {
    const v = a.value ?? 0
    switch (a.base) {
        case "strength": return Math.round(strengthOf(c.self) * v)
        case "maxHp": return Math.round(c.self.maxHp * v)
        case "targetMaxHp": return Math.round(unit.maxHp * v)
        case "damage": return Math.round((c.damage ?? 0) * v) // damage dealt or taken
        case "rowCount": return v * alive(c.allies).filter(u => u !== c.self && u.row === c.self.row).length
        default: return v // fixed value
    }
}

// ---------------------------------------------------------------------------
// Effects: WHAT happens
// ---------------------------------------------------------------------------
const EFFECTS = {
    // Damage from a skill is never an attack, so it never sets off onHit reactions
    damage: (u, n, a, c) => dealDamage(c.battle, u, n, c.self, "skill"),

    heal: (u, n, a, c) => heal(c.battle, u, n),

    // A share of the unit's max health, with a cap for all such heals of one attack together (Radiance)
    auraHeal: (u, n, a, c) => {
        const share = Math.min(a.max, c.aura.healed + a.value) - c.aura.healed
        if (share <= 0) return
        c.aura.healed += share
        heal(c.battle, u, Math.round(u.maxHp * share))
    },

    // Summoned units have one stat: a strength buff raises their health (and max health)
    buff: (u, n, a, c) => {
        if (n === 0) return
        if (isSummoned(u)) {
            u.maxHp += n
            u.hp += n
        } else {
            u.strength = Math.max(0, u.strength + n)
        }
        emit(c.battle, "buff", u, { stat: "strength", amount: n })
    },

    // cycle: the statuses take turns, one per time the skill is used (Prismatic Breath)
    status: (u, n, a, c) => applyStatus(c.battle, u, a.cycle ? a.cycle[(c.uses - 1) % a.cycle.length] : a.status, n, c.self),
    randomAilment: (u, n, a, c) => applyStatus(c.battle, u, pickRandom(AILMENTS)[0], n, c.self),
    intensify: (u, n, a, c) => applyStatus(c.battle, u, c.pickedStatus, n, c.self),

    summon: (u, n, a, c) => summon(c.battle, c.self, a.token, a.at, c.fallen),

    // A share of the unit's strength (value), counted from its strength before the first share;
    // several shares add up to at most a.max (Ancient Aura)
    strengthShare: (u, n, a, c) => {
        u.shareBase ??= u.strength
        const before = u.strengthShare ?? 0
        const share = Math.min(a.max, before + a.value) - before
        if (share <= 0) return
        u.strengthShare = before + share
        EFFECTS.buff(u, Math.round(u.shareBase * share), a, c)
    },
}

function heal(battle, unit, n) {
    const healed = Math.min(unit.maxHp - unit.hp, n)
    if (healed <= 0 || unit.hp <= 0) return
    unit.hp += healed
    emit(battle, "heal", unit, { amount: healed })
}

// Statuses stack: poison, burn, weaken, daze, shield and thorns add up; taunt is on or off.
// Weaken on a summoned unit (one stat) takes 10% of its health per stack instead.
export function applyStatus(battle, unit, status, n, source = null) {
    if (n <= 0 || unit.hp <= 0) return
    if (status === "weaken" && isSummoned(unit)) {
        loseHp(battle, unit, Math.max(1, Math.round(unit.hp * WEAKEN_RATE * n)), source, "weaken")
        return
    }
    if (status === "taunt") {
        if (unit.status.taunt) return
        unit.status.taunt = 1
    } else {
        unit.status[status] = (unit.status[status] ?? 0) + n
    }
    emit(battle, "status", unit, { status, value: unit.status[status] })
}

// ---------------------------------------------------------------------------
// Running skills
// ---------------------------------------------------------------------------
export function initSkills(unit, skillIds = []) {
    unit.skills = [].concat(skillIds)
    unit.status = {}
    unit.counters = {} // times each skill's trigger happened
    unit.uses = {} // times each skill was used
    unit.onceFrom = new Set() // "skill:uid" of the once-only effects this unit already received
    unit.lostHp = 0 // damage taken in total (for quarterHpLost)
    unit.quartersLost = 0
    unit.wasBelowHalf = false
}

// The actions of a skill as this unit uses them: evolved units use each action's "evo"
// fields, an enemy hero on hard difficulty its "hard" fields. Actions with evolvedOnly are
// skipped by units that are not evolved.
export function resolveActions(skill, unit) {
    return (skill.actions ?? [])
        .filter(action => !action.evolvedOnly || unit.evolved)
        .map(({ evo, hard, ...action }) => ({
            ...action,
            ...(unit.evolved && evo),
            ...(unit.hard && hard),
        }))
}

const limitOf = (skill, unit) => (unit.hard && skill.hard?.limit !== undefined ? skill.hard.limit : skill.limit)

// extra.phase (battleStart only): fire only the skills of that phase (no phase = 0)
export function fireSkills(battle, trigger, unit, extra = {}) {
    // A unit that has fallen only reacts to its own death
    if (unit.hp <= 0 && trigger !== "ownDeath") return

    for (const id of unit.skills) {
        const skill = SKILLS[id]
        if (skill.trigger !== trigger) continue
        if (extra.phase !== undefined && (skill.phase ?? 0) !== extra.phase) continue
        const actions = resolveActions(skill, unit)
        if (skill.actions?.length && !actions.length) continue // only evolved-only actions, not evolved

        unit.counters[id] = (unit.counters[id] ?? 0) + 1
        if (skill.every && unit.counters[id] % skill.every !== 0) continue
        const limit = limitOf(skill, unit)
        if (limit !== undefined && (unit.uses[id] ?? 0) >= limit) continue
        unit.uses[id] = (unit.uses[id] ?? 0) + 1

        const ctx = {
            battle,
            trigger,
            self: unit,
            allies: battle.teams[unit.team],
            enemies: battle.teams[1 - unit.team],
            uses: unit.uses[id],
            ...extra,
        }

        battle.events.push({ type: "skill", unit: positionOf(unit), skill: id, name: skill.name })
        for (const a of actions) {
            let targets = SELECTORS[a.target](ctx, a)
            if (a.once) {
                const key = `${id}:${unit.uid}`
                targets = targets.filter(t => !t.onceFrom.has(key))
                targets.forEach(t => t.onceFrom.add(key))
            }
            for (const t of targets) EFFECTS[a.effect](t, amount(a, ctx, t), a, ctx)
            ctx.previous = targets
        }
    }
}

// The order of the start skills: phase 1, the normal ones, phase 2, phase 3
const START_PHASES = [1, 0, 2, 3]

// Units summoned during the start already used their own start skills when they appeared
export function fireAll(battle, trigger) {
    const phases = trigger === "battleStart" ? START_PHASES : [undefined]
    for (const phase of phases) {
        for (const team of battle.teams) {
            for (const u of alive(team)) {
                if (trigger === "battleStart" && isSummoned(u)) continue
                fireSkills(battle, trigger, u, { phase })
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Damage and death
// ---------------------------------------------------------------------------

// kind: "attack", "skill", "reflect" (thorns and other reactions), "burn".
// A shield blocks one instance of any of these completely (poison goes past shields).
export function dealDamage(battle, unit, n, source, kind = "attack") {
    if (n <= 0 || unit.hp <= 0) return 0
    if (unit.status.shield > 0) {
        unit.status.shield--
        emit(battle, "block", unit)
        return 0
    }
    return loseHp(battle, unit, n, source, kind)
}

// Every loss of health goes through here: damage, poison, burn, weaken on summoned units
function loseHp(battle, unit, n, source, kind) {
    const lost = Math.min(n, unit.hp)
    unit.hp -= n
    unit.lostHp += lost
    emit(battle, "damage", unit, { amount: n, kind })

    if (unit.hp <= 0) {
        handleDeath(battle, unit, source)
        return n
    }

    if (!unit.wasBelowHalf && unit.hp < unit.maxHp / 2) {
        unit.wasBelowHalf = true
        fireSkills(battle, "belowHalf", unit)
    }
    while (unit.hp > 0 && unit.quartersLost < Math.floor(unit.lostHp / (unit.maxHp * 0.25))) {
        unit.quartersLost++
        fireSkills(battle, "quarterHpLost", unit)
    }
    return n
}

// The death of a summoned unit only sets off its own death effect (no kills, no ally deaths).
function handleDeath(battle, unit, killer) {
    unit.hp = 0
    emit(battle, "death", unit)

    const livingKiller = killer && killer.hp > 0 && killer.team !== unit.team ? killer : null
    fireSkills(battle, "ownDeath", unit, { killer: livingKiller, fallen: unit })
    if (isSummoned(unit)) return

    if (livingKiller) fireSkills(battle, "onKill", livingKiller, { target: unit })

    const first = !battle.firstDeath[unit.team]
    battle.firstDeath[unit.team] = true
    for (const ally of alive(battle.teams[unit.team])) {
        if (isSummoned(ally)) continue
        if (first) fireSkills(battle, "firstAllyDeath", ally, { fallen: unit })
        fireSkills(battle, "allyDeath", ally, { fallen: unit })
    }
}

// ---------------------------------------------------------------------------
// Summons
// ---------------------------------------------------------------------------

// Where the summoned units appear:
//   fallenSpot  the place of the ally that fell (taken: a free place in the token's row)
//   fallenRow   the fallen ally's place + every other free place in that row
//   ownSpot     the summoner's own place (it has just fallen)
//   free        a free place, preferably in the token's row
//   frontline   every free frontline place
function summonSpots(team, token, at, owner, fallen) {
    const spotOf = unit => (unit && !unitAt(team, unit.row, unit.col) ? { row: unit.row, col: unit.col } : null)
    switch (at) {
        case "fallenSpot": return [spotOf(fallen) ?? freeSlot(team, token.row)]
        case "ownSpot": return [spotOf(owner) ?? freeSlot(team, token.row)]
        case "fallenRow": {
            if (!fallen) return []
            const first = spotOf(fallen)
            const others = freeColumns(team, fallen.row).filter(col => col !== fallen.col).map(col => ({ row: fallen.row, col }))
            return first ? [first, ...others] : others.length ? others : [freeSlot(team, token.row)]
        }
        case "frontline": return freeColumns(team, "front").map(col => ({ row: "front", col }))
        default: return [freeSlot(team, token.row)]
    }
}

function summon(battle, owner, tokenId, at, fallen) {
    const team = battle.teams[owner.team]
    const token = TOKENS[tokenId]

    // A full board makes the summon fizzle (there is no queue)
    for (const slot of summonSpots(team, token, at, owner, fallen).filter(Boolean)) {
        const value = token.value * (owner.evolved ? 2 : 1)
        const unit = {
            uid: battle.nextUid++,
            id: null,
            name: token.name,
            race: token.race ?? owner.race,
            kind: token.kind,
            tokenId,
            evolved: owner.evolved,
            hp: value,
            maxHp: value,
            strength: value,
            ...slot,
            team: owner.team,
        }
        initSkills(unit, battle.skillsOn ? token.skills ?? [] : [])
        team.push(unit)
        emit(battle, "summon", unit, { name: unit.name })
        fireSkills(battle, "battleStart", unit)
        for (const ally of alive(team)) {
            if (ally !== unit) fireSkills(battle, "allySummoned", ally, { summoned: unit })
        }
    }
}

// ---------------------------------------------------------------------------
// Battle rules used by the battle loop
// ---------------------------------------------------------------------------

// Rivalry: every dragon loses 5% strength per other dragon on its side (at most 30%).
// A hero counts as one dragon; enemy wave units (blueprint) have fixed stats and don't take part.
export function applyRivalry(battle) {
    for (const team of battle.teams) {
        const dragons = alive(team).filter(u => u.race === "dragon" && !isSummoned(u) && !u.blueprint)
        const loss = Math.min(0.3, 0.05 * (dragons.length - 1))
        if (loss <= 0) continue
        for (const dragon of dragons) {
            const before = dragon.strength
            dragon.strength = Math.round(dragon.strength * (1 - loss))
            emit(battle, "buff", dragon, { stat: "strength", amount: dragon.strength - before, reason: "Rivalry" })
        }
    }
}

// Taunt and the backline protection: only the frontline can be attacked while it stands
// (summoned units in it count too). Taunting units in the reachable row come first.
// A unit with a "backline" targeting skill (Shadow Step) goes past the frontline: it attacks the
// backline while it stands, but a taunting unit still comes first.
const strikesBackline = attacker => (attacker.skills ?? []).some(id => SKILLS[id].targeting === "backline")

export function chooseTarget(attacker, enemies) {
    const pool = alive(enemies)
    const front = pool.filter(u => u.row === "front")
    const reachable = front.length ? front : pool
    const taunters = reachable.filter(u => u.status.taunt)
    if (taunters.length) return pickRandom(taunters)[0]

    const back = pool.filter(u => u.row === "back")
    return pickRandom(strikesBackline(attacker) && back.length ? back : reachable)[0]
}

// The damage of an attack: strength (after weaken), the attacker's own damage skills, then daze
export function attackDamage(battle, attacker, target) {
    let damage = strengthOf(attacker)
    let bonus = 0 // extra multiplier
    let extra = 0 // flat extra damage

    for (const id of attacker.skills) {
        const skill = SKILLS[id]
        if (skill.trigger !== "attackModifier") continue
        const v = attacker.evolved && skill.evoValue !== undefined ? skill.evoValue : skill.value
        const before = bonus + extra
        switch (skill.modifier) {
            case "perAilment": bonus += v * ailmentsOn(target).length; break
            case "vsPoisoned": if (target.status.poison > 0) bonus += v; break
            case "vsWeakened": if (target.status.weaken > 0) bonus += v; break
            case "perRowUnit":
                bonus += v * alive(battle.teams[attacker.team]).filter(u => u !== attacker && u.row === attacker.row).length
                break
        }
        if (bonus + extra > before) battle.events.push({ type: "skill", unit: positionOf(attacker), skill: id, name: skill.name })
    }

    damage = (damage + extra) * (1 + bonus)
    if (attacker.status.daze > 0) {
        damage *= DAZE_FACTOR
        attacker.status.daze--
        emit(battle, "status", attacker, { status: "daze", value: attacker.status.daze })
    }
    return Math.round(damage)
}

// Poison and burn: 5% of max health per stack (at least 1), then one stack wears off
function tick(unit, status) {
    const stacks = unit.status[status]
    unit.status[status] = stacks - 1
    return Math.max(1, Math.round(unit.maxHp * POISON_BURN_RATE * stacks))
}

// Start of a unit's turn: poison ticks (it ignores shields), then its onTurn skills
export function startTurn(battle, unit) {
    if (unit.hp <= 0) return
    if (unit.status.poison > 0) {
        loseHp(battle, unit, tick(unit, "poison"), null, "poison")
        if (unit.hp <= 0) return
    }
    fireSkills(battle, "onTurn", unit)
}

// Burn hurts a unit just before it attacks
export function burnBeforeAttack(battle, unit) {
    if (unit.status.burn > 0) dealDamage(battle, unit, tick(unit, "burn"), null, "burn")
}

// Reactions to an attack that hit and didn't kill: thorns, taunt's heal, onHit skills.
// They are not attacks themselves, so they never set off new reactions.
export function reactToHit(battle, target, attacker, damage) {
    if (target.hp <= 0 || damage <= 0) return
    if (target.status.thorns > 0) dealDamage(battle, attacker, target.status.thorns, target, "reflect")
    if (target.status.taunt) heal(battle, target, Math.round(target.maxHp * TAUNT_HEAL))
    fireSkills(battle, "onHit", target, { attacker, damage })
}
