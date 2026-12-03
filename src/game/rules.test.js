import { describe, it, expect } from "vitest"
import { getTier, createEmptyTeam, createEmptyBench } from "./rules"
import { TEAM_SIZE, BENCH_SIZE } from "./constants"

describe("getTier", () => {
    it.each([
        [1, 1], [2, 1],
        [3, 2], [5, 2],
        [6, 3], [8, 3],
        [9, 4], [10, 4],
        [11, 5], [20, 5],
    ])("wave %i -> tier %i", (wave, tier) => {
        expect(getTier(wave)).toBe(tier)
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
