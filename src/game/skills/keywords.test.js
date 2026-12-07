import { describe, it, expect } from "vitest"
import { splitKeywords, keywordsIn, KEYWORDS } from "./keywords"
import { SKILLS } from "./skills"

describe("splitKeywords", () => {
    it("marks keywords in their different forms", () => {
        const parts = splitKeywords("Attacks Burn and Daze the target, shields stop Weakened and poisoned hits.")
        expect(parts.filter(p => p.keyword).map(p => [p.text, p.keyword.key])).toEqual([
            ["Burn", "burn"],
            ["Daze", "daze"],
            ["shields", "shield"],
            ["Weakened", "weaken"],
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
        expect(keywordsIn(SKILLS.plagueBolt.description).map(k => k.key)).toContain("poison")
        expect(keywordsIn(SKILLS.stoneGolem.description).map(k => k.key)).toEqual(["token-golem", "summoned-token"])
        expect(keywordsIn(SKILLS.briarSkin.description).map(k => k.key)).toEqual(["thorns"])
    })

    it("does not mistake a Thornling for thorns", () => {
        expect(keywordsIn("a Thornling grows").map(k => k.key)).toEqual(["token-thornling"])
    })
})
