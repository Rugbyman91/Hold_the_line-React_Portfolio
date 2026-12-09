import { describe, it, expect, vi, afterEach } from "vitest"
import { rollShopOptions, checkUpgrade, wouldEvolve, rollEvolutionReward } from "./shop"
import { getCharacterById, baseCharacters } from "../data/characters"
import { heroDefinitions } from "../data/heroes"
import { createEmptyTeam, createEmptyBench } from "./rules"
import { shopSize } from "./constants"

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

    it("offers characters the player has copies of more often", () => {
        const owned = pool.filter(c => c.race === "human" && c.tier === 1).map(c => c.id).slice(0, 1)
        let hits = 0
        const rolls = 3000
        for (let i = 0; i < rolls; i++) hits += rollShopOptions(["human", "orc"], 2, pool, owned).filter(c => c.id === owned[0]).length
        const share = hits / (rolls * 4)
        const plain = 1 / pool.filter(c => ["human", "orc"].includes(c.race) && c.tier <= 2).length
        expect(share).toBeGreaterThan(plain * 1.5)
    })

    it("offers 3 options with 1 faction, 4 from 2 factions, 5 from 4 factions", () => {
        expect(rollShopOptions(["human"], 2, pool)).toHaveLength(3)
        expect(rollShopOptions(["human", "orc"], 2, pool)).toHaveLength(4)
        expect(rollShopOptions(["human", "orc", "elf"], 2, pool)).toHaveLength(4)
        expect(rollShopOptions(["human", "orc", "elf", "dwarf"], 2, pool)).toHaveLength(5)
        expect(shopSize(5)).toBe(5)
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

    it("returns the evolved character, or null without a merge", () => {
        const team = createEmptyTeam()
        const bench = createEmptyBench()
        team[0] = knight(); team[1] = knight()
        expect(checkUpgrade(1, team, bench)).toBeNull()
        bench[0] = knight()
        expect(checkUpgrade(1, team, bench)).toMatchObject({ id: 1, evolved: true })
    })

    it("leaves other characters alone", () => {
        const team = createEmptyTeam()
        const bench = createEmptyBench()
        team[0] = knight(); team[1] = archer(); team[2] = knight(); bench[0] = knight()

        checkUpgrade(1, team, bench)

        expect(team[1]).toMatchObject({ id: 2, evolved: false })
    })
})

describe("wouldEvolve", () => {
    it("is true with exactly 2 loose copies over team and bench", () => {
        const team = createEmptyTeam()
        const bench = createEmptyBench()
        team[0] = getCharacterById(1)
        expect(wouldEvolve(1, team, bench)).toBe(false)
        bench[3] = getCharacterById(1)
        expect(wouldEvolve(1, team, bench)).toBe(true)
        team[0] = { ...getCharacterById(1), evolved: true } // an evolved copy doesn't count
        expect(wouldEvolve(1, team, bench)).toBe(false)
    })
})

describe("rollEvolutionReward", () => {
    const ids = options => options.map(c => c.id)

    it("offers 3 base units of 1 tier higher from the player's factions, all different when possible", () => {
        for (let i = 0; i < 50; i++) {
            const options = rollEvolutionReward(getCharacterById(1), ["human", "elf"]) // tier 1 -> tier 2
            expect(options).toHaveLength(3)
            options.forEach(c => {
                expect(c.tier).toBe(2)
                expect(["human", "elf"]).toContain(c.race)
                expect(c.evolved).toBe(false)
            })
            expect(new Set(ids(options)).size).toBe(3)
        }
    })

    it("repeats one when a faction has only 2 characters of that tier", () => {
        for (let i = 0; i < 50; i++) {
            const options = rollEvolutionReward(getCharacterById(1), ["human"])
            const tier2 = baseCharacters.filter(c => c.race === "human" && c.tier === 2).map(c => c.id)
            expect(options).toHaveLength(3)
            expect(new Set(ids(options)).size).toBe(2)
            ids(options).forEach(id => expect(tier2).toContain(id))
        }
    })

    it("offers the base units of the hero recipes after a top-tier evolution", () => {
        const paladin = baseCharacters.find(c => c.race === "orc" && c.tier === 4)
        const recipe = heroDefinitions.find(h => h.race === "orc").recipe // [14, 9, 9]: 2 different
        for (let i = 0; i < 50; i++) {
            const options = rollEvolutionReward(paladin, ["orc"])
            expect(options).toHaveLength(3)
            expect(new Set(ids(options)).size).toBe(2)
            options.forEach(c => {
                expect(recipe).toContain(c.id)
                expect(c.evolved).toBe(false)
            })
        }
    })
})
