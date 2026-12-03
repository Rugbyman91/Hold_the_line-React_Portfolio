import { createEmptyTeam, createEmptyBench, getRerollCost } from "./rules"
import { checkUpgrade } from "./shop"
import {
    STARTING_GOLD,
    STARTING_WAVE,
    MIN_FACTION_AMOUNT,
    MAX_FACTION_AMOUNT,
    DEFAULT_FACTION_AMOUNT,
} from "./constants"

// The reducer is pure: anything random (enemy faction, shop offers) is decided by the
// caller and passed in the action. A position on the board is { source, index } where
// source is "team" or "bench" (the same names the UI uses).

const BOARDS = ["team", "bench"]
const isBoard = source => BOARDS.includes(source)

function createShop(offers = []) {
    return { offers, freeRerollUsed: false }
}

function createRunState(shopOffers) {
    return {
        team: createEmptyTeam(),
        bench: createEmptyBench(),
        wallet: STARTING_GOLD,
        wave: STARTING_WAVE,
        shop: createShop(shopOffers),
    }
}

export function createInitialState() {
    return {
        selectedFactions: [],
        factionAmount: DEFAULT_FACTION_AMOUNT,
        enemyFaction: null,
        ...createRunState(),
    }
}

function copyBoards(state) {
    return { team: [...state.team], bench: [...state.bench] }
}

export function gameReducer(state, action) {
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

        // ---------- Run lifecycle ----------

        case "START_RUN": {
            if (state.selectedFactions.length !== state.factionAmount) return state
            return {
                ...state,
                enemyFaction: action.enemyFaction,
                ...createRunState(action.shopOffers),
            }
        }

        // Same factions (player & enemy), back to wave 1
        case "RESTART_RUN":
            return { ...state, ...createRunState(action.shopOffers) }

        case "RESET_GAME":
            return createInitialState()

        case "BATTLE_WON":
            return {
                ...state,
                wallet: state.wallet + action.reward,
                wave: state.wave + 1,
                shop: createShop(action.shopOffers),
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
            checkUpgrade(offer.id, boards.team, boards.bench)

            const offers = [...state.shop.offers]
            offers[shopIndex] = null

            return {
                ...state,
                ...boards,
                wallet: state.wallet - offer.price,
                shop: { ...state.shop, offers },
            }
        }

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
