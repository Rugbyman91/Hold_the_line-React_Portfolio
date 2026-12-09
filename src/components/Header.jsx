import { useState } from "react"
import { NavLink, useLocation } from "react-router"
import { useRunNavigation, handledBy } from "../hooks/useRunNavigation"
import { useFullscreen } from "../hooks/useFullscreen"
import { useGame } from "../game/GameContext"
import { FINAL_WAVE } from "../game/constants"
import Overlay from "./Overlay"
import HowToPlay from "./HowToPlay"
import Glossary from "./Glossary"
import './Header.css'
import { hordeName } from "../game/battle"

const pips = Array.from({ length: FINAL_WAVE }, (_, index) => index + 1)

const ICONS = {
    howToPlay: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17v.5",
    glossary: "M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5zM12 6v13.5",
}

// A header button: icon + text on wide screens, only the icon on small ones
function HeaderButton({ icon, label, onClick }) {
    return (
        <button className="forged header-button" onClick={onClick} aria-label={label} title={label}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d={ICONS[icon]} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="header-button-label">{label}</span>
        </button>
    )
}

export default function Header(){
    const { resetGame } = useRunNavigation()
    const fullscreen = useFullscreen()
    const { wave, wallet, enemyFactions } = useGame()
    const { pathname } = useLocation()
    const [panel, setPanel] = useState(null) // "howToPlay" | "glossary" | null

    const inRun = pathname === "/organiser" || pathname === "/battle"
    const inShop = pathname === "/organiser"
    const closePanel = () => setPanel(null)

    return(
        <header className="app-header">
            <NavLink
                to="/" className="game-title"
                onClick={handledBy(resetGame)}>
                    Hold the line
            </NavLink>

            {inRun && (
                <div className="wave-progress" aria-label={`Wave ${wave} of ${FINAL_WAVE}`}>
                    <div className="wave-progress-label">
                        Wave {wave} of {FINAL_WAVE}
                        {!inShop && enemyFactions && <span className="wave-progress-enemy"> · {hordeName(enemyFactions)}</span>}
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
                <HeaderButton icon="howToPlay" label="How to play" onClick={() => setPanel("howToPlay")} />
                <HeaderButton icon="glossary" label="Glossary" onClick={() => setPanel("glossary")} />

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

            {panel === "howToPlay" && (
                <Overlay onClose={closePanel}>
                    <HowToPlay />
                </Overlay>
            )}
            {panel === "glossary" && (
                <Overlay onClose={closePanel}>
                    <Glossary onClose={closePanel} />
                </Overlay>
            )}
        </header>
    )
}
