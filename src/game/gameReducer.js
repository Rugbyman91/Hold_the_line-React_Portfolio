import { createEmptyTeam, createEmptyBench, getRerollCost } from "./rules"
import { checkUpgrade } from "./shop"
import { forgeHero } from "../data/heroes"
import {
    STARTING_GOLD,
    STARTING_WAVE,
    MIN_FACTION_AMOUNT,
    MAX_FACTION_AMOUNT,
    DEFAULT_FACTION_AMOUNT,
    DIFFICULTIES,
    TEST_GOLD,
    EVOLUTION_REWARD_GOLD,
} from "./constants"

// The reducer is pure: anything random (enemy faction, shop offers) is decided by the
// caller and passed in the action. A position on the board is { source, index } where
// source is "team" or "bench" (the same names the UI uses).
//
// Evolution reward: when a purchase (or a reward unit) makes 3 copies merge, state.reward holds
// the choice { evolved, options }: the options come with the action (the caller rolls them, see
// rollEvolutionReward). While a reward is open, nothing else in the shop or on the board can
// happen; the player picks a unit (CHOOSE_REWARD) or the gold (TAKE_REWARD_GOLD).
//
// Revive: every run has one extra life (the revive torch). The first lost battle sends the player
// back to the market with the team that lost, pays the previous wave's reward once more and
// fights the same wave again (BATTLE_LOST_REVIVE). A second loss ends the run.

const BOARDS = ["team", "bench"]
const isBoard = source => BOARDS.includes(source)

function createShop(offers = []) {
    return { offers, freeRerollUsed: false }
}

function createRunState(shopOffers, difficulty) {
    return {
        team: createEmptyTeam(),
        bench: createEmptyBench(),
        wallet: difficulty === "test" ? TEST_GOLD : STARTING_GOLD,
        wave: STARTING_WAVE,
        shop: createShop(shopOffers),
        reward: null,
        reviveUsed: false,
    }
}

export function createInitialState() {
    return {
        selectedFactions: [],
        factionAmount: DEFAULT_FACTION_AMOUNT,
        difficulty: DIFFICULTIES[0],
        enemyFactions: null, // 1 faction, 2 on hard
        ...createRunState(),
    }
}

function copyBoards(state) {
    return { team: [...state.team], bench: [...state.bench] }
}

// The reward after a merge, if the caller rolled options for it
function rewardAfter(evolved, rewardOptions) {
    return evolved && rewardOptions?.length ? { evolved, options: rewardOptions } : null
}

// Waiting for the reward choice: these actions have to wait
const BLOCKED_BY_REWARD = ["BUY_UNIT", "SELL_UNIT", "MOVE_UNIT", "REROLL_SHOP", "FORGE_HERO", "BATTLE_WON", "BATTLE_LOST_REVIVE"]

export function gameReducer(state, action) {
    if (state.reward && BLOCKED_BY_REWARD.includes(action.type)) return state

    switch (action.type) {

        // ---------- Faction selection ----------

        case "TOGGLE_FACTION": {
            const { faction } = action
            const selectedFactions = state.selectedFactions.includes(faction)
                ? state.selectedFactions.filter(item => item !== faction)
                : [...state.selectedFactions, faction]

            if (selectedFactions.length > state.factionAmount) return state
            return { ...state, selectedFactions }
        }

        case "CHANGE_FACTION_AMOUNT": {
            const factionAmount = Math.min(
                MAX_FACTION_AMOUNT,
                Math.max(MIN_FACTION_AMOUNT, state.factionAmount + action.delta)
            )

            if (factionAmount === state.factionAmount) return state
            return {
                ...state,
                factionAmount,
                selectedFactions: state.selectedFactions.slice(0, factionAmount),
            }
        }

        case "SET_DIFFICULTY":
            if (!DIFFICULTIES.includes(action.difficulty)) return state
            return { ...state, difficulty: action.difficulty }

        // ---------- Run lifecycle ----------

        case "START_RUN": {
            if (state.selectedFactions.length !== state.factionAmount) return state
            return {
                ...state,
                enemyFactions: action.enemyFactions,
                ...createRunState(action.shopOffers, state.difficulty),
            }
        }

        // Same factions (player & enemy), back to wave 1
        case "RESTART_RUN":
            return { ...state, ...createRunState(action.shopOffers, state.difficulty) }

        case "RESET_GAME":
            return createInitialState()

        case "BATTLE_WON":
            return {
                ...state,
                wallet: state.wallet + action.reward,
                wave: state.wave + 1,
                shop: createShop(action.shopOffers),
            }

        // The first loss of the run: same wave again, the previous reward once more, a new market
        case "BATTLE_LOST_REVIVE":
            if (state.reviveUsed) return state
            return {
                ...state,
                wallet: state.wallet + action.reward,
                shop: createShop(action.shopOffers),
                reviveUsed: true,
            }

        // ---------- Shop & board ----------

        case "REROLL_SHOP": {
            const cost = getRerollCost(state.shop)
            if (state.wallet < cost) return state

            return {
                ...state,
                wallet: state.wallet - cost,
                shop: { offers: action.offers, freeRerollUsed: true },
            }
        }

        case "BUY_UNIT": {
            const { shopIndex, to } = action
            const offer = state.shop.offers[shopIndex]

            if (!offer || !isBoard(to.source) || state.wallet < offer.price) return state

            const boards = copyBoards(state)
            if (boards[to.source][to.index] !== null) return state

            boards[to.source][to.index] = { ...offer }
            const evolved = checkUpgrade(offer.id, boards.team, boards.bench)

            const offers = [...state.shop.offers]
            offers[shopIndex] = null

            return {
                ...state,
                ...boards,
                wallet: state.wallet - offer.price,
                shop: { ...state.shop, offers },
                reward: rewardAfter(evolved, action.rewardOptions),
            }
        }

        // The chosen unit goes to the first free reserve slot, else the first free line-up slot.
        // It can complete another evolution (with its own reward: rewardOptions).
        case "CHOOSE_REWARD": {
            const unit = state.reward?.options[action.index]
            if (!unit) return state

            const boards = copyBoards(state)
            const source = boards.bench.includes(null) ? "bench" : "team"
            const index = boards[source].indexOf(null)
            if (index === -1) return state

            boards[source][index] = { ...unit }
            const evolved = checkUpgrade(unit.id, boards.team, boards.bench)
            return { ...state, ...boards, reward: rewardAfter(evolved, action.rewardOptions) }
        }

        case "TAKE_REWARD_GOLD":
            if (!state.reward) return state
            return { ...state, wallet: state.wallet + EVOLUTION_REWARD_GOLD, reward: null }

        case "SELL_UNIT": {
            const { from } = action
            if (!isBoard(from.source)) return state

            const unit = state[from.source][from.index]
            if (!unit) return state

            const board = [...state[from.source]]
            board[from.index] = null

            return {
                ...state,
                [from.source]: board,
                wallet: state.wallet + unit.sellValue,
            }
        }

        // 3 evolved ingredients (team or bench) become their faction's hero (see heroes.js)
        case "FORGE_HERO": {
            const boards = forgeHero(state.team, state.bench, action.heroId)
            return boards ? { ...state, ...boards } : state
        }

        // Move to an empty slot, or swap with the unit that is there
        case "MOVE_UNIT": {
            const { from, to } = action
            if (!isBoard(from.source) || !isBoard(to.source)) return state
            if (from.source === to.source && from.index === to.index) return state

            const boards = copyBoards(state)
            const moving = boards[from.source][from.index]
            if (!moving) return state

            boards[from.source][from.index] = boards[to.source][to.index]
            boards[to.source][to.index] = moving

            return { ...state, ...boards }
        }

        default:
            throw new Error(`Unknown action: ${action.type}`)
    }
}
