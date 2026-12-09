import { useReducer, useState } from "react"
import { GameContext } from "./GameContext"
import { gameReducer, createInitialState } from "./gameReducer"
import { getTier, getRerollCost } from "./rules"
import { rollShopOptions, rollEvolutionReward, wouldEvolve, ownedIds } from "./shop"
import { getEnemyFactions } from "./battle"
import { STARTING_WAVE, enemyFactionCount } from "./constants"
import { heroProgress } from "../data/heroes"
import { blueprintKey } from "../data/waves"
import { loadCollection, saveCollection, withUsed, withWon } from "./collection"

// The battle speed the player chose last (a waiting-time multiplier: 1, 0.5, ...). It is a
// preference, not game state: kept for the next battles and in localStorage for the next visit.
const SPEED_KEY = "hold-the-line:battle-speed"

function loadBattleSpeed() {
    try {
        const value = Number(localStorage.getItem(SPEED_KEY))
        return value > 0 ? value : 1
    } catch {
        return 1 // no localStorage (private mode, tests)
    }
}

export default function GameProvider({ children }) {
    const [state, dispatch] = useReducer(gameReducer, undefined, createInitialState)
    const [battleSpeed, setBattleSpeedState] = useState(loadBattleSpeed)
    // The glossary collection (see collection.js): kept in localStorage, between runs and visits
    const [collection, setCollection] = useState(loadCollection)

    function updateCollection(change) {
        setCollection(current => {
            const next = change(current)
            if (next !== current) saveCollection(next)
            return next
        })
    }

    function setBattleSpeed(multiplier) {
        setBattleSpeedState(multiplier)
        try { localStorage.setItem(SPEED_KEY, String(multiplier)) } catch { /* not saved: fine */ }
    }
    const tier = getTier(state.wave, state.difficulty)

    // Randomness lives here (not in the reducer), so the reducer stays pure and testable.
    // A new run starts with nothing owned; later rolls favour the characters the player has copies of
    const rollShop = (wave, owned = ownedIds(state.team, state.bench)) =>
        rollShopOptions(state.selectedFactions, getTier(wave, state.difficulty), undefined, owned)
    // The reward options, rolled in advance when this character would complete an evolution
    const rewardFor = character => (character && wouldEvolve(character.id, state.team, state.bench)
        ? rollEvolutionReward(character, state.selectedFactions)
        : undefined)

    const game = {
        ...state,
        tier,
        hasTeam: state.team.some(unit => unit !== null),
        rerollCost: getRerollCost(state.shop),
        blueprint: blueprintKey(state.difficulty, state.selectedFactions),
        heroes: heroProgress(state.selectedFactions, state.team, state.bench),

        toggleFaction: faction => dispatch({ type: "TOGGLE_FACTION", faction }),
        changeFactionAmount: delta => dispatch({ type: "CHANGE_FACTION_AMOUNT", delta }),
        setDifficulty: difficulty => dispatch({ type: "SET_DIFFICULTY", difficulty }),

        startRun: () => dispatch({
            type: "START_RUN",
            enemyFactions: getEnemyFactions(state.selectedFactions, enemyFactionCount(state.difficulty)),
            shopOffers: rollShop(STARTING_WAVE, []),
        }),
        restartRun: () => dispatch({ type: "RESTART_RUN", shopOffers: rollShop(STARTING_WAVE, []) }),
        resetGame: () => dispatch({ type: "RESET_GAME" }),
        winBattle: reward => dispatch({ type: "BATTLE_WON", reward, shopOffers: rollShop(state.wave + 1) }),
        revive: reward => dispatch({ type: "BATTLE_LOST_REVIVE", reward, shopOffers: rollShop(state.wave) }),

        rerollShop: () => dispatch({ type: "REROLL_SHOP", offers: rollShop(state.wave) }),
        buyUnit: (shopIndex, to) => dispatch({
            type: "BUY_UNIT", shopIndex, to, rewardOptions: rewardFor(state.shop.offers[shopIndex]),
        }),
        chooseReward: index => dispatch({
            type: "CHOOSE_REWARD", index, rewardOptions: rewardFor(state.reward?.options[index]),
        }),
        takeRewardGold: () => dispatch({ type: "TAKE_REWARD_GOLD" }),
        evolvesWith: character => Boolean(character) && wouldEvolve(character.id, state.team, state.bench),
        sellUnit: from => dispatch({ type: "SELL_UNIT", from }),
        moveUnit: (from, to) => dispatch({ type: "MOVE_UNIT", from, to }),
        forgeHero: heroId => dispatch({ type: "FORGE_HERO", heroId }),

        battleSpeed,
        setBattleSpeed,

        collection,
        recordUsed: team => updateCollection(current => withUsed(current, team)),
        recordWin: team => updateCollection(current => withWon(current, team)),
        toggleShowAll: () => updateCollection(current => ({ ...current, showAll: !current.showAll })),
    }

    return <GameContext.Provider value={game}>{children}</GameContext.Provider>
}
