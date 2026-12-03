import { useReducer } from "react"
import { GameContext } from "./GameContext"
import { gameReducer, createInitialState } from "./gameReducer"
import { getTier, getRerollCost } from "./rules"
import { rollShopOptions } from "./shop"
import { getEnemyFaction } from "../components/Functions/BattleFunctions"
import { STARTING_WAVE } from "./constants"

export default function GameProvider({ children }) {
    const [state, dispatch] = useReducer(gameReducer, undefined, createInitialState)
    const tier = getTier(state.wave)

    // Randomness lives here (not in the reducer), so the reducer stays pure and testable.
    const rollShop = wave => rollShopOptions(state.selectedFactions, getTier(wave))

    const game = {
        ...state,
        tier,
        hasTeam: state.team.some(unit => unit !== null),
        rerollCost: getRerollCost(state.shop),

        toggleFaction: faction => dispatch({ type: "TOGGLE_FACTION", faction }),
        changeFactionAmount: delta => dispatch({ type: "CHANGE_FACTION_AMOUNT", delta }),

        startRun: () => dispatch({
            type: "START_RUN",
            enemyFaction: getEnemyFaction(state.selectedFactions),
            shopOffers: rollShop(STARTING_WAVE),
        }),
        restartRun: () => dispatch({ type: "RESTART_RUN", shopOffers: rollShop(STARTING_WAVE) }),
        resetGame: () => dispatch({ type: "RESET_GAME" }),
        winBattle: reward => dispatch({ type: "BATTLE_WON", reward, shopOffers: rollShop(state.wave + 1) }),

        rerollShop: () => dispatch({ type: "REROLL_SHOP", offers: rollShop(state.wave) }),
        buyUnit: (shopIndex, to) => dispatch({ type: "BUY_UNIT", shopIndex, to }),
        sellUnit: from => dispatch({ type: "SELL_UNIT", from }),
        moveUnit: (from, to) => dispatch({ type: "MOVE_UNIT", from, to }),
    }

    return <GameContext.Provider value={game}>{children}</GameContext.Provider>
}
