import { useRef, useState } from "react"
import { useGame } from "../game/GameContext"

// All ways to handle units in the organiser, for mouse and touch alike:
// - drag & drop: drag a unit onto a slot (buy / move / swap) or onto the shop (sell)
// - tap to place: tap a unit to select it, then tap a slot (buy / move / swap)
//   tap the selected unit again for its details, or use sellSelected() to sell it
// Every action goes through the reducer, which decides whether it is allowed.
export function useUnitControls() {
    const { team, bench, shop, buyUnit, sellUnit, moveUnit, rerollShop } = useGame()
    const dragged = useRef(null)                    // { index, source } being dragged
    const [selection, setSelection] = useState(null) // { index, source } tapped
    const [detailUnit, setDetailUnit] = useState(null)

    const unitAt = ({ index, source }) =>
        ({ team, bench, shop: shop.offers })[source]?.[index] ?? null

    // A selection whose unit is gone (sold, merged, rerolled) no longer counts
    const selected = selection && unitAt(selection) ? selection : null
    const selectedUnit = selected ? unitAt(selected) : null

    function perform(from, to) {
        if (from.source === "shop" && to.source !== "shop") buyUnit(from.index, to)
        else if (from.source !== "shop" && to.source === "shop") sellUnit(from)
        else if (from.source !== "shop" && to.source !== "shop") moveUnit(from, to)
    }

    // ---------- Drag & drop ----------

    function startDrag(index, source) {
        dragged.current = { index, source }
        setSelection(null)
    }

    function drop(index, source) {
        const from = dragged.current
        dragged.current = null
        if (!from) return // e.g. a file or image dragged in from outside the game
        perform(from, { index, source })
    }

    // ---------- Tap to place ----------

    function tap(index, source) {
        const target = { index, source }
        const targetUnit = unitAt(target)

        if (!selected) {
            if (targetUnit) setSelection(target)
            return
        }

        if (selected.index === index && selected.source === source) {
            setDetailUnit(targetUnit)
            setSelection(null)
            return
        }

        // Shop units only go into empty slots: tapping another unit selects that one instead
        if (targetUnit && (selected.source === "shop" || source === "shop")) {
            setSelection(target)
            return
        }

        if (source !== "shop") perform(selected, target) // buy, move or swap
        setSelection(null)
    }

    function sellSelected() {
        if (selected && selected.source !== "shop") sellUnit(selected)
        setSelection(null)
    }

    function reroll() {
        rerollShop()
        setSelection(null)
    }

    return {
        startDrag,
        drop,
        tap,
        selected,
        selectedUnit,
        canSell: Boolean(selected) && selected.source !== "shop",
        sellSelected,
        reroll,
        detailUnit,
        closeDetail: () => setDetailUnit(null),
    }
}
