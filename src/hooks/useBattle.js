import { useEffect, useEffectEvent, useRef, useState } from "react"
import { useGame } from "../game/GameContext"
import { getWave, waveReward, waveGold } from "../data/waves"
import { createEnemyTeam, runBattle, rowOrder } from "../game/battle"
import { FINAL_WAVE } from "../game/constants"
import { playEvent } from "./battleAnimations"

const START_DELAY = 1500
const PAUSE_BETWEEN_TURNS = 1000

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// Runs one battle when the page opens and reports the result: "won", "revived" (the first loss
// of the run: back to the market for the same wave), "lost" or "victory".
export function useBattle(boardRef) {
    const {
        team, enemyFactions, wave, blueprint, winBattle, revive, reviveUsed, battleSpeed, setBattleSpeed, recordUsed, recordWin,
    } = useGame()

    // The battle is fought with the situation at the moment the page opens
    const [setup] = useState(() => {
        // with 2 enemy factions, which one stands in front is drawn anew every wave
        const currentWave = getWave(wave, rowOrder(enemyFactions), blueprint)
        return {
            wave,
            reward: waveReward(wave, blueprint), // the next wave's gold
            reviveGold: waveGold(blueprint)[wave - 1], // the previous wave's reward (wave 1: the starting gold)
            canRevive: !reviveUsed,
            teams: { team, enemy: createEnemyTeam(currentWave) },
        }
    })
    const [teams, setTeams] = useState(setup.teams)
    const [result, setResult] = useState(null)
    // multiplier for all waits: 1 = normal, 0.5 = twice as fast. Starts at the speed chosen last time.
    const speed = useRef(battleSpeed)

    // Pausing: the battle loop waits at the next step until it is resumed
    const [paused, setPausedState] = useState(false)
    const pausedRef = useRef(false)
    const resumeWaiters = useRef([])

    function setPaused(value) {
        pausedRef.current = value
        setPausedState(value)
        if (!value) {
            resumeWaiters.current.forEach(resume => resume())
            resumeWaiters.current = []
        }
    }

    const finishBattle = useEffectEvent(outcome => {
        if (outcome === "lose" && setup.canRevive) {
            revive(setup.reviveGold)
            setResult("revived")
        } else if (outcome === "lose") {
            setResult("lost")
        } else if (setup.wave < FINAL_WAVE) {
            winBattle(setup.reward)
            setResult("won")
        } else {
            recordWin(setup.teams.team) // the line-up of the won run: evolved units lose their silver frame
            setResult("victory")
        }
    })

    // Every unit that goes into battle is unlocked in the glossary
    const unlockLineUp = useEffectEvent(() => recordUsed(setup.teams.team))
    useEffect(() => unlockLineUp(), [setup])

    useEffect(() => {
        let cancelled = false
        const waiters = resumeWaiters.current

        const untilResumed = () => (pausedRef.current
            ? new Promise(resume => resumeWaiters.current.push(resume))
            : Promise.resolve())

        async function fight() {
            await sleep(START_DELAY)
            await untilResumed()
            if (cancelled) return

            const outcome = await runBattle({
                teams: setup.teams,
                animate: async events => {
                    for (const event of events) {
                        await untilResumed()
                        if (cancelled) return
                        await playEvent(event, boardRef, speed)
                    }
                },
                onUpdate: setTeams,
                pause: async () => {
                    await sleep(PAUSE_BETWEEN_TURNS * speed.current)
                    await untilResumed()
                },
                isCancelled: () => cancelled,
            })

            if (!cancelled) finishBattle(outcome)
        }

        fight()
        return () => {
            cancelled = true
            // let a paused battle loop run out, so it notices it was cancelled
            waiters.forEach(resume => resume())
        }
    }, [setup, boardRef])

    // The ref is what the running battle reads; the game keeps the choice for the next battles
    function setSpeed(multiplier) {
        speed.current = multiplier
        setBattleSpeed(multiplier)
    }

    return {
        teams,
        result,
        wave: setup.wave,
        reward: result === "revived" ? setup.reviveGold : setup.reward,
        enemyFactions,
        speed: battleSpeed,
        setSpeed,
        paused,
        setPaused,
    }
}
