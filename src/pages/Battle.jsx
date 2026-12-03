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
    const { teams, result, wave, setSpeed } = useBattle(boardRef)

    return(
        <>
            {result && (
                <Overlay>
                    <BattleResult result={result} />
                </Overlay>
            )}

            <div className="character-container battle-container" ref={boardRef}>
                <h2 className="wave-label">Wave: {wave}</h2>

                <Board units={teams.enemy} source="enemy" mirrored />
                <Board units={teams.team} source="team" />

                <div className='battle-speed'>
                    {SPEEDS.map(({ label, multiplier }) => (
                        <button key={label} onClick={() => setSpeed(multiplier)}>{label}</button>
                    ))}
                </div>
            </div>
        </>
    )
}
