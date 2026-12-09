import { describe, it, expect } from "vitest"
import { gameReducer, createInitialState } from "./gameReducer"
import { getCharacterById, getEvoCharacterById, baseCharacters } from "../data/characters"
import {
    STARTING_GOLD,
    STARTING_WAVE,
    REROLL_COST,
    MIN_FACTION_AMOUNT,
    MAX_FACTION_AMOUNT,
    DEFAULT_FACTION_AMOUNT,
} from "./constants"

// Freezing the input proves the reducer never mutates the previous state
// (writing to a frozen object throws in strict mode, which ES modules are).
function deepFreeze(value) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
        Object.freeze(value)
        Object.values(value).forEach(deepFreeze)
    }
    return value
}

const reduce = (state, action) => gameReducer(deepFreeze(state), action)

const knight = baseCharacters.find(c => c.id === 1)   // price 2
const archer = baseCharacters.find(c => c.id === 2)

function stateWith(overrides = {}) {
    return { ...createInitialState(), selectedFactions: ["human", "elf"], enemyFactions: ["orc"], ...overrides }
}

function withShop(offers, overrides = {}) {
    return stateWith({ shop: { offers, freeRerollUsed: false }, ...overrides })
}

describe("faction selection", () => {
    it("toggles a faction on and off", () => {
        let state = createInitialState()
        state = reduce(state, { type: "TOGGLE_FACTION", faction: "human" })
        expect(state.selectedFactions).toEqual(["human"])

        state = reduce(state, { type: "TOGGLE_FACTION", faction: "human" })
        expect(state.selectedFactions).toEqual([])
    })

    it("does not select more factions than the chosen amount", () => {
        let state = { ...createInitialState(), factionAmount: 1 }
        state = reduce(state, { type: "TOGGLE_FACTION", faction: "human" })
        state = reduce(state, { type: "TOGGLE_FACTION", faction: "elf" })

        expect(state.selectedFactions).toEqual(["human"])
    })

    it("keeps the faction amount between min and max", () => {
        const min = { ...createInitialState(), factionAmount: MIN_FACTION_AMOUNT }
        const max = { ...createInitialState(), factionAmount: MAX_FACTION_AMOUNT }

        expect(reduce(min, { type: "CHANGE_FACTION_AMOUNT", delta: -1 }).factionAmount).toBe(MIN_FACTION_AMOUNT)
        expect(reduce(max, { type: "CHANGE_FACTION_AMOUNT", delta: +1 }).factionAmount).toBe(MAX_FACTION_AMOUNT)
    })

    it("drops the last selected faction when lowering the amount below the selection", () => {
        const state = { ...createInitialState(), factionAmount: 2, selectedFactions: ["human", "elf"] }
        const next = reduce(state, { type: "CHANGE_FACTION_AMOUNT", delta: -1 })

        expect(next.factionAmount).toBe(1)
        expect(next.selectedFactions).toEqual(["human"])
    })
})

describe("run lifecycle", () => {
    it("starts a fresh run with the given enemy and shop", () => {
        const state = stateWith({ enemyFactions: null, wallet: 99, wave: 7, team: Array(8).fill(knight) })
        const next = reduce(state, { type: "START_RUN", enemyFactions: ["dragon"], shopOffers: [knight] })

        expect(next.enemyFactions).toEqual(["dragon"])
        expect(next.wallet).toBe(STARTING_GOLD)
        expect(next.wave).toBe(STARTING_WAVE)
        expect(next.team.every(unit => unit === null)).toBe(true)
        expect(next.shop).toEqual({ offers: [knight], freeRerollUsed: false })
    })

    it("only starts when exactly the chosen amount of factions is selected", () => {
        const state = stateWith({ selectedFactions: ["human"], factionAmount: 2, enemyFactions: null })
        expect(reduce(state, { type: "START_RUN", enemyFactions: ["orc"], shopOffers: [] })).toBe(state)
    })

    it("restarts a run but keeps both factions", () => {
        const state = stateWith({ wallet: 99, wave: 7, factionAmount: 2 })
        const next = reduce(state, { type: "RESTART_RUN", shopOffers: [] })

        expect(next.selectedFactions).toEqual(["human", "elf"])
        expect(next.enemyFactions).toEqual(["orc"])
        expect(next.wallet).toBe(STARTING_GOLD)
        expect(next.wave).toBe(STARTING_WAVE)
    })

    it("resets everything", () => {
        const next = reduce(stateWith({ wallet: 99 }), { type: "RESET_GAME" })

        expect(next).toEqual(createInitialState())
        expect(next.factionAmount).toBe(DEFAULT_FACTION_AMOUNT)
    })

    it("pays out, moves to the next wave and refreshes the shop after a won battle", () => {
        const state = withShop([null, null, null], { wallet: 1, wave: 3 })
        state.shop.freeRerollUsed = true
        const next = reduce(state, { type: "BATTLE_WON", reward: 5, shopOffers: [archer] })

        expect(next.wallet).toBe(6)
        expect(next.wave).toBe(4)
        expect(next.shop).toEqual({ offers: [archer], freeRerollUsed: false })
    })

    it("starts a run with the revive torch lit", () => {
        expect(createInitialState().reviveUsed).toBe(false)
        expect(reduce(stateWith({ reviveUsed: true }), { type: "RESTART_RUN", shopOffers: [] }).reviveUsed).toBe(false)
    })

    it("revives once after a lost battle: same wave and team, the reward again, a new shop", () => {
        const state = withShop([null, null, null], { wallet: 1, wave: 7 })
        state.shop.freeRerollUsed = true
        state.team[0] = knight
        const next = reduce(state, { type: "BATTLE_LOST_REVIVE", reward: 9, shopOffers: [archer] })

        expect(next.wallet).toBe(10)
        expect(next.wave).toBe(7)
        expect(next.team).toBe(state.team)
        expect(next.shop).toEqual({ offers: [archer], freeRerollUsed: false })
        expect(next.reviveUsed).toBe(true)

        expect(reduce(next, { type: "BATTLE_LOST_REVIVE", reward: 9, shopOffers: [] })).toBe(next)
    })
})

describe("REROLL_SHOP", () => {
    it("is free the first time", () => {
        const next = reduce(withShop([knight], { wallet: 3 }), { type: "REROLL_SHOP", offers: [archer] })

        expect(next.wallet).toBe(3)
        expect(next.shop).toEqual({ offers: [archer], freeRerollUsed: true })
    })

    it("costs gold after the free reroll", () => {
        const state = stateWith({ wallet: 3, shop: { offers: [knight], freeRerollUsed: true } })
        expect(reduce(state, { type: "REROLL_SHOP", offers: [archer] }).wallet).toBe(3 - REROLL_COST)
    })

    it("allows the free reroll with an empty wallet", () => {
        const next = reduce(withShop([knight], { wallet: 0 }), { type: "REROLL_SHOP", offers: [archer] })
        expect(next.shop.offers).toEqual([archer])
    })

    it("refuses a paid reroll without enough gold", () => {
        const state = stateWith({ wallet: 0, shop: { offers: [knight], freeRerollUsed: true } })
        expect(reduce(state, { type: "REROLL_SHOP", offers: [archer] })).toBe(state)
    })
})

describe("BUY_UNIT", () => {
    it("places a copy of the offer, pays for it and empties the shop slot", () => {
        const next = reduce(withShop([knight, archer], { wallet: 4 }), {
            type: "BUY_UNIT", shopIndex: 0, to: { source: "team", index: 2 },
        })

        expect(next.team[2]).toEqual(knight)
        expect(next.team[2]).not.toBe(knight)
        expect(next.wallet).toBe(4 - knight.price)
        expect(next.shop.offers).toEqual([null, archer])
    })

    it("can buy onto the bench", () => {
        const next = reduce(withShop([knight], { wallet: 4 }), {
            type: "BUY_UNIT", shopIndex: 0, to: { source: "bench", index: 4 },
        })
        expect(next.bench[4]).toEqual(knight)
    })

    it("refuses without enough gold", () => {
        const state = withShop([knight], { wallet: knight.price - 1 })
        expect(reduce(state, { type: "BUY_UNIT", shopIndex: 0, to: { source: "team", index: 0 } })).toBe(state)
    })

    it("refuses an occupied slot", () => {
        const team = Array(8).fill(null)
        team[0] = getCharacterById(2)
        const state = withShop([knight], { wallet: 9, team })

        expect(reduce(state, { type: "BUY_UNIT", shopIndex: 0, to: { source: "team", index: 0 } })).toBe(state)
    })

    it("refuses an empty shop slot", () => {
        const state = withShop([null], { wallet: 9 })
        expect(reduce(state, { type: "BUY_UNIT", shopIndex: 0, to: { source: "team", index: 0 } })).toBe(state)
    })

    // Regression test for the old organiser, which mutated the bench in place here
    it("upgrades with copies on team and bench without mutating the previous state", () => {
        const team = Array(8).fill(null)
        const bench = Array(5).fill(null)
        bench[0] = getCharacterById(1)
        bench[1] = getCharacterById(1)
        const state = withShop([knight], { wallet: 9, team, bench })

        const next = reduce(state, { type: "BUY_UNIT", shopIndex: 0, to: { source: "team", index: 3 } })

        expect(next.team[3]).toMatchObject({ id: 1, evolved: true })
        expect(next.bench[0]).toBeNull()
        expect(next.bench[1]).toBeNull()
        expect(state.bench[0]).toMatchObject({ id: 1, evolved: false })
    })
})

describe("evolution reward", () => {
    const mage = getCharacterById(3), monk = getCharacterById(7), spellweaver = getCharacterById(43)
    const options = [mage, monk, spellweaver]

    // 2 knights on the bench, a third in the shop
    function aboutToEvolve(overrides = {}) {
        const bench = Array(5).fill(null)
        bench[0] = getCharacterById(1)
        bench[1] = getCharacterById(1)
        return withShop([knight, archer], { wallet: 9, team: Array(8).fill(null), bench, ...overrides })
    }
    const buyKnight = { type: "BUY_UNIT", shopIndex: 0, to: { source: "team", index: 0 }, rewardOptions: options }

    it("opens a reward when a purchase evolves 3 copies", () => {
        const next = reduce(aboutToEvolve(), buyKnight)
        expect(next.team[0]).toMatchObject({ id: 1, evolved: true })
        expect(next.reward).toEqual({ evolved: getEvoCharacterById(1), options })
    })

    it("opens no reward without a merge", () => {
        const next = reduce(withShop([knight], { wallet: 9 }), { ...buyKnight, rewardOptions: options })
        expect(next.reward).toBeNull()
    })

    it("blocks the shop and the board until the reward is chosen", () => {
        const open = reduce(aboutToEvolve(), buyKnight)
        for (const action of [
            { type: "BUY_UNIT", shopIndex: 1, to: { source: "team", index: 1 } },
            { type: "SELL_UNIT", from: { source: "team", index: 0 } },
            { type: "MOVE_UNIT", from: { source: "team", index: 0 }, to: { source: "team", index: 1 } },
            { type: "REROLL_SHOP", offers: [] },
            { type: "BATTLE_WON", reward: 5, shopOffers: [] },
        ]) expect(reduce(open, action)).toBe(open)
    })

    it("puts the chosen unit on the first free reserve slot, for free", () => {
        const open = reduce(aboutToEvolve(), buyKnight)
        const next = reduce(open, { type: "CHOOSE_REWARD", index: 1 })
        expect(next.bench[0]).toEqual(monk)
        expect(next.wallet).toBe(open.wallet)
        expect(next.reward).toBeNull()
    })

    it("uses the line-up when the reserves are full", () => {
        const open = { ...reduce(aboutToEvolve(), buyKnight), bench: Array(5).fill(archer) }
        const next = reduce(open, { type: "CHOOSE_REWARD", index: 0 })
        expect(next.team[1]).toEqual(mage) // team[0] holds the evolved knight
    })

    it("can evolve again, with a new reward", () => {
        const bench = Array(5).fill(null)
        bench[0] = getCharacterById(1); bench[1] = getCharacterById(1)
        const team = Array(8).fill(null)
        team[5] = mage; team[6] = mage
        const open = reduce(aboutToEvolve({ bench, team }), buyKnight)

        const again = [monk, monk, spellweaver]
        const next = reduce(open, { type: "CHOOSE_REWARD", index: 0, rewardOptions: again })
        expect(next.team[5]).toMatchObject({ id: 3, evolved: true })
        expect(next.reward).toEqual({ evolved: getEvoCharacterById(3), options: again })
    })

    it("can take 3 gold instead", () => {
        const open = reduce(aboutToEvolve(), buyKnight)
        const next = reduce(open, { type: "TAKE_REWARD_GOLD" })
        expect(next.wallet).toBe(open.wallet + 3)
        expect(next.reward).toBeNull()
        expect(next.bench).toEqual(open.bench)
    })

    it("ignores a choice without an open reward", () => {
        const state = stateWith()
        expect(reduce(state, { type: "CHOOSE_REWARD", index: 0 })).toBe(state)
        expect(reduce(state, { type: "TAKE_REWARD_GOLD" })).toBe(state)
    })
})

describe("SELL_UNIT", () => {
    it("removes the unit and refunds its sell value", () => {
        const bench = Array(5).fill(null)
        bench[2] = getCharacterById(1)
        const next = reduce(stateWith({ wallet: 0, bench }), { type: "SELL_UNIT", from: { source: "bench", index: 2 } })

        expect(next.bench[2]).toBeNull()
        expect(next.wallet).toBe(bench[2].sellValue)
    })

    it("ignores an empty slot (e.g. a drop handled twice)", () => {
        const state = stateWith()
        expect(reduce(state, { type: "SELL_UNIT", from: { source: "team", index: 0 } })).toBe(state)
    })
})

describe("MOVE_UNIT", () => {
    const setup = () => {
        const team = Array(8).fill(null)
        const bench = Array(5).fill(null)
        team[0] = getCharacterById(1)
        bench[0] = getCharacterById(2)
        return stateWith({ team, bench })
    }

    it("moves a unit to an empty slot", () => {
        const next = reduce(setup(), { type: "MOVE_UNIT", from: { source: "team", index: 0 }, to: { source: "team", index: 5 } })

        expect(next.team[0]).toBeNull()
        expect(next.team[5]).toMatchObject({ id: 1 })
    })

    it("swaps two units between team and bench", () => {
        const next = reduce(setup(), { type: "MOVE_UNIT", from: { source: "bench", index: 0 }, to: { source: "team", index: 0 } })

        expect(next.team[0]).toMatchObject({ id: 2 })
        expect(next.bench[0]).toMatchObject({ id: 1 })
    })

    it("ignores moving an empty slot", () => {
        const state = setup()
        expect(reduce(state, { type: "MOVE_UNIT", from: { source: "team", index: 7 }, to: { source: "team", index: 0 } })).toBe(state)
    })
})

describe("FORGE_HERO", () => {
    const team = () => {
        const t = Array(8).fill(null)
        t[4] = getEvoCharacterById(49); t[2] = getEvoCharacterById(54); t[6] = getEvoCharacterById(54)
        return t
    }

    it("turns the 3 evolved ingredients into the hero, in the first ingredient slot", () => {
        const next = reduce(stateWith({ team: team() }), { type: "FORGE_HERO", heroId: 107 })
        expect(next.team[2]).toMatchObject({ name: "Stonefather", hero: true })
        expect(next.team[4]).toBeNull()
        expect(next.team[6]).toBeNull()
    })

    it("ignores a hero whose recipe is not complete", () => {
        const state = stateWith({ team: team() })
        expect(reduce(state, { type: "FORGE_HERO", heroId: 101 })).toBe(state)
    })

    it("sells a hero for 9", () => {
        const forged = reduce(stateWith({ team: team(), wallet: 0 }), { type: "FORGE_HERO", heroId: 107 })
        expect(reduce(forged, { type: "SELL_UNIT", from: { source: "team", index: 2 } }).wallet).toBe(9)
    })
})

describe("SET_DIFFICULTY", () => {
    it("starts on normal and accepts only known difficulties", () => {
        const state = createInitialState()
        expect(state.difficulty).toBe("normal")
        expect(reduce(state, { type: "SET_DIFFICULTY", difficulty: "hard" }).difficulty).toBe("hard")
        expect(reduce(state, { type: "SET_DIFFICULTY", difficulty: "nightmare" })).toBe(state)
    })

    it("test difficulty: a run starts (and restarts) with 999 gold, the others with the normal gold", () => {
        const test = stateWith({ selectedFactions: ["human", "elf"], difficulty: "test" })
        expect(reduce(test, { type: "START_RUN", enemyFactions: ["orc"], shopOffers: [] }).wallet).toBe(999)
        expect(reduce({ ...test, wallet: 3 }, { type: "RESTART_RUN", shopOffers: [] }).wallet).toBe(999)
        expect(reduce(stateWith({ difficulty: "hard" }), { type: "START_RUN", enemyFactions: ["orc"], shopOffers: [] }).wallet).toBe(STARTING_GOLD)
    })
})

it("throws on an unknown action", () => {
    expect(() => gameReducer(createInitialState(), { type: "NOPE" })).toThrow()
})
