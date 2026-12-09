// Board layout
export const ROW_SIZE = 4
export const TEAM_SIZE = ROW_SIZE * 2 // frontrow (0-3) + backrow (4-7)
export const BENCH_SIZE = 5
// Offers in the shop: 3 with 1 faction, 4 from 2 factions, 5 from 4 factions
// (more factions = a wider pool, so more offers to still find copies)
// A character the player has a non-evolved copy of is this many times as likely in the shop
// (finding copies to evolve, also with a wide pool of several factions)
export const OWNED_SHOP_WEIGHT = 2
export const shopSize = factionCount => (factionCount >= 4 ? 5 : factionCount >= 2 ? 4 : 3)
export const REROLL_COST = 1 // the first reroll of every round is free
export const MAX_TIER = 4

// Evolution reward: after 3 copies merge, a free pick of REWARD_CHOICES units (or the gold)
export const REWARD_CHOICES = 3
export const EVOLUTION_REWARD_GOLD = 3

// Run setup
export const STARTING_GOLD = 6 // = the gold of wave 1 (see waves.js)
export const STARTING_WAVE = 1
export const FINAL_WAVE = 20

// Faction selection
export const MIN_FACTION_AMOUNT = 1
export const MAX_FACTION_AMOUNT = 5
export const DEFAULT_FACTION_AMOUNT = 2

// Difficulty of the enemy waves (see waves.js); the first one is the default.
// "test": the normal waves, but every tier in the market and TEST_GOLD to start with.
export const DIFFICULTIES = ["normal", "hard", "test"]
// Enemy factions per run: hard brings 2 (one in each row, which one in front is drawn per wave)
export const enemyFactionCount = difficulty => (difficulty === "hard" ? 2 : 1)
export const TEST_GOLD = 999
