import { describe, it, expect } from "vitest"
import {
    baseCharacters,
    evolutionCharacters,
    factions,
    getCharacterById,
    getEvoCharacterById,
} from "./characterManager"

describe("character data", () => {
    it("has 8 classes for every faction", () => {
        factions.forEach(faction => {
            const classes = baseCharacters.filter(c => c.race === faction).map(c => c.class)
            expect(new Set(classes).size).toBe(8)
        })
    })

    it("has unique ids", () => {
        const ids = baseCharacters.map(c => c.id)
        expect(new Set(ids).size).toBe(ids.length)
    })

    it("has an evolved version of every character", () => {
        expect(evolutionCharacters.map(c => c.id)).toEqual(baseCharacters.map(c => c.id))
    })

    it("gives every base character a price, and evolved ones more stats", () => {
        baseCharacters.forEach(base => {
            const evo = getEvoCharacterById(base.id)
            expect(base.price).toBeGreaterThan(0)
            expect(evo.hp).toBeGreaterThan(base.hp)
            expect(evo.strength).toBeGreaterThan(base.strength)
        })
    })
})

describe("getCharacterById / getEvoCharacterById", () => {
    it("returns a copy, not the shared original", () => {
        const knight = getCharacterById(1)
        knight.hp = -1

        expect(getCharacterById(1).hp).not.toBe(-1)
    })

    it("returns the right version", () => {
        expect(getCharacterById(1)).toMatchObject({ id: 1, evolved: false })
        expect(getEvoCharacterById(1)).toMatchObject({ id: 1, evolved: true })
    })

    it("returns null for an unknown id", () => {
        expect(getCharacterById(999)).toBeNull()
        expect(getEvoCharacterById(999)).toBeNull()
    })
})
