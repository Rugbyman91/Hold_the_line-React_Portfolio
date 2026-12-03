import { describe, it, expect, vi, afterEach } from "vitest"
import {
    battleMechanics,
    selectAttacker,
    selectDefender,
    createEnemyTeam,
    getEnemyFaction,
    createBattleTeam,
} from "./BattleFunctions"
import { getWave } from "../../Data/waveManager"
import { factions } from "../../Data/Characters/characterManager"
import { createEmptyTeam } from "../../game/rules"

afterEach(() => {
    vi.restoreAllMocks()
})

const unit = (hp, strength) => ({ name: "unit", hp, strength })

function teamWith(units) {
    const team = createEmptyTeam()
    Object.entries(units).forEach(([index, u]) => { team[index] = u })
    return team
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

describe("battleMechanics", () => {
    const run = (player, enemy, isCancelled = () => false) => {
        const setPlayerTeam = vi.fn()
        const setEnemyTeam = vi.fn()
        const animateAttack = vi.fn().mockResolvedValue()
        const animateHit = vi.fn().mockResolvedValue()
        const result = battleMechanics(
            player, enemy, setPlayerTeam, setEnemyTeam,
            animateAttack, animateHit, { current: null }, { current: 0 }, isCancelled
        )
        return { result, setPlayerTeam, setEnemyTeam, animateAttack }
    }

    it("player attacks first and wins", async () => {
        const player = teamWith({ 0: unit(100, 50) })
        const enemy = teamWith({ 0: unit(60, 10) })
        const { result, setPlayerTeam, animateAttack } = run(player, enemy)

        expect(await result).toBe("win")
        expect(animateAttack.mock.calls[0].slice(0, 3)).toEqual([0, 0, "team"])
        // enemy hit back once: 100 - 10
        expect(setPlayerTeam.mock.lastCall[0][0].hp).toBe(90)
    })

    it("player loses when its team is wiped out", async () => {
        const player = teamWith({ 0: unit(10, 1) })
        const enemy = teamWith({ 0: unit(100, 50) })

        expect(await run(player, enemy).result).toBe("lose")
    })

    it("stops when the battle is cancelled", async () => {
        const player = teamWith({ 0: unit(100, 1) })
        const enemy = teamWith({ 0: unit(100, 1) })

        expect(await run(player, enemy, () => true).result).toBe("cancelled")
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

describe("createBattleTeam", () => {
    it("copies every unit so the battle does not touch the original team", () => {
        const original = teamWith({ 0: unit(10, 1) })
        const battleTeam = createBattleTeam(original)

        expect(battleTeam[0]).toEqual(original[0])
        expect(battleTeam[0]).not.toBe(original[0])
        expect(battleTeam[1]).toBeNull()
    })
})
