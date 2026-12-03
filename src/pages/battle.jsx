import React from 'react';
import { createBattleSlots } from '../components/Functions/Functions'
import { FINAL_WAVE } from '../game/constants'
import { useGame } from '../game/GameContext'
import { getWave } from '../Data/waveManager.js'
import { battleMechanics, createEnemyTeam, createBattleTeam } from '../components/Functions/BattleFunctions.jsx';
import { animateAttack, animateHit } from '../components/Functions/BattleAnimations.jsx'
import Lost from "../components/Lose.jsx"
import Won from "../components/Win.jsx"
import Victory from "../components/Victory.jsx"

export default function Battle(){
    
    const { team, enemyFaction, wave, winBattle } = useGame()
    const currentWave = getWave(wave, enemyFaction)
    const battleBoardRef = React.useRef(null)
    const [battleTeam, setBattleTeam] = React.useState(() => createBattleTeam(team))
    const [enemyTeam, setEnemyTeam] = React.useState(() => {
        return createEnemyTeam(currentWave)
    })
    const [lost, setLost] = React.useState(false)
    const [won, setWon] = React.useState(false)
    const [victorious, setVictorious] = React.useState(false)

    const battleSpeed = React.useRef(1)
    
    function changeSpeed(speed) {
        battleSpeed.current = speed
    }

    React.useEffect(() => {

        let cancelled = false
        const sleep = ms => new Promise(r => setTimeout(r, ms))

        async function startBattle() {
            await sleep(1500)
            if (cancelled) return

            const result = await battleMechanics(
                battleTeam,
                enemyTeam,
                setBattleTeam,
                setEnemyTeam,
                animateAttack,
                animateHit,
                battleBoardRef,
                battleSpeed,
                () => cancelled
            )
            if (cancelled) return

            if (result === "lose") {
                setLost(true);
                return
            }

            if (result === "win" && wave < FINAL_WAVE) {
                winBattle(currentWave.gold)
                setWon(true)
                return
            }

            if (result === "win" && wave === FINAL_WAVE) {
                setVictorious(true)
                return
            }
        }

        startBattle()
        return () => {
            cancelled = true
        }
    }, [])

    return(
        <>
            {
                lost && <div className='overlay'>
                    <Lost />
                </div>
            }{
                won && <div className='overlay'>
                    <Won />
                </div>
            }{
                victorious && <div className='overlay'>
                    <Victory />
                </div>
            }
            <h1>Battle Page</h1>

            <div className="character-container" ref={battleBoardRef}>
                <h2>Wave: {wave}</h2>

                {/* ENEMY: backline eerst, daarna frontline */}
                <div className="player-board">
                    <div className="character-board">
                        {createBattleSlots(
                            8,
                            [
                                ...enemyTeam.slice(4, 8),
                                ...enemyTeam.slice(0, 4)
                            ],
                            "enemy",
                            [4, 5, 6, 7, 0, 1, 2, 3]
                        )}
                    </div>
                </div>

                {/* PLAYER: normale volgorde */}
                <div className="player-board">
                    <div className="character-board">
                        {createBattleSlots(
                            8,
                            battleTeam,
                            "team",
                            [0, 1, 2, 3, 4, 5, 6, 7]
                        )}
                    </div>
                </div>
                <div className='battle-speed'>
                    <button onClick={() => changeSpeed(1)}>1x</button>
                    <button onClick={() => changeSpeed(0.5)}>2x</button>
                    <button onClick={() => changeSpeed(0.33)}>3x</button>
                </div>
            </div>
        </>
    )
}