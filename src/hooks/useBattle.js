import { useEffect, useEffectEvent, useRef, useState } from "react"
import { useGame } from "../game/GameContext"
import { getWave } from "../data/waves"
import { createEnemyTeam, runBattle } from "../game/battle"
import { FINAL_WAVE } from "../game/constants"
import { animateAttack, animateHit } from "./battleAnimations"

const START_DELAY = 1500
const PAUSE_BETWEEN_TURNS = 1000

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// Runs one battle when the page opens and reports the result: "won", "lost" or "victory".
export function useBattle(boardRef) {
    const { team, enemyFaction, wave, winBattle } = useGame()

    // The battle is fought with the situation at the moment the page opens
    const [setup] = useState(() => {
        const currentWave = getWave(wave, enemyFaction)
        return {
            wave,
            reward: currentWave.gold,
            teams: { team, enemy: createEnemyTeam(currentWave) },
        }
    })
    const [teams, setTeams] = useState(setup.teams)
    const [result, setResult] = useState(null)
    const speed = useRef(1) // multiplier for all waits: 1 = normal, 0.5 = twice as fast

    const finishBattle = useEffectEvent(outcome => {
        if (outcome === "lose") {
            setResult("lost")
        } else if (setup.wave < FINAL_WAVE) {
            winBattle(setup.reward)
            setResult("won")
        } else {
            setResult("victory")
        }
    })

    useEffect(() => {
        let cancelled = false

        async function fight() {
            await sleep(START_DELAY)
            if (cancelled) return

            const outcome = await runBattle({
                teams: setup.teams,
                animate: async ({ side, attacker, defender, damage }) => {
                    await animateAttack(attacker, defender, side, boardRef, speed)
                    await animateHit(defender, side, damage, boardRef, speed)
                },
                onUpdate: setTeams,
                pause: () => sleep(PAUSE_BETWEEN_TURNS * speed.current),
                isCancelled: () => cancelled,
            })

            if (!cancelled) finishBattle(outcome)
        }

        fight()
        return () => {
            cancelled = true
        }
    }, [setup, boardRef])

    const [speedMultiplier, setSpeedMultiplier] = useState(1) // only for showing the active button

    function setSpeed(multiplier) {
        speed.current = multiplier
        setSpeedMultiplier(multiplier)
    }

    return {
        teams,
        result,
        wave: setup.wave,
        reward: setup.reward,
        enemyFaction,
        speed: speedMultiplier,
        setSpeed,
    }
}
