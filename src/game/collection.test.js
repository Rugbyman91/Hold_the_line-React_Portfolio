import { describe, it, expect, beforeEach, vi } from "vitest"
import {
    emptyCollection, unitKey, loadCollection, saveCollection, withUsed, withWon, isUnlocked, isSilver, usedCharacterIds,
} from "./collection"

const knight = { id: 1, name: "Knight", evolved: false }
const evoKnight = { id: 1, name: "Paladin", evolved: true }
const hero = { id: 101, name: "Hero", evolved: true, hero: true }
const token = { name: "Skeleton", token: true }

describe("collection", () => {
    // the tests run in Node: a small in-memory localStorage
    beforeEach(() => {
        const store = new Map()
        vi.stubGlobal("localStorage", {
            getItem: key => store.get(key) ?? null,
            setItem: (key, value) => store.set(key, String(value)),
        })
    })

    it("keys base, evolved and hero units apart", () => {
        expect([knight, evoKnight, hero].map(unitKey)).toEqual(["b1", "e1", "h101"])
    })

    it("unlocks the units of a team once, skipping empty slots and tokens", () => {
        const once = withUsed(emptyCollection(), [knight, null, evoKnight, token, knight])
        expect(once.used).toEqual(["b1", "e1"])
        expect(withUsed(once, [knight])).toBe(once)
        expect(isUnlocked(once, knight)).toBe(true)
        expect(isUnlocked(once, hero)).toBe(false)
    })

    it("gives evolved units a silver frame until a run is won with them", () => {
        const used = withUsed(emptyCollection(), [knight, evoKnight, hero])
        expect(isSilver(used, evoKnight)).toBe(true)
        expect(isSilver(used, knight)).toBe(false)
        expect(isSilver(used, hero)).toBe(false)

        const won = withWon(used, [evoKnight])
        expect(isSilver(won, evoKnight)).toBe(false)
        expect(won.won).toEqual(["e1"])
    })

    it("counts a won run as using its units", () => {
        const won = withWon(emptyCollection(), [evoKnight])
        expect(won.used).toEqual(["e1"])
        expect(isSilver(won, evoKnight)).toBe(false)
    })

    it("shows everything with showAll, without changing the progress", () => {
        const all = { ...emptyCollection(), showAll: true }
        expect(isUnlocked(all, hero)).toBe(true)
        expect(isSilver({ ...withUsed(all, [evoKnight]) }, evoKnight)).toBe(false)
    })

    it("lists the character ids used", () => {
        expect([...usedCharacterIds(withUsed(emptyCollection(), [knight, evoKnight, hero]))]).toEqual([1, 101])
    })

    it("is kept in localStorage and survives broken data", () => {
        const saved = withWon(emptyCollection(), [evoKnight])
        saveCollection(saved)
        expect(loadCollection()).toEqual(saved)

        localStorage.setItem("hold-the-line:collection:v1", "{broken")
        expect(loadCollection()).toEqual(emptyCollection())
    })
})
