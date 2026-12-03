import { useRef } from 'react'
import { useBattle } from '../hooks/useBattle'
import Board from '../components/Board'
import Overlay from '../components/Overlay'
import BattleResult from '../components/BattleResult'
import './gameScreen.css'
import './Battle.css'

const SPEEDS = [
    { label: "1x", multiplier: 1 },
    { label: "2x", multiplier: 0.5 },
    { label: "3x", multiplier: 0.33 },
]

export default function Battle(){
    const boardRef = useRef(null)
    const { teams, result, wave, reward, enemyFaction, speed, setSpeed } = useBattle(boardRef)

    return(
        <>
            {result && (
                <Overlay>
                    <BattleResult result={result} wave={wave} reward={reward} enemyFaction={enemyFaction} />
                </Overlay>
            )}

            <div className="character-container battle-container">
                <section className="battle-field panel-moss" ref={boardRef}>
                    <span className="ribbon ribbon--terracotta battle-ribbon battle-ribbon--enemy">{enemyFaction} horde</span>
                    <span className="ribbon ribbon--slate battle-ribbon battle-ribbon--team">Your army</span>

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

                    <Board units={teams.enemy} source="enemy" mirrored />

                    <div className="the-line" aria-hidden="true">
                        <span className="ribbon">The line</span>
                    </div>

                    <Board units={teams.team} source="team" />
                </section>
            </div>
        </>
    )
}
