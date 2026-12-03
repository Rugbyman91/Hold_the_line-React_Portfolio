import { useRef } from "react"
import { useGame } from "../game/GameContext"

// Turns drag & drop between shop, team and bench into game actions.
// The reducer decides whether the action is allowed (enough gold, empty slot, ...).
export function useUnitDragging() {
    const { buyUnit, sellUnit, moveUnit } = useGame()
    const dragged = useRef(null) // { index, source } of the unit being dragged

    function startDrag(index, source) {
        dragged.current = { index, source }
    }

    function drop(index, source) {
        const from = dragged.current
        dragged.current = null
        if (!from) return // e.g. a file or image dragged in from outside the game

        const to = { index, source }

        if (from.source === "shop" && to.source !== "shop") buyUnit(from.index, to)
        else if (from.source !== "shop" && to.source === "shop") sellUnit(from)
        else if (from.source !== "shop" && to.source !== "shop") moveUnit(from, to)
    }

    return { startDrag, drop }
}
