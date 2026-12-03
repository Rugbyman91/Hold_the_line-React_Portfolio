import { TEAM_SIZE, BENCH_SIZE, REROLL_COST } from "./constants"

// The first reroll of every round is free
export function getRerollCost(shop) {
    return shop.freeRerollUsed ? REROLL_COST : 0
}

export function getTier(wave) {
    if (wave <= 2) return 1
    if (wave <= 5) return 2
    if (wave <= 8) return 3
    if (wave <= 10) return 4
    return 5
}

export function createEmptyTeam() {
    return Array(TEAM_SIZE).fill(null)
}

export function createEmptyBench() {
    return Array(BENCH_SIZE).fill(null)
}
