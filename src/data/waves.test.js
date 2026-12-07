import { describe, it, expect } from "vitest"
import { getWave, waveBlueprints, waveReward } from "./waves"
import { factions, getCharacterById } from "./characters"
import { FINAL_WAVE, ROW_SIZE, STARTING_GOLD } from "../game/constants"

describe("getWave", () => {
    it("builds wave 1", () => {
        expect(getWave(1, "human")).toEqual({
            id: 1,
            gold: 4,
            enemies: [{ character: 1, position: 0, evolved: false }],
        })
    })

    it("marks the first N units of a row as evolved", () => {
        const wave = getWave(13, "human") // evolvedFront: 2, evolvedBack: 1
        const evolved = wave.enemies.filter(e => e.evolved).map(e => e.position)

        expect(evolved).toEqual([0, 1, ROW_SIZE])
    })

    it("returns null for a wave that does not exist", () => {
        expect(getWave(FINAL_WAVE + 1, "human")).toBeNull()
    })

    it("throws for an unknown faction", () => {
        expect(() => getWave(1, "gnome")).toThrow()
    })

    it(`defines all ${FINAL_WAVE} waves`, () => {
        expect(waveBlueprints.map(w => w.id))
            .toEqual(Array.from({ length: FINAL_WAVE }, (_, i) => i + 1))
    })

    // Guards the implicit link between the ids used in the waves and the character data
    it.each(factions)("resolves every enemy to the right race and class for %s", faction => {
        waveBlueprints.forEach(blueprint => {
            const expectedClasses = [...blueprint.front, ...blueprint.back]
            const wave = getWave(blueprint.id, faction)

            wave.enemies.forEach((enemy, i) => {
                const character = getCharacterById(enemy.character)
                expect(character).toMatchObject({ race: faction, class: expectedClasses[i] })
            })
        })
    })
})

describe("gold", () => {
    it("starts with the gold of wave 1 and adds up to 212 by wave 20", () => {
        expect(STARTING_GOLD).toBe(waveBlueprints[0].gold)
        expect(waveBlueprints.reduce((sum, wave) => sum + wave.gold, 0)).toBe(212)
    })

    it("pays out the next wave's gold for a win, nothing after the last wave", () => {
        expect(waveReward(1)).toBe(waveBlueprints[1].gold)
        expect(waveReward(19)).toBe(17)
        expect(waveReward(FINAL_WAVE)).toBe(0)
    })
})
