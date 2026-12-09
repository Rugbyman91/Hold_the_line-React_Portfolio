// Board layout
export const ROW_SIZE = 4
export const TEAM_SIZE = ROW_SIZE * 2 // frontrow (0-3) + backrow (4-7)
export const BENCH_SIZE = 5
export const SHOP_SIZE = 3
export const REROLL_COST = 1 // the first reroll of every round is free
export const MAX_TIER = 4

// Evolution reward: after 3 copies merge, a free pick of REWARD_CHOICES units (or the gold)
export const REWARD_CHOICES = 3
export const EVOLUTION_REWARD_GOLD = 3

// Run setup
export const STARTING_GOLD = 4 // = the gold of wave 1 (see waves.js)
export const STARTING_WAVE = 1
export const FINAL_WAVE = 20

// Faction selection
export const MIN_FACTION_AMOUNT = 1
export const MAX_FACTION_AMOUNT = 5
export const DEFAULT_FACTION_AMOUNT = 2

// Difficulty of the enemy waves (see waves.js); the first one is the default.
// "test": the normal waves, but every tier in the market and TEST_GOLD to start with.
export const DIFFICULTIES = ["normal", "hard", "test"]
export const TEST_GOLD = 999
