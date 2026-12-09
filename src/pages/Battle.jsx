import { useRef, useState } from 'react'
import { useBattle } from '../hooks/useBattle'
import Board from '../components/Board'
import Overlay from '../components/Overlay'
import BattleResult from '../components/BattleResult'
import CharacterDetail from '../components/CharacterDetail'
import './gameScreen.css'
import './Battle.css'
import { hordeName } from '../game/battle'

const SPEEDS = [
    { label: "1x", multiplier: 1 },
    { label: "2x", multiplier: 0.5 },
    { label: "3x", multiplier: 0.33 },
]

export default function Battle(){
    const boardRef = useRef(null)
    const { teams, result, wave, reward, enemyFactions, speed, setSpeed, paused, setPaused } = useBattle(boardRef)

    // The unit being looked at ({ index, source }). Looking at a unit pauses the battle;
    // it stays paused after closing, so you can look at more units before resuming.
    const [inspected, setInspected] = useState(null)
    const inspectedUnit = inspected && teams[inspected.source][inspected.index]

    function inspect(index, source) {
        setPaused(true)
        setInspected({ index, source })
    }

    return(
        <>
            {result && (
                <Overlay>
                    <BattleResult result={result} wave={wave} reward={reward} enemyFactions={enemyFactions} />
                </Overlay>
            )}

            {!result && inspectedUnit && (
                <Overlay onClose={() => setInspected(null)}>
                    <CharacterDetail unit={inspectedUnit} inBattle />
                </Overlay>
            )}

            <div className="character-container battle-container">
                <section className={`battle-field panel-moss ${paused ? "is-paused" : ""}`} ref={boardRef}>
                    <span className="ribbon ribbon--terracotta battle-ribbon battle-ribbon--enemy">{hordeName(enemyFactions)}</span>
                    <span className="ribbon ribbon--slate battle-ribbon battle-ribbon--team">Your army</span>

                    <div className="battle-controls">
                        <button
                            className={`forged forged--chip battle-pause ${paused ? "is-active" : ""}`}
                            aria-pressed={paused}
                            aria-label={paused ? "Resume battle" : "Pause battle"}
                            title={paused ? "Resume" : "Pause"}
                            onClick={() => setPaused(!paused)}
                        >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                {paused
                                    ? <path d="M7 4l13 8-13 8z" />
                                    : <path d="M6 4h4v16H6zM14 4h4v16h-4z" />}
                            </svg>
                        </button>

                        <div className="battle-speed" role="group" aria-label="Battle speed">
                            {SPEEDS.map(({ label, multiplier }) => (
                                <button
                                    key={label}
                                    className={`forged forged--chip ${speed === multiplier ? "is-active" : ""}`}
                                    aria-pressed={speed === multiplier}
                                    onClick={() => setSpeed(multiplier)}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <Board units={teams.enemy} source="enemy" mirrored onInspect={inspect} />

                    <div className="the-line" aria-live="polite">
                        <span className="ribbon">{paused ? "Paused · tap a unit" : "The line"}</span>
                    </div>

                    <Board units={teams.team} source="team" onInspect={inspect} />
                </section>
            </div>
        </>
    )
}
