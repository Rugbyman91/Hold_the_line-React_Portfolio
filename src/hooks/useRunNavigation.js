import { useNavigate } from "react-router"
import { useGame } from "../game/GameContext"

// Restart/reset must happen AFTER leaving the current page.
// React Router renders navigations inside a transition, so a reset dispatched first would
// render while we're still on /battle: the route guard then sees an empty team and
// redirects to Home. Navigating with flushSync and awaiting it guarantees the order.
export function useRunNavigation() {
    const navigate = useNavigate()
    const { restartRun, resetGame } = useGame()

    return {
        restartRun: async () => {
            await navigate("/organiser", { flushSync: true })
            restartRun()
        },
        resetGame: async () => {
            await navigate("/", { flushSync: true })
            resetGame()
        },
    }
}

// For <NavLink onClick>: keep the link (styling, semantics) but let us navigate ourselves.
export function handledBy(action) {
    return event => {
        event.preventDefault()
        action()
    }
}
