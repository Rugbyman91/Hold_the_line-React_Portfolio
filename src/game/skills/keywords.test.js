import { describe, it, expect } from "vitest"
import { splitKeywords, keywordsIn, KEYWORDS } from "./keywords"
import { SKILLS } from "./skills"

describe("splitKeywords", () => {
    it("marks keywords in their different forms", () => {
        const parts = splitKeywords("Every 2nd attack stuns the target, and shields stop poisoned hits.")
        expect(parts.filter(p => p.keyword).map(p => [p.text, p.keyword.key])).toEqual([
            ["stuns", "stun"],
            ["shields", "shield"],
            ["poisoned", "poison"],
        ])
    })

    it("keeps the whole text, in order", () => {
        const text = "Before battle, summons 2 Wolf Pups in the frontline."
        expect(splitKeywords(text).map(p => p.text).join("")).toBe(text)
    })

    it("recognises tokens, also in their plural form", () => {
        expect(keywordsIn("summons 2 Skeletons").map(k => k.key)).toEqual(["token-skeleton"])
        expect(keywordsIn("summons a Militia").map(k => k.key)).toEqual(["token-militia"])
    })

    it("highlights the whole plural word, not just the singular part", () => {
        const highlighted = splitKeywords("summons 2 Golems.").filter(part => part.keyword).map(part => part.text)
        expect(highlighted).toEqual(["Golems"])
    })

    it("lists every keyword once", () => {
        expect(keywordsIn("a shield", "more shields", "poison").map(k => k.key)).toEqual(["shield", "poison"])
    })

    it("explains every keyword", () => {
        KEYWORDS.forEach(k => expect(k.description, k.key).toBeTruthy())
    })

    it("finds the terms that matter in the real skill texts", () => {
        expect(keywordsIn(SKILLS.plague.description).map(k => k.key)).toContain("poison")
        expect(keywordsIn(SKILLS.summonGolem.description).map(k => k.key)).toContain("token-golem")
    })
})
