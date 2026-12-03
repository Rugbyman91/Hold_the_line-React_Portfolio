import { describe, it, expect } from "vitest"
import { SKILLS, TOKENS, characterSkills, skillsOf } from "./skills"
import { initSkills, resolveSkill, chooseTarget, dealDamage, startTurn, canAttack, fireSkills } from "./skillEngine"
import { createBattle, startBattle, takeTurn } from "../battle"
import { characterDefinitions } from "../../data/characterData"
import { createEmptyTeam } from "../rules"

const unit = (hp, strength, extra = {}) => ({ name: "unit", race: "human", hp, strength, ...extra })

function teamWith(units) {
    const team = createEmptyTeam()
    Object.entries(units).forEach(([index, u]) => { team[index] = u })
    return team
}

// A battle where the given units get exactly the given skills
function battleWith(team, enemy, skills = {}) {
    const battle = createBattle({ team: teamWith(team), enemy: teamWith(enemy) })
    for (const [key, ids] of Object.entries(skills)) {
        const [side, index] = key.split(":")
        const units = battle.teams[side === "team" ? 0 : 1]
        const target = units.find(u => (u.row === "front" ? 0 : 4) + u.col === Number(index))
        initSkills(target, ids)
    }
    return battle
}

const unitAt = (battle, side, index) =>
    battle.teams[side === "team" ? 0 : 1].find(u => (u.row === "front" ? 0 : 4) + u.col === index && u.hp > 0)

describe("skill data", () => {
    it("gives every character existing skills", () => {
        for (const { id } of characterDefinitions) {
            const ids = skillsOf(id)
            expect(ids.length, `character ${id}`).toBeGreaterThan(0)
            ids.forEach(skill => expect(SKILLS[skill], `skill ${skill} of character ${id}`).toBeDefined())
        }
    })

    it("only refers to existing skills and tokens", () => {
        Object.values(TOKENS).forEach(token => (token.skills ?? []).forEach(id => expect(SKILLS[id]).toBeDefined()))
        Object.values(SKILLS).forEach(skill => skill.actions
            .filter(a => a.effect === "summon")
            .forEach(a => expect(TOKENS[a.token]).toBeDefined()))
        expect(Object.keys(characterSkills)).toHaveLength(characterDefinitions.length)
    })

    it("describes every skill, and its evolved version when it has one", () => {
        Object.entries(SKILLS).forEach(([id, skill]) => {
            expect(skill.name, id).toBeTruthy()
            expect(skill.description, id).toBeTruthy()
            if (skill.evo) expect(skill.evoDescription, id).toBeTruthy()
        })
    })
})

describe("evolved skills", () => {
    it("override the values of every action", () => {
        expect(resolveSkill("stabThrough", { evolved: false }).actions[0].value).toBe(0.5)
        expect(resolveSkill("stabThrough", { evolved: true }).actions[0].value).toBe(0.8)
        expect(resolveSkill("crystalWard", { evolved: true }).every).toBe(2)
    })
})

describe("targeting", () => {
    it("must kill the frontline before the backline", () => {
        const battle = battleWith({ 0: unit(10, 1) }, { 1: unit(10, 1), 5: unit(10, 1) })
        for (let i = 0; i < 20; i++) {
            expect(chooseTarget(battle.teams[0][0], battle.teams[1]).row).toBe("front")
        }
    })

    it("taunt draws every attack", () => {
        const battle = battleWith({ 0: unit(10, 1) }, { 0: unit(10, 1), 1: unit(10, 1) }, { "enemy:1": ["taunt"] })
        startBattle(battle)
        for (let i = 0; i < 20; i++) {
            expect(chooseTarget(battle.teams[0][0], battle.teams[1]).col).toBe(1)
        }
    })

    it("flying reaches the backline past the frontline", () => {
        const battle = battleWith({ 0: unit(10, 1) }, { 0: unit(10, 1), 4: unit(10, 1) }, { "team:0": ["flying"] })
        startBattle(battle)
        expect(chooseTarget(battle.teams[0][0], battle.teams[1]).row).toBe("back")
    })
})

describe("statuses", () => {
    it("a shield blocks one hit", () => {
        const battle = battleWith({ 0: unit(10, 1) }, { 0: unit(20, 1) }, { "enemy:0": ["defender"] })
        startBattle(battle)
        const defender = unitAt(battle, "enemy", 0)

        expect(dealDamage(battle, defender, 5, null)).toBe(0)
        expect(defender.hp).toBe(20)
        expect(dealDamage(battle, defender, 5, null)).toBe(5)
        expect(defender.hp).toBe(15)
    })

    it("poison ticks at the start of a turn, ignores shields and wears off", () => {
        const battle = battleWith({ 0: unit(20, 1) }, { 0: unit(20, 1) })
        const poisoned = unitAt(battle, "team", 0)
        poisoned.status.poison = 2
        poisoned.status.shield = 1

        startTurn(battle, poisoned)
        expect(poisoned.hp).toBe(18)
        startTurn(battle, poisoned)
        expect(poisoned.hp).toBe(17)
        startTurn(battle, poisoned)
        expect(poisoned.hp).toBe(17)
        expect(poisoned.status.shield).toBe(1)
    })

    it("a stunned unit skips its attack once", () => {
        const battle = battleWith({ 0: unit(20, 1) }, { 0: unit(20, 1) })
        const stunned = unitAt(battle, "team", 0)
        stunned.status.stun = 1

        expect(canAttack(battle, stunned)).toBe(false)
        expect(canAttack(battle, stunned)).toBe(true)
    })

    it("reassemble brings a unit back once", () => {
        const battle = battleWith({ 0: unit(10, 1) }, { 0: unit(30, 1) }, { "enemy:0": ["reassemble"] })
        startBattle(battle)
        const skeleton = unitAt(battle, "enemy", 0)

        dealDamage(battle, skeleton, 50, null)
        expect(skeleton.hp).toBe(10) // a third of 30
        dealDamage(battle, skeleton, 50, null)
        expect(skeleton.hp).toBe(0)
    })
})

describe("effects", () => {
    it("stab through also hits the unit behind the target", () => {
        const battle = battleWith({ 0: unit(10, 10) }, { 0: unit(50, 1), 4: unit(50, 1) }, { "team:0": ["stabThrough"] })
        takeTurn(battle, 0)

        expect(unitAt(battle, "enemy", 0).hp).toBe(40)
        expect(unitAt(battle, "enemy", 4).hp).toBe(45)
    })

    it("thorns reflects damage, and thorns against thorns does not loop", () => {
        const battle = battleWith({ 0: unit(100, 10) }, { 0: unit(100, 10) }, { "team:0": ["thorns"], "enemy:0": ["thorns"] })
        takeTurn(battle, 0)

        expect(unitAt(battle, "enemy", 0).hp).toBe(90)
        expect(unitAt(battle, "team", 0).hp).toBe(97) // 30% of 10 reflected, not reflected back
    })

    it("push swaps the target with the unit behind it", () => {
        const battle = battleWith({ 0: unit(10, 1) }, { 0: unit(50, 1, { name: "front" }), 4: unit(50, 1, { name: "back" }) }, { "team:0": ["push"] })
        takeTurn(battle, 0)

        expect(unitAt(battle, "enemy", 0).name).toBe("back")
        expect(unitAt(battle, "enemy", 4).name).toBe("front")
    })

    it("summons a token in a free slot of its preferred row", () => {
        const battle = battleWith({ 0: unit(10, 1), 1: unit(10, 1) }, { 0: unit(10, 1) }, { "team:0": ["summonMilitia"] })
        const events = startBattle(battle)

        const militia = unitAt(battle, "team", 2)
        expect(militia).toMatchObject({ name: "Militia", isToken: true, race: "human" })
        expect(events.some(e => e.type === "summon" && e.unit.index === 2)).toBe(true)
    })

    it("a summon fizzles when the board is full", () => {
        const full = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, unit(10, 1)]))
        const battle = battleWith(full, { 0: unit(10, 1) }, { "team:0": ["summonMilitia"] })
        startBattle(battle)

        expect(battle.teams[0]).toHaveLength(8)
    })

    it("berserk gives one extra attack per stack in the same turn", () => {
        const battle = battleWith({ 0: unit(100, 5) }, { 0: unit(100, 1) })
        unitAt(battle, "team", 0).status.berserk = 2

        const events = takeTurn(battle, 0)
        expect(events.filter(e => e.type === "attack")).toHaveLength(3)
        expect(unitAt(battle, "enemy", 0).hp).toBe(85)
    })

    it("berserk stops attacking once the enemy is wiped out", () => {
        const battle = battleWith({ 0: unit(100, 50) }, { 0: unit(40, 1) })
        unitAt(battle, "team", 0).status.berserk = 2

        expect(takeTurn(battle, 0).filter(e => e.type === "attack")).toHaveLength(1)
    })

    it("the Berserk skill gives 1 stack, 2 when evolved", () => {
        const normal = battleWith({ 0: unit(100, 5) }, { 0: unit(100, 1) }, { "team:0": ["berserk"] })
        startBattle(normal)
        expect(unitAt(normal, "team", 0).status.berserk).toBe(1)

        const evolved = battleWith({ 0: unit(100, 5, { evolved: true }) }, { 0: unit(100, 1) }, { "team:0": ["berserk"] })
        startBattle(evolved)
        expect(unitAt(evolved, "team", 0).status.berserk).toBe(2)
    })

    it("'every' skills only fire every n-th time", () => {
        const battle = battleWith({ 0: unit(10, 1), 1: unit(10, 1) }, { 0: unit(10, 1) }, { "team:0": ["crystalWard"] })
        const warden = unitAt(battle, "team", 0)

        fireSkills(battle, "onTurn", warden)
        fireSkills(battle, "onTurn", warden)
        expect(unitAt(battle, "team", 1).status.shield).toBeUndefined()
        fireSkills(battle, "onTurn", warden)
        expect(unitAt(battle, "team", 1).status.shield).toBe(1)
    })
})
