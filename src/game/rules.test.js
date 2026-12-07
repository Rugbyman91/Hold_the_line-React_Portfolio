import { describe, it, expect } from "vitest"
import { getTier, getRerollCost, createEmptyTeam, createEmptyBench } from "./rules"
import { TEAM_SIZE, BENCH_SIZE, REROLL_COST } from "./constants"

describe("getRerollCost", () => {
    it("is free until the free reroll is used", () => {
        expect(getRerollCost({ freeRerollUsed: false })).toBe(0)
        expect(getRerollCost({ freeRerollUsed: true })).toBe(REROLL_COST)
    })
})

describe("getTier", () => {
    it.each([
        [1, 1], [2, 1],
        [3, 2], [5, 2],
        [6, 3], [8, 3],
        [9, 4], [10, 4],
        [11, 4], [20, 4],
    ])("wave %i -> tier %i", (wave, tier) => {
        expect(getTier(wave)).toBe(tier)
    })

    it("opens every tier from wave 1 on the test difficulty", () => {
        expect(getTier(1, "test")).toBe(4)
        expect(getTier(1, "hard")).toBe(1)
    })
})

describe("empty boards", () => {
    it("creates an empty team", () => {
        expect(createEmptyTeam()).toEqual(Array(TEAM_SIZE).fill(null))
    })

    it("creates an empty bench", () => {
        expect(createEmptyBench()).toEqual(Array(BENCH_SIZE).fill(null))
    })

    it("returns a new array every call", () => {
        expect(createEmptyTeam()).not.toBe(createEmptyTeam())
    })
})
