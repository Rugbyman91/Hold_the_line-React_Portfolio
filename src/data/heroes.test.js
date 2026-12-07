import { describe, it, expect } from "vitest"
import { heroes, heroDefinitions, availableHeroes, forgeHero, getHeroByRace, recipeNames, heroProgress, HERO_SELL_VALUE } from "./heroes"
import { factions, getEvoCharacterById, getCharacterById } from "./characters"
import { createEmptyTeam, createEmptyBench } from "../game/rules"

const evo = id => getEvoCharacterById(id)

function teamWith(units) {
    const team = createEmptyTeam()
    Object.entries(units).forEach(([index, u]) => { team[index] = u })
    return team
}

describe("hero data", () => {
    it("has one hero per faction", () => {
        expect(heroes.map(h => h.race).sort()).toEqual([...factions].sort())
    })

    it("takes 60% of the summed evolved stats of the recipe", () => {
        const archon = getHeroByRace("human")
        const parts = [3, 4, 6].map(evo)
        expect(archon.hp).toBe(Math.round(0.6 * parts.reduce((s, p) => s + p.hp, 0)))
        expect(archon.strength).toBe(Math.round(0.6 * parts.reduce((s, p) => s + p.strength, 0)))
        expect(archon).toMatchObject({ hero: true, evolved: true, sellValue: HERO_SELL_VALUE, class: "hero" })
    })

    it("only uses characters of its own faction in its recipe", () => {
        for (const definition of heroDefinitions) {
            definition.recipe.forEach(id => expect(getCharacterById(id).race).toBe(definition.race))
        }
        expect(recipeNames(getHeroByRace("undead"))).toEqual(["Lich King", "Lich King", "Bone Lord"])
    })
})

describe("forging", () => {
    const undeadTeam = () => teamWith({ 1: evo(27), 2: evo(25), 5: evo(27) })

    it("is available once all evolved ingredients are owned", () => {
        expect(availableHeroes(undeadTeam()).map(o => o.hero.name)).toEqual(["Hollow King"])
        expect(availableHeroes(undeadTeam())[0].parts.map(p => p.index)).toEqual([1, 5, 2])
    })

    it("counts evolved copies on the bench too, but no base copies", () => {
        const base = teamWith({ 1: evo(27), 2: evo(25), 5: getCharacterById(27) })
        expect(availableHeroes(base)).toEqual([])

        const bench = createEmptyBench()
        bench[3] = evo(27)
        expect(availableHeroes(teamWith({ 1: evo(25) }), bench)).toEqual([])
        bench[0] = evo(27)
        expect(availableHeroes(teamWith({ 1: evo(25) }), bench).map(o => o.hero.name)).toEqual(["Hollow King"])
    })

    it("tracks the progress of the chosen factions, ingredient by ingredient", () => {
        const [undead, dwarf] = heroProgress(["undead", "dwarf"], teamWith({ 1: evo(27), 6: evo(54) }))
        expect(undead).toMatchObject({ have: 1, owned: false, ready: false })
        expect(undead.parts.map(Boolean)).toEqual([true, false, false])
        expect(dwarf.parts.map(Boolean)).toEqual([false, true, false])
        expect(heroProgress(["undead"], undeadTeam())[0].ready).toBe(true)
    })

    it("puts the hero in the first ingredient slot (line-up front to back, then reserves) and removes the others", () => {
        const { team } = forgeHero(undeadTeam(), createEmptyBench(), 104)
        expect(team[1]).toMatchObject({ id: 104, name: "Hollow King" })
        expect(team[2]).toBeNull()
        expect(team[5]).toBeNull()

        const bench = createEmptyBench()
        bench[2] = evo(27); bench[4] = evo(27); bench[1] = evo(25)
        const boards = forgeHero(createEmptyTeam(), bench, 104)
        expect(boards.bench).toEqual([null, expect.objectContaining({ id: 104 }), null, null, null])
    })

    it("allows only one of each hero, but different heroes together", () => {
        const { team } = forgeHero(undeadTeam(), createEmptyBench(), 104)
        team[2] = evo(27); team[3] = evo(27); team[4] = evo(25)
        expect(heroProgress(["undead"], team)[0]).toMatchObject({ owned: true, ready: false })
        expect(availableHeroes(team)).toEqual([])

        team[5] = evo(49); team[6] = evo(54); team[7] = evo(54)
        expect(availableHeroes(team).map(o => o.hero.name)).toEqual(["Stonefather"])
    })

    it("returns null when the hero cannot be forged", () => {
        expect(forgeHero(createEmptyTeam(), createEmptyBench(), 104)).toBeNull()
    })
})
