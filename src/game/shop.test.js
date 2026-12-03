import { describe, it, expect, vi, afterEach } from "vitest"
import { rollShopOptions, checkUpgrade } from "./shop"
import { getCharacterById } from "../Data/Characters/characterManager"
import { createEmptyTeam, createEmptyBench } from "./rules"
import { SHOP_SIZE } from "./constants"

afterEach(() => {
    vi.restoreAllMocks()
})

const pool = [
    { id: 1, race: "human", class: "knight", tier: 1 },
    { id: 2, race: "human", class: "archer", tier: 1 },
    { id: 3, race: "human", class: "mage", tier: 2 },
    { id: 9, race: "orc", class: "knight", tier: 1 },
]

describe("rollShopOptions", () => {
    it("only offers characters from the selected factions up to the current tier", () => {
        for (let i = 0; i < 50; i++) {
            const options = rollShopOptions(["human"], 1, pool)
            options.forEach(option => {
                expect(option.race).toBe("human")
                expect(option.tier).toBeLessThanOrEqual(1)
            })
        }
    })

    it(`always offers ${SHOP_SIZE} options`, () => {
        expect(rollShopOptions(["human", "orc"], 2, pool)).toHaveLength(SHOP_SIZE)
    })

    it("returns an empty shop when no character matches", () => {
        expect(rollShopOptions(["elf"], 4, pool)).toEqual([])
    })

    it("picks characters based on Math.random", () => {
        vi.spyOn(Math, "random").mockReturnValue(0.99)
        // human, tier 2 -> [knight, archer, mage] -> index 2 = mage
        expect(rollShopOptions(["human"], 2, pool).map(c => c.id)).toEqual([3, 3, 3])
    })

    it("guarantees a knight while tier < 2", () => {
        vi.spyOn(Math, "random")
            .mockReturnValueOnce(0.99) // archer
            .mockReturnValueOnce(0.99) // archer
            .mockReturnValueOnce(0.99) // archer
            .mockReturnValueOnce(0.5)  // knight goes into slot 1
        expect(rollShopOptions(["human"], 1, pool).map(c => c.class))
            .toEqual(["archer", "knight", "archer"])
    })

    it("does not force a knight from tier 2 on", () => {
        vi.spyOn(Math, "random").mockReturnValue(0.99)
        expect(rollShopOptions(["human"], 2, pool).some(c => c.class === "knight")).toBe(false)
    })
})

describe("checkUpgrade", () => {
    const knight = () => getCharacterById(1)
    const archer = () => getCharacterById(2)

    it("merges 3 copies on the team into the first team slot", () => {
        const team = createEmptyTeam()
        const bench = createEmptyBench()
        team[0] = knight(); team[2] = knight(); team[5] = knight()

        checkUpgrade(1, team, bench)

        expect(team[0]).toMatchObject({ id: 1, evolved: true })
        expect(team[2]).toBeNull()
        expect(team[5]).toBeNull()
    })

    it("prefers the team slot when copies are spread over team and bench", () => {
        const team = createEmptyTeam()
        const bench = createEmptyBench()
        team[3] = knight(); bench[0] = knight(); bench[1] = knight()

        checkUpgrade(1, team, bench)

        expect(team[3]).toMatchObject({ id: 1, evolved: true })
        expect(bench[0]).toBeNull()
        expect(bench[1]).toBeNull()
    })

    it("upgrades on the bench when there are no team copies", () => {
        const team = createEmptyTeam()
        const bench = createEmptyBench()
        bench[1] = knight(); bench[2] = knight(); bench[4] = knight()

        checkUpgrade(1, team, bench)

        expect(bench[1]).toMatchObject({ id: 1, evolved: true })
        expect(bench[2]).toBeNull()
        expect(bench[4]).toBeNull()
        expect(team).toEqual(createEmptyTeam())
    })

    it("does nothing with only 2 copies", () => {
        const team = createEmptyTeam()
        const bench = createEmptyBench()
        team[0] = knight(); bench[0] = knight()

        checkUpgrade(1, team, bench)

        expect(team[0]).toMatchObject({ id: 1, evolved: false })
        expect(bench[0]).toMatchObject({ id: 1, evolved: false })
    })

    it("does not count already evolved copies", () => {
        const team = createEmptyTeam()
        const bench = createEmptyBench()
        team[0] = { ...knight(), evolved: true }; team[1] = knight(); team[2] = knight()

        checkUpgrade(1, team, bench)

        expect(team[1]).toMatchObject({ evolved: false })
        expect(team[2]).toMatchObject({ evolved: false })
    })

    it("leaves other characters alone", () => {
        const team = createEmptyTeam()
        const bench = createEmptyBench()
        team[0] = knight(); team[1] = archer(); team[2] = knight(); bench[0] = knight()

        checkUpgrade(1, team, bench)

        expect(team[1]).toMatchObject({ id: 2, evolved: false })
    })
})
