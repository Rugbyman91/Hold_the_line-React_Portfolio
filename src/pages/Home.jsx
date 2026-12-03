import { useState } from "react"
import { NavLink } from "react-router"
import { factions } from "../data/characters"
import { factionStyles } from "../data/factionStyles"
import HowToPlay from "../components/HowToPlay"
import Overlay from "../components/Overlay"
import { useGame } from "../game/GameContext"
import { MIN_FACTION_AMOUNT, MAX_FACTION_AMOUNT } from "../game/constants"
import './Home.css'

export default function Home() {

    const { selectedFactions, factionAmount, toggleFaction, changeFactionAmount, startRun } = useGame()
    const [showHowTo, setShowHowTo] = useState(false)

    const missing = factionAmount - selectedFactions.length
    const ready = missing === 0

    return (
        <>
            {showHowTo && (
                <Overlay onClose={() => setShowHowTo(false)}>
                    <HowToPlay />
                </Overlay>
            )}

            <div className="home">
                <h1 className="home-title ribbon">Raise your banners</h1>

                <div className="faction-amount panel-wood">
                    <span className="faction-amount-label">Factions to lead</span>
                    <button
                        className="forged forged--chip"
                        aria-label="One faction less"
                        disabled={factionAmount <= MIN_FACTION_AMOUNT}
                        onClick={() => changeFactionAmount(-1)}
                    >−</button>
                    <span className="faction-amount-count">
                        {selectedFactions.length} <span className="faction-amount-of">/</span> {factionAmount}
                    </span>
                    <button
                        className="forged forged--chip"
                        aria-label="One faction more"
                        disabled={factionAmount >= MAX_FACTION_AMOUNT}
                        onClick={() => changeFactionAmount(+1)}
                    >+</button>
                </div>

                <nav className="banners panel-moss" aria-label="Factions">
                    {factions.map(faction => {
                        const style = factionStyles[faction]
                        const selected = selectedFactions.includes(faction)
                        return (
                            <button
                                key={faction}
                                className={`banner ${selected ? "is-selected" : ""}`}
                                aria-pressed={selected}
                                onClick={() => toggleFaction(faction)}
                                style={{
                                    "--cloth-top": style.cloth[0],
                                    "--cloth-bottom": style.cloth[1],
                                    "--accent": style.accent,
                                    "--accent-text": style.accentText,
                                }}
                            >
                                <span className="banner-rod" aria-hidden="true" />
                                <span className="banner-edge">
                                    <span className="banner-cloth">
                                        <span
                                            className="banner-icon"
                                            aria-hidden="true"
                                            style={{ maskImage: `url("${style.icon}")`, WebkitMaskImage: `url("${style.icon}")` }}
                                        />
                                        <span className="banner-name">{faction}</span>
                                    </span>
                                </span>
                                {selected && (
                                    <span className="banner-check coin" aria-hidden="true">
                                        <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                                    </span>
                                )}
                            </button>
                        )
                    })}
                </nav>

                <div className="home-actions">
                    <button className="forged" onClick={() => setShowHowTo(true)}>How to play</button>
                    {/* Either the way out, or what is still missing: never both */}
                    {ready ? (
                        <NavLink to="/organiser" className="forged forged--blade" onClick={startRun}>
                            March out
                        </NavLink>
                    ) : (
                        <span className="home-hint">
                            Pick {missing} more {missing === 1 ? "faction" : "factions"} to march out
                        </span>
                    )}
                </div>
            </div>
        </>
    )
}
