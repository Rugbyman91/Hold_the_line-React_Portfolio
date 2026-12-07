import { TEAM_SIZE, BENCH_SIZE, REROLL_COST } from "./constants"

// The first reroll of every round is free
export function getRerollCost(shop) {
    return shop.freeRerollUsed ? REROLL_COST : 0
}

// Shop tiers: T1 from wave 1, T2 from wave 3, T3 from wave 6, T4 from wave 9
export function getTier(wave, difficulty = "normal") {
    if (difficulty === "test") return 4
    if (wave <= 2) return 1
    if (wave <= 5) return 2
    if (wave <= 8) return 3
    return 4
}

export function createEmptyTeam() {
    return Array(TEAM_SIZE).fill(null)
}

export function createEmptyBench() {
    return Array(BENCH_SIZE).fill(null)
}
