import { NavLink } from "react-router"
import { useRunNavigation, handledBy } from "../hooks/useRunNavigation"
import { useFullscreen } from "../hooks/useFullscreen"
import './Header.css'

export default function Header(){
    const { resetGame } = useRunNavigation()
    const fullscreen = useFullscreen()

    return(
        <header>
            <NavLink
                to="/" className="game-title"
                onClick={handledBy(resetGame)}>
                    Hold the line
            </NavLink>

            {fullscreen.supported && (
                <button
                    className="header-button"
                    onClick={fullscreen.toggle}
                    aria-label={fullscreen.isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                    title={fullscreen.isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                >
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                        <path
                            d={fullscreen.isFullscreen
                                ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
                                : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"}
                            fill="none" stroke="currentColor" strokeWidth="2.5"
                        />
                    </svg>
                </button>
            )}
        </header>
    )
}
