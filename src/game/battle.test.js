import { describe, it, expect, vi, afterEach } from "vitest"
import {
    runBattle,
    applyAttack,
    hasLivingUnits,
    selectAttacker,
    selectDefender,
    createEnemyTeam,
    getEnemyFaction,
} from "./battle"
import { getWave } from "../data/waves"
import { factions } from "../data/characters"
import { createEmptyTeam } from "./rules"

afterEach(() => {
    vi.restoreAllMocks()
})

const unit = (hp, strength) => ({ name: "unit", hp, strength })

function teamWith(units) {
    const team = createEmptyTeam()
    Object.entries(units).forEach(([index, u]) => { team[index] = u })
    return team
}

function deepFreeze(value) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
        Object.freeze(value)
        Object.values(value).forEach(deepFreeze)
    }
    return value
}

describe("selectAttacker", () => {
    const team = teamWith({ 1: unit(1, 1), 6: unit(1, 1) })

    it("returns the first living unit from the start index", () => {
        expect(selectAttacker(team, 0)).toBe(1)
        expect(selectAttacker(team, 2)).toBe(6)
    })

    it("wraps around to the beginning", () => {
        expect(selectAttacker(team, 7)).toBe(1)
    })

    it("returns null for an empty team", () => {
        expect(selectAttacker(createEmptyTeam(), 0)).toBeNull()
    })
})

describe("selectDefender", () => {
    it("targets the frontrow while it is alive", () => {
        const team = teamWith({ 1: unit(1, 1), 3: unit(1, 1), 5: unit(1, 1) })
        vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0.99)

        expect(selectDefender(team)).toBe(1)
        expect(selectDefender(team)).toBe(3)
    })

    it("targets the backrow once the frontrow is gone", () => {
        const team = teamWith({ 5: unit(1, 1), 7: unit(1, 1) })
        vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0.99)

        expect(selectDefender(team)).toBe(5)
        expect(selectDefender(team)).toBe(7)
    })

    it("returns null for an empty team", () => {
        expect(selectDefender(createEmptyTeam())).toBeNull()
    })
})

describe("applyAttack", () => {
    it("lowers the defender's hp in a new team", () => {
        const team = deepFreeze(teamWith({ 2: unit(30, 1) }))
        const next = applyAttack(team, 2, 10)

        expect(next[2].hp).toBe(20)
        expect(team[2].hp).toBe(30)
    })

    it("removes the defender at 0 hp", () => {
        const team = deepFreeze(teamWith({ 2: unit(10, 1) }))
        expect(applyAttack(team, 2, 10)[2]).toBeNull()
    })
})

describe("hasLivingUnits", () => {
    it("is false for an empty team only", () => {
        expect(hasLivingUnits(createEmptyTeam())).toBe(false)
        expect(hasLivingUnits(teamWith({ 7: unit(1, 1) }))).toBe(true)
    })
})

describe("runBattle", () => {
    const run = (team, enemy, isCancelled = () => false) => {
        const animate = vi.fn().mockResolvedValue()
        const onUpdate = vi.fn()
        const result = runBattle({
            teams: deepFreeze({ team, enemy }),
            animate,
            onUpdate,
            pause: () => Promise.resolve(),
            isCancelled,
        })
        return { result, animate, onUpdate }
    }

    it("player attacks first and wins", async () => {
        const { result, animate, onUpdate } = run(
            teamWith({ 0: unit(100, 50) }),
            teamWith({ 0: unit(60, 10) }),
        )

        expect(await result).toBe("win")
        expect(animate.mock.calls[0][0]).toEqual({ side: "team", attacker: 0, defender: 0, damage: 50 })
        expect(animate.mock.calls[1][0]).toEqual({ side: "enemy", attacker: 0, defender: 0, damage: 10 })
        // enemy hit back once: 100 - 10
        expect(onUpdate.mock.lastCall[0].team[0].hp).toBe(90)
        expect(onUpdate.mock.lastCall[0].enemy[0]).toBeNull()
    })

    it("player loses when its team is wiped out", async () => {
        const { result } = run(teamWith({ 0: unit(10, 1) }), teamWith({ 0: unit(100, 50) }))
        expect(await result).toBe("lose")
    })

    it("attacks left to right, frontrow before backrow, then starts over", async () => {
        const { result, animate } = run(
            teamWith({ 1: unit(100, 1), 4: unit(100, 1) }),
            teamWith({ 0: unit(5, 1) }),
        )
        await result

        const playerAttackers = animate.mock.calls
            .map(([attack]) => attack)
            .filter(attack => attack.side === "team")
            .map(attack => attack.attacker)
        expect(playerAttackers).toEqual([1, 4, 1, 4, 1])
    })

    it("stops when the battle is cancelled", async () => {
        const { result, onUpdate } = run(
            teamWith({ 0: unit(100, 1) }),
            teamWith({ 0: unit(100, 1) }),
            () => true,
        )

        expect(await result).toBe("cancelled")
        expect(onUpdate).not.toHaveBeenCalled()
    })
})

describe("createEnemyTeam", () => {
    it("places the wave's enemies on their positions", () => {
        const team = createEnemyTeam(getWave(1, "human"))

        expect(team[0]).toMatchObject({ id: 1, class: "knight", evolved: false })
        expect(team.slice(1)).toEqual(Array(7).fill(null))
    })

    it("uses evolved characters where the wave asks for it", () => {
        const team = createEnemyTeam(getWave(5, "orc"))

        expect(team[0]).toMatchObject({ race: "orc", evolved: true })
        expect(team[4]).toMatchObject({ race: "orc", evolved: false })
    })
})

describe("getEnemyFaction", () => {
    it("never picks one of the player's factions", () => {
        const playerFactions = ["human", "elf", "dwarf"]
        for (let i = 0; i < 50; i++) {
            const enemy = getEnemyFaction(playerFactions)
            expect(factions).toContain(enemy)
            expect(playerFactions).not.toContain(enemy)
        }
    })

    it("picks the only remaining faction", () => {
        expect(getEnemyFaction(factions.filter(f => f !== "dragon"))).toBe("dragon")
    })
})
