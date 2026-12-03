import { NavLink, useLocation } from "react-router"
import { useRunNavigation, handledBy } from "../hooks/useRunNavigation"
import { useFullscreen } from "../hooks/useFullscreen"
import { useGame } from "../game/GameContext"
import { FINAL_WAVE } from "../game/constants"
import './Header.css'

const pips = Array.from({ length: FINAL_WAVE }, (_, index) => index + 1)

export default function Header(){
    const { resetGame } = useRunNavigation()
    const fullscreen = useFullscreen()
    const { wave, wallet, enemyFaction } = useGame()
    const { pathname } = useLocation()

    const inRun = pathname === "/organiser" || pathname === "/battle"
    const inShop = pathname === "/organiser"

    return(
        <header>
            <NavLink
                to="/" className="game-title"
                onClick={handledBy(resetGame)}>
                    Hold the line
            </NavLink>

            {inRun && (
                <div className="wave-progress" aria-label={`Wave ${wave} of ${FINAL_WAVE}`}>
                    <div className="wave-progress-label">
                        Wave {wave} of {FINAL_WAVE}
                        {!inShop && enemyFaction && <span className="wave-progress-enemy"> · {enemyFaction} horde</span>}
                    </div>
                    <div className="wave-progress-pips" aria-hidden="true">
                        {pips.map(pip => (
                            <span
                                key={pip}
                                className={`wave-pip ${pip < wave ? "is-done" : pip === wave ? "is-current" : ""}`}
                            />
                        ))}
                    </div>
                </div>
            )}

            <div className="header-right">
                {inShop && (
                    <div className="wallet" aria-label={`${wallet} gold`}>
                        <span className="coin" aria-hidden="true" /> {wallet}
                    </div>
                )}

                {fullscreen.supported && (
                    <button
                        className="forged forged--chip"
                        onClick={fullscreen.toggle}
                        aria-label={fullscreen.isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                        title={fullscreen.isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                    >
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                            <path
                                d={fullscreen.isFullscreen
                                    ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
                                    : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"}
                                fill="none" stroke="currentColor" strokeWidth="2.4"
                            />
                        </svg>
                    </button>
                )}
            </div>
        </header>
    )
}
