import { describe, it, expect } from "vitest"
import { SKILLS, TOKENS, characterSkills, skillsOf } from "./skills"
import {
    initSkills, chooseTarget, dealDamage, startTurn, fireSkills, applyStatus, strengthOf, attackDamage, canFight,
} from "./skillEngine"
import { createBattle, startBattle, takeTurn, battleOutcome } from "../battle"
import { characterDefinitions } from "../../data/characterData"
import { heroDefinitions } from "../../data/heroes"
import { createEmptyTeam } from "../rules"

// Units without an id have no skills of their own; tests hand them skills explicitly
const unit = (hp, strength, extra = {}) => ({ name: "unit", race: "human", hp, strength, ...extra })

function teamWith(units) {
    const team = createEmptyTeam()
    Object.entries(units).forEach(([index, u]) => { team[index] = u })
    return team
}

// A battle where the given units get exactly the given skills ("team:0": ["cleave"], ...)
function battleWith(team, enemy, skills = {}) {
    const battle = createBattle({ team: teamWith(team), enemy: teamWith(enemy) })
    for (const [key, ids] of Object.entries(skills)) {
        initSkills(unitAt(battle, ...key.split(":").map((v, i) => (i ? Number(v) : v))), ids)
    }
    return battle
}

const unitAt = (battle, side, index) =>
    battle.teams[side === "team" ? 0 : 1].find(u => (u.row === "front" ? 0 : 4) + u.col === index && u.hp > 0)

const summoned = (battle, side) => battle.teams[side === "team" ? 0 : 1].filter(u => u.kind !== "unit" && u.hp > 0)

describe("skill data", () => {
    it("gives every character existing skills", () => {
        for (const { id } of [...characterDefinitions, ...heroDefinitions]) {
            const ids = skillsOf(id)
            expect(ids.length, `character ${id}`).toBeGreaterThan(0)
            ids.forEach(skill => expect(SKILLS[skill], `skill ${skill} of character ${id}`).toBeDefined())
        }
        expect(Object.keys(characterSkills)).toHaveLength(characterDefinitions.length + heroDefinitions.length)
    })

    it("only refers to existing skills and tokens", () => {
        Object.values(TOKENS).forEach(token => (token.skills ?? []).forEach(id => expect(SKILLS[id], id).toBeDefined()))
        Object.values(SKILLS).forEach(skill => (skill.actions ?? [])
            .filter(a => a.effect === "summon")
            .forEach(a => expect(TOKENS[a.token], a.token).toBeDefined()))
    })

    it("describes every skill, and its evolved version when it changes", () => {
        Object.entries(SKILLS).forEach(([id, skill]) => {
            expect(skill.name, id).toBeTruthy()
            expect(skill.description, id).toBeTruthy()
            const evolves = skill.evoValue !== undefined || (skill.actions ?? []).some(a => a.evo)
            if (evolves) expect(skill.evoDescription, id).toBeTruthy()
        })
    })
})

describe("poison and burn", () => {
    it("poison: 5% of max health per stack at the start of the turn, past shields, then one stack less", () => {
        const battle = battleWith({ 0: unit(100, 1) }, { 0: unit(100, 1) })
        const poisoned = unitAt(battle, "team", 0)
        poisoned.status.poison = 3
        poisoned.status.shield = 1

        startTurn(battle, poisoned)
        expect(poisoned.hp).toBe(85)
        expect(poisoned.status.poison).toBe(2)
        startTurn(battle, poisoned)
        expect(poisoned.hp).toBe(75)
        expect(poisoned.status.shield).toBe(1)
    })

    it("poison and burn always do at least 1 damage", () => {
        const battle = battleWith({ 0: unit(8, 1) }, { 0: unit(100, 1) })
        const small = unitAt(battle, "team", 0)
        small.status.poison = 1

        startTurn(battle, small)
        expect(small.hp).toBe(7)
    })

    it("burn hurts the attacker just before it attacks", () => {
        const battle = battleWith({ 0: unit(100, 10) }, { 0: unit(100, 1) })
        unitAt(battle, "team", 0).status.burn = 2

        const events = takeTurn(battle, 0)
        const burnIndex = events.findIndex(e => e.type === "damage" && e.kind === "burn")
        const attackIndex = events.findIndex(e => e.type === "attack")
        expect(unitAt(battle, "team", 0).hp).toBe(90)
        expect(unitAt(battle, "team", 0).status.burn).toBe(1)
        expect(burnIndex).toBeLessThan(attackIndex)
    })

    it("a unit that burns to death doesn't attack", () => {
        const battle = battleWith({ 0: unit(5, 10), 1: unit(100, 1) }, { 0: unit(100, 1) })
        unitAt(battle, "team", 0).status.burn = 20 // 20 × 5% of 5 = 5

        expect(takeTurn(battle, 0).some(e => e.type === "attack")).toBe(false)
    })

    it("statuses stack additively", () => {
        const battle = battleWith({ 0: unit(100, 1) }, { 0: unit(100, 1) })
        const target = unitAt(battle, "enemy", 0)
        applyStatus(battle, target, "poison", 2)
        applyStatus(battle, target, "poison", 3)
        applyStatus(battle, target, "thorns", 2)
        applyStatus(battle, target, "thorns", 3)

        expect(target.status).toMatchObject({ poison: 5, thorns: 5 })
    })
})

describe("weaken and daze", () => {
    it("weaken lowers strength by 10% per stack, down to 0", () => {
        const battle = battleWith({ 0: unit(100, 20) }, { 0: unit(100, 1) })
        const weakened = unitAt(battle, "team", 0)

        applyStatus(battle, weakened, "weaken", 2)
        expect(strengthOf(weakened)).toBe(16)
        applyStatus(battle, weakened, "weaken", 9)
        expect(strengthOf(weakened)).toBe(0)
        expect(canFight(weakened)).toBe(false)
    })

    it("weaken on a summoned unit takes 10% of its health per stack (at least 1)", () => {
        const battle = battleWith({ 0: unit(100, 1) }, { 0: unit(100, 1) }, { "team:0": ["callMilitia"] })
        const team = battle.teams[0]
        const militia = { ...team[0], uid: 99, kind: "minion", hp: 20, maxHp: 20, col: 1 }
        initSkills(militia)
        team.push(militia)

        applyStatus(battle, militia, "weaken", 1)
        expect(militia.hp).toBe(18)
        expect(militia.status.weaken).toBeUndefined()
    })

    it("daze halves the next attack and wears off one stack per attack", () => {
        const battle = battleWith({ 0: unit(100, 10) }, { 0: unit(100, 1) })
        const dazed = unitAt(battle, "team", 0)
        const target = unitAt(battle, "enemy", 0)
        dazed.status.daze = 1

        expect(attackDamage(battle, dazed, target)).toBe(5)
        expect(dazed.status.daze).toBe(0)
        expect(attackDamage(battle, dazed, target)).toBe(10)
    })
})

describe("reactions", () => {
    it("thorns only answer an attack that hits", () => {
        const battle = battleWith({ 0: unit(100, 10) }, { 0: unit(100, 1, { status: {} }) })
        const thorny = unitAt(battle, "enemy", 0)
        applyStatus(battle, thorny, "thorns", 3)

        // skill damage is no attack: no thorns
        dealDamage(battle, thorny, 5, unitAt(battle, "team", 0), "skill")
        expect(unitAt(battle, "team", 0).hp).toBe(100)

        // an attack that hits: thorns
        takeTurn(battle, 0)
        expect(unitAt(battle, "team", 0).hp).toBe(97)

        // an attack blocked by a shield: nothing hit, no thorns
        thorny.status.shield = 1
        battle.lastSlot[0] = -1
        takeTurn(battle, 0)
        expect(unitAt(battle, "team", 0).hp).toBe(97)
    })

    it("reactions never set off new reactions (thorns, Grudge and Stone Spikes against each other)", () => {
        const battle = battleWith(
            { 0: unit(100, 20) },
            { 0: unit(100, 20) },
            { "team:0": ["briarSkin", "grudge"], "enemy:0": ["briarSkin", "stoneSpikes"] },
        )
        startBattle(battle)
        takeTurn(battle, 0)

        // enemy took the attack (20); team took thorns 2 + stone spikes 15% of 20 = 3, nothing more
        expect(unitAt(battle, "enemy", 0).hp).toBe(80)
        expect(unitAt(battle, "team", 0).hp).toBe(95)
    })

    it("taunt draws the attack within the reachable row and heals 5% when hit", () => {
        const battle = battleWith(
            { 0: unit(100, 10) },
            { 0: unit(100, 1), 1: unit(100, 1), 4: unit(100, 1) },
            { "enemy:1": ["chestBeat"], "enemy:4": ["chestBeat"] },
        )
        startBattle(battle)
        for (let i = 0; i < 20; i++) expect(chooseTarget(unitAt(battle, "team", 0), battle.teams[1]).col).toBe(1)

        takeTurn(battle, 0)
        expect(unitAt(battle, "enemy", 1).hp).toBe(95) // -10 +5
    })

    it("a backline taunt only counts once the frontline has fallen", () => {
        const battle = battleWith({ 0: unit(100, 10) }, { 0: unit(100, 1), 5: unit(100, 1) }, { "enemy:5": ["chestBeat"] })
        startBattle(battle)

        expect(chooseTarget(unitAt(battle, "team", 0), battle.teams[1]).row).toBe("front")
        unitAt(battle, "enemy", 0).hp = 0
        expect(chooseTarget(unitAt(battle, "team", 0), battle.teams[1]).col).toBe(1)
    })
})

describe("summons", () => {
    it("summon on the first fallen ally, in its place, only once", () => {
        const battle = battleWith(
            { 0: unit(10, 1), 1: unit(10, 1), 4: unit(100, 1) },
            { 0: unit(100, 1) },
            { "team:4": ["callMilitia"] },
        )
        dealDamage(battle, unitAt(battle, "team", 1), 50, null)
        expect(unitAt(battle, "team", 1)).toMatchObject({ name: "Militia", kind: "minion", hp: 12, strength: 12 })

        dealDamage(battle, unitAt(battle, "team", 0), 50, null)
        expect(summoned(battle, "team")).toHaveLength(1)
    })

    it("an evolved summoner summons an evolved unit with double value", () => {
        const battle = battleWith({ 0: unit(10, 1), 4: unit(100, 1, { evolved: true }) }, { 0: unit(100, 1) }, { "team:4": ["callMilitia"] })
        dealDamage(battle, unitAt(battle, "team", 0), 50, null)

        expect(unitAt(battle, "team", 0)).toMatchObject({ evolved: true, hp: 24, maxHp: 24 })
    })

    it("a summon fizzles when the board is full", () => {
        const full = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, unit(10, 1)]))
        const battle = battleWith(full, { 0: unit(10, 1) }, { "team:7": ["callThePack"] })
        // the fallen ally's place is taken back by Bone Return first: no place left for the pups
        initSkills(unitAt(battle, "team", 0), ["boneReturn"])
        dealDamage(battle, unitAt(battle, "team", 0), 50, null)

        expect(summoned(battle, "team").map(u => u.name)).toEqual(["Skeleton"])
    })

    it("Call the Pack fills the fallen ally's place and every other free place of that row", () => {
        const battle = battleWith({ 0: unit(10, 1), 2: unit(10, 1), 4: unit(100, 1) }, { 0: unit(100, 1) }, { "team:4": ["callThePack"] })
        dealDamage(battle, unitAt(battle, "team", 0), 50, null)

        expect(summoned(battle, "team").map(u => u.col).sort()).toEqual([0, 1, 3])
    })

    it("tokens never attack and don't count as fighters", () => {
        const battle = battleWith({ 0: unit(10, 1), 4: unit(100, 0) }, { 0: unit(100, 5) }, { "team:4": ["stoneGolem"] })
        dealDamage(battle, unitAt(battle, "team", 0), 50, null)
        const golem = unitAt(battle, "team", 0)
        expect(golem).toMatchObject({ name: "Golem", kind: "token" })
        expect(golem.status).toMatchObject({ taunt: 1, thorns: 2 })

        // the only one left with strength is gone: a side with just a token (and a 0-strength unit) loses
        expect(takeTurn(battle, 0).some(e => e.type === "attack")).toBe(false)
        expect(battleOutcome(battle)).toBe("lose")
    })

    it("the death of a summoned unit sets off nothing but its own death effect", () => {
        const battle = battleWith(
            { 0: unit(10, 1), 4: unit(100, 1), 5: unit(100, 1) },
            { 0: unit(100, 1) },
            { "team:4": ["ancestorSpirit"], "team:5": ["raiseDead"], "enemy:0": ["soulHarvest"] },
        )
        dealDamage(battle, unitAt(battle, "team", 0), 50, null) // first fallen ally: an Ancestor takes its place
        const ancestor = unitAt(battle, "team", 0)
        expect(ancestor).toMatchObject({ name: "Ancestor", kind: "token" })

        battle.events = []
        dealDamage(battle, ancestor, 50, unitAt(battle, "enemy", 0))

        // its own Ancestral Blessing: 2 allies +3 strength
        expect(battle.events.filter(e => e.type === "buff").map(e => e.amount)).toEqual([3, 3])
        // no kill for the enemy (Soul Harvest), no count for Raise Dead
        expect(battle.events.some(e => e.type === "skill" && e.skill === "soulHarvest")).toBe(false)
        expect(unitAt(battle, "team", 5).counters.raiseDead).toBe(1)
    })
})

describe("triggers", () => {
    it("two units with the same skill both count", () => {
        const battle = battleWith({ 0: unit(50, 1), 1: unit(50, 10), 2: unit(50, 1) }, { 0: unit(10, 1) }, { "team:0": ["warShout"], "team:2": ["warShout"] })
        startBattle(battle)

        expect(unitAt(battle, "team", 1).strength).toBe(16)
    })


    it("Bramble Dance fires only the first time below 50%", () => {
        const battle = battleWith({ 0: unit(100, 1) }, { 0: unit(100, 1) }, { "team:0": ["brambleDance"] })
        const monk = unitAt(battle, "team", 0)
        dealDamage(battle, monk, 60, null)
        monk.hp = 100
        dealDamage(battle, monk, 60, null)

        expect(summoned(battle, "team")).toHaveLength(1)
    })

    it("Last Brawl dazes the killer", () => {
        const battle = battleWith({ 0: unit(100, 50) }, { 0: unit(10, 1) }, { "enemy:0": ["lastBrawl"] })
        takeTurn(battle, 0)

        expect(unitAt(battle, "team", 0).status.daze).toBe(2)
    })

    it("damage bonuses: Finisher hits a poisoned target 40% harder", () => {
        const battle = battleWith({ 0: unit(100, 10) }, { 0: unit(100, 1) }, { "team:0": ["finisher"] })
        const target = unitAt(battle, "enemy", 0)

        expect(attackDamage(battle, unitAt(battle, "team", 0), target)).toBe(10)
        target.status.poison = 1
        expect(attackDamage(battle, unitAt(battle, "team", 0), target)).toBe(14)
    })

    it("Raise Dead raises a Skeleton for every 2nd fallen ally", () => {
        const battle = battleWith(
            { 0: unit(10, 1), 1: unit(10, 1), 2: unit(10, 1), 4: unit(100, 1) },
            { 0: unit(100, 1) },
            { "team:4": ["raiseDead"] },
        )
        dealDamage(battle, unitAt(battle, "team", 0), 50, null)
        expect(summoned(battle, "team")).toHaveLength(0)
        dealDamage(battle, unitAt(battle, "team", 1), 50, null)
        expect(summoned(battle, "team")).toHaveLength(1)
    })

    it("fires every onTurn skill at the start of its own turn", () => {
        const battle = battleWith({ 0: unit(100, 1), 1: unit(50, 1, { hp: 50 }) }, { 0: unit(100, 1) }, { "team:0": ["healingLight"] })
        unitAt(battle, "team", 1).maxHp = 100
        fireSkills(battle, "onTurn", unitAt(battle, "team", 0))

        expect(unitAt(battle, "team", 1).hp).toBe(65) // 50 + 15% of 100
    })
})

describe("Rivalry", () => {
    const dragon = (strength = 20) => unit(100, strength, { race: "dragon" })

    it("every dragon loses 5% strength per other dragon on its side", () => {
        const battle = battleWith({ 0: dragon(), 1: dragon(), 2: dragon() }, { 0: dragon() })
        startBattle(battle)

        expect(battle.teams[0].map(u => u.strength)).toEqual([18, 18, 18])
        expect(unitAt(battle, "enemy", 0).strength).toBe(20)
    })

    it("at most 30%", () => {
        const all = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, dragon()]))
        const battle = battleWith(all, { 0: unit(10, 1) })
        startBattle(battle)

        expect(unitAt(battle, "team", 0).strength).toBe(14)
    })
})

describe("winning", () => {
    it("both sides out at the same time: the player wins", () => {
        const battle = battleWith({ 0: unit(10, 1) }, { 0: unit(5, 1) })
        battle.teams[0][0].hp = 0
        battle.teams[1][0].hp = 0
        expect(battleOutcome(battle)).toBe("win")
    })

    it("a side whose units are all weakened to 0 strength loses", () => {
        const battle = battleWith({ 0: unit(10, 10) }, { 0: unit(50, 10) })
        battle.teams[1][0].status.weaken = 10
        expect(battleOutcome(battle)).toBe("win")
    })
})

describe("heroes", () => {
    const hero = (hp, strength, extra = {}) => unit(hp, strength, { evolved: true, hero: true, ...extra })

    it("Holy Ward shields the Archon and 2 random allies before battle", () => {
        const battle = battleWith({ 0: hero(100, 20), 1: unit(50, 5), 2: unit(50, 5), 3: unit(50, 5) }, { 0: unit(50, 5) },
            { "team:0": ["archonWard"] })
        startBattle(battle)
        expect(battle.teams[0].filter(u => u.status.shield === 1)).toHaveLength(3)
        expect(unitAt(battle, "team", 0).status.shield).toBe(1)
    })

    it("Inquisition hits the target's neighbours for 50% and Burns all three", () => {
        const battle = battleWith({ 0: hero(100, 20) }, { 0: unit(100, 1), 1: unit(100, 1), 2: unit(100, 1) },
            { "team:0": ["inquisition"] })
        battle.teams[1][1].status.taunt = 1
        takeTurn(battle, 0)
        const [left, middle, right] = [0, 1, 2].map(i => unitAt(battle, "enemy", i))
        expect([left.hp, right.hp]).toEqual([90, 90])
        expect(middle.hp).toBe(100 - 20 + 5) // taunt heals 5%
        expect([left, middle, right].map(u => u.status.burn)).toEqual([1, 1, 1])
    })

    it("Blood Tide: a fallen ally gives the Blood King and the 2 strongest others +3 (hard +5)", () => {
        for (const [hard, gain] of [[false, 3], [true, 5]]) {
            const battle = battleWith(
                { 0: hero(100, 10, { hard }), 1: unit(50, 5), 2: unit(50, 8), 3: unit(50, 3), 4: unit(10, 1) },
                { 0: unit(50, 5) }, { "team:0": ["bloodTide"] })
            dealDamage(battle, unitAt(battle, "team", 4), 99, null)
            expect([0, 1, 2, 3].map(i => unitAt(battle, "team", i).strength)).toEqual([10 + gain, 5 + gain, 8 + gain, 3])
        }
    })

    it("Apex Pack: +1 per other unit in its row for the others, +3 per other unit for itself", () => {
        const battle = battleWith({ 0: hero(100, 10), 1: unit(50, 5), 2: unit(50, 5), 4: unit(50, 5) }, { 0: unit(50, 5) },
            { "team:0": ["apexPack"] })
        startBattle(battle)
        expect([0, 1, 2, 4].map(i => unitAt(battle, "team", i).strength)).toEqual([16, 7, 7, 5])
    })

    it("start phases: a phase 1 summon is there before a phase 2 skill counts the row", () => {
        const battle = battleWith({ 0: hero(100, 10) }, { 0: unit(50, 5) }, { "team:0": ["apexPack", "bloomSeed"] })
        startBattle(battle)
        const [thornling] = summoned(battle, "team")
        expect(unitAt(battle, "team", 0).strength).toBe(13)
        expect(thornling).toMatchObject({ row: "front", hp: 13 }) // evolved Thornling 12 + 1
    })

    it("Endless Legion raises the first 2 fallen allies as evolved Skeletons, Hollow Curse weakens 2 enemies", () => {
        const battle = battleWith({ 0: hero(100, 10), 1: unit(10, 1), 2: unit(10, 1), 3: unit(10, 1) },
            { 0: unit(50, 10), 1: unit(50, 10) }, { "team:0": ["hollowCurse", "endlessLegion"] })
        startBattle(battle)
        expect(battle.teams[1].map(u => u.status.weaken)).toEqual([2, 2])

        for (const i of [1, 2, 3]) dealDamage(battle, unitAt(battle, "team", i), 99, null)
        const skeletons = summoned(battle, "team")
        expect(skeletons.map(s => [s.col, s.hp, s.tokenId])).toEqual([[1, 12, "skeleton"], [2, 12, "skeleton"]])
        expect(unitAt(battle, "team", 3)).toBeUndefined()
    })

    it("Endless Legion raises 3 on hard", () => {
        const battle = battleWith({ 0: hero(100, 10, { hard: true }), 1: unit(10, 1), 2: unit(10, 1), 3: unit(10, 1) },
            { 0: unit(50, 10) }, { "team:0": ["endlessLegion"] })
        for (const i of [1, 2, 3]) dealDamage(battle, unitAt(battle, "team", i), 99, null)
        expect(summoned(battle, "team")).toHaveLength(3)
    })

    it("Prismatic Breath takes turns: Burn, Poison, Weaken", () => {
        const battle = battleWith({ 0: hero(100, 1) }, { 0: unit(1000, 1) }, { "team:0": ["prismaticBreath"] })
        const enemy = unitAt(battle, "enemy", 0)
        const seen = []
        for (let i = 0; i < 4; i++) {
            const before = { ...enemy.status }
            takeTurn(battle, 0)
            seen.push(Object.keys(enemy.status).find(s => (enemy.status[s] ?? 0) > (before[s] ?? 0)))
        }
        expect(seen).toEqual(["burn", "poison", "weaken", "burn"])
        expect(enemy.status.weaken).toBe(2)
    })

    it("Eternal Bloom: Thornlings at the start and per 25% lost, with Thorn Aura on top of their own thorns", () => {
        const battle = battleWith({ 0: hero(100, 10) }, { 0: unit(50, 5) },
            { "team:0": ["bloomSeed", "bloomRegrowth", "thornAura"] })
        startBattle(battle)
        expect(summoned(battle, "team").map(t => [t.hp, t.status.thorns])).toEqual([[12, 4]])

        dealDamage(battle, unitAt(battle, "team", 0), 25, null)
        expect(summoned(battle, "team").map(t => [t.hp, t.status.thorns])).toEqual([[12, 4], [12, 4]])
    })

    it("Grove Mending heals the weakest ally for 10% of its health", () => {
        const battle = battleWith({ 0: hero(100, 1), 1: unit(100, 1) }, { 0: unit(1000, 1) }, { "team:0": ["groveMending"] })
        unitAt(battle, "team", 1).hp = 50
        takeTurn(battle, 0)
        expect(unitAt(battle, "team", 1).hp).toBe(60)
    })

    it("Unbreakable taunts and shields + thorns itself and its neighbours; Stone Skin shields per 25% lost", () => {
        const battle = battleWith({ 0: unit(50, 5), 1: hero(100, 10), 2: unit(50, 5), 3: unit(50, 5) }, { 0: unit(50, 5) },
            { "team:1": ["unbreakable", "stoneSkin"] })
        startBattle(battle)
        const [a, stone, b, c] = [0, 1, 2, 3].map(i => unitAt(battle, "team", i))
        expect(stone.status).toMatchObject({ taunt: 1, shield: 1, thorns: 2 })
        expect([a, b].map(u => [u.status.shield, u.status.thorns])).toEqual([[1, 2], [1, 2]])
        expect(c.status.shield).toBeUndefined()

        stone.status.shield = 0
        dealDamage(battle, stone, 25, null)
        expect(stone.status.shield).toBe(1)
    })

    it("Rivalry: a hero counts as a dragon, wave units (blueprint) don't take part", () => {
        const dragon = extra => unit(50, 20, { race: "dragon", ...extra })
        const battle = battleWith({ 0: dragon({ hero: true }), 1: dragon() }, { 0: dragon({ blueprint: true }), 1: dragon({ blueprint: true }) })
        startBattle(battle)
        expect(battle.teams[0].map(u => u.strength)).toEqual([19, 19])
        expect(battle.teams[1].map(u => u.strength)).toEqual([20, 20])
    })
})

describe("elf and dragon skills", () => {
    it("Shadow Step strikes the backline, the frontline once it has fallen, a taunt first", () => {
        const battle = battleWith({ 0: unit(100, 10) }, { 0: unit(100, 1), 4: unit(100, 1), 5: unit(100, 1) }, { "team:0": ["shadowStep"] })
        const rogue = unitAt(battle, "team", 0)
        for (let i = 0; i < 20; i++) expect(chooseTarget(rogue, battle.teams[1]).row).toBe("back")

        unitAt(battle, "enemy", 0).status.taunt = 1
        expect(chooseTarget(rogue, battle.teams[1]).row).toBe("front")

        unitAt(battle, "enemy", 0).status.taunt = 0
        unitAt(battle, "enemy", 4).hp = 0
        unitAt(battle, "enemy", 5).hp = 0
        expect(chooseTarget(rogue, battle.teams[1]).row).toBe("front")
    })

    it("only an evolved Shadow Step strikes before battle (30% strength)", () => {
        for (const [evolved, hp] of [[false, 100], [true, 94]]) {
            const battle = battleWith({ 0: unit(100, 20, { evolved }) }, { 0: unit(100, 1), 4: unit(100, 1) }, { "team:0": ["shadowStep"] })
            startBattle(battle)
            expect(unitAt(battle, "enemy", 4).hp).toBe(hp)
            expect(unitAt(battle, "enemy", 0).hp).toBe(100)
        }
    })

    it("Ancient Aura gives every other ally +10% strength (evolved +15%), not itself", () => {
        const battle = battleWith({ 0: unit(100, 10), 1: unit(100, 20), 2: unit(100, 30, { evolved: true }) }, { 0: unit(100, 1) },
            { "team:0": ["ancientAura"], "team:2": ["ancientAura"] })
        startBattle(battle)
        // 0: +15% from 2 -> 12 (rounded 11.5); 1: +10% +15% -> 25; 2: +10% -> 33
        expect([0, 1, 2].map(i => unitAt(battle, "team", i).strength)).toEqual([12, 25, 33])
    })

    it("Ancient Auras add up to at most +30%", () => {
        const battle = battleWith(
            { 0: unit(100, 100), 1: unit(100, 1), 2: unit(100, 1), 3: unit(100, 1), 4: unit(100, 1) }, { 0: unit(100, 1) },
            { "team:1": ["ancientAura"], "team:2": ["ancientAura"], "team:3": ["ancientAura"], "team:4": ["ancientAura"] })
        startBattle(battle)
        expect(unitAt(battle, "team", 0).strength).toBe(130)
    })

    it("Shadow Breath Weakens the target 2 (evolved 3) and its neighbours 1", () => {
        for (const [evolved, middle] of [[false, 2], [true, 3]]) {
            const battle = battleWith({ 0: unit(100, 5, { evolved }) }, { 0: unit(100, 1), 1: unit(100, 1), 2: unit(100, 1) },
                { "team:0": ["shadowBreath"] })
            battle.teams[1][1].status.taunt = 1
            takeTurn(battle, 0)
            expect([0, 1, 2].map(i => unitAt(battle, "enemy", i).status.weaken)).toEqual([1, middle, 1])
        }
    })

    it("Radiance: while the guardian stands, a hurt ally heals 5% of its max health after attacking", () => {
        const battle = battleWith({ 0: unit(100, 5), 4: unit(100, 1) }, { 0: unit(500, 1) }, { "team:4": ["radiance"] })
        const fighter = unitAt(battle, "team", 0)

        takeTurn(battle, 0) // unhurt: no heal
        expect(fighter.hp).toBe(100)

        fighter.hp = 50
        takeTurn(battle, 0) // the unhurt guardian attacks: nobody heals
        expect(fighter.hp).toBe(50)
        takeTurn(battle, 0) // the hurt fighter attacks
        expect(fighter.hp).toBe(55)

        unitAt(battle, "team", 4).hp = 0
        fighter.hp = 50
        takeTurn(battle, 0)
        expect(fighter.hp).toBe(50)
    })

    it("Radiances add up to at most 20% per attack", () => {
        const battle = battleWith({ 0: unit(100, 5), 4: unit(100, 1, { evolved: true }), 5: unit(100, 1, { evolved: true }), 6: unit(100, 1) },
            { 0: unit(500, 1) }, { "team:4": ["radiance"], "team:5": ["radiance"], "team:6": ["radiance"] })
        const fighter = unitAt(battle, "team", 0)
        fighter.hp = 50
        takeTurn(battle, 0)
        expect(fighter.hp).toBe(70) // 10% + 10% (+ 5% capped away)
    })

    it("Fey Ring grows a Thornling in the place of each fallen ally, at most 3 times", () => {
        const battle = battleWith(
            { 0: unit(10, 1), 1: unit(10, 1), 2: unit(10, 1), 3: unit(10, 1), 4: unit(100, 1) }, { 0: unit(100, 1) },
            { "team:4": ["feyRing"] })
        for (const i of [0, 1, 2, 3]) dealDamage(battle, unitAt(battle, "team", i), 50, null)
        const thornlings = summoned(battle, "team")
        expect(thornlings).toHaveLength(3)
        expect(thornlings.map(u => u.col).sort()).toEqual([0, 1, 2])
    })

    it("the Feycaller has 8 extra health, before the evolution factor", async () => {
        const { buildRoster } = await import("../../data/characters")
        const data = await import("../../data/characterData")
        const without = buildRoster({
            ...data, characterDefinitions: data.characterDefinitions.map(c => (c.id === 48 ? { ...c, hpBonus: 0 } : c)),
        })
        const roster = buildRoster()
        const hp = list => list.find(c => c.id === 48).hp
        const { evoFactor } = data.classStats.summoner
        expect(hp(roster.baseCharacters)).toBe(hp(without.baseCharacters) + 8)
        expect(hp(roster.evolutionCharacters)).toBe(Math.round(hp(roster.baseCharacters) * evoFactor))
    })
})
