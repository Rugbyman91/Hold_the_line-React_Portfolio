import { useRef } from 'react'
import { useBattle } from '../hooks/useBattle'
import Board from '../components/Board'
import Overlay from '../components/Overlay'
import BattleResult from '../components/BattleResult'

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
            <h1>Battle Page</h1>

            <div className="character-container" ref={boardRef}>
                <h2>Wave: {wave}</h2>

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
