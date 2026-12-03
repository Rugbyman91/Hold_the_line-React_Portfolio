import { createContext, useContext } from "react"

export const GameContext = createContext(null)

export function useGame() {
    const game = useContext(GameContext)
    if (game === null) {
        throw new Error("useGame must be used inside <GameProvider>")
    }
    return game
}
