import { Navigate, Outlet } from "react-router"
import { useGame } from "../game/GameContext"

export function ShopProtection() {
    const { selectedFactions } = useGame()

    if (selectedFactions.length === 0) {
        return <Navigate to="/" replace />
    }

    return <Outlet />
}

export function BattleProtection() {
    const { enemyFactions, hasTeam } = useGame()

    if (enemyFactions === null || !hasTeam) {
        return <Navigate to="/" replace />
    }

    return <Outlet />
}
