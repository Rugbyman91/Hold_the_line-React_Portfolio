import { useState } from "react"
import { getCharacterById } from "../data/characters"
import { MAX_TIER, EVOLUTION_REWARD_GOLD } from "../game/constants"
import CharacterSlot from "./CharacterSlot"
import "./EvolutionReward.css"

// Every unit name takes an -s, except Rifleman -> Riflemen
const plural = name => (name.endsWith("man") ? `${name.slice(0, -3)}men` : `${name}s`)

// The choice after 3 copies evolved: one of the options for free, or the gold.
// The player has to choose (no closing with a click or Escape). evolvesWith(character) tells
// whether an option would evolve 2 copies the player already has (golden glow).
export default function EvolutionReward({ reward, evolvesWith, onChoose, onGold }) {
    const [chosen, setChosen] = useState(null)

    // A new reward (an option that evolved again) starts without a choice
    const [shownFor, setShownFor] = useState(reward)
    if (shownFor !== reward) {
        setShownFor(reward)
        setChosen(null)
    }

    const { evolved, options } = reward
    const base = getCharacterById(evolved.id) // evolved characters carry no tier
    const what = base.tier < MAX_TIER ? `a tier ${base.tier + 1} unit` : "a hero ingredient"

    return (
        <div className="evolution-reward" role="dialog" aria-modal="true" aria-labelledby="evolution-reward-title" aria-describedby="evolution-reward-text">
            <h2 id="evolution-reward-title" className="evolution-reward-banner">Evolution Reward</h2>
            <p id="evolution-reward-text" className="evolution-reward-text">
                3 {plural(base.name)} evolved into {evolved.name}. Pick {what} for free, or take the gold.
            </p>

            <div className="evolution-reward-options">
                {options.map((unit, index) => (
                    <div key={index} className={`evolution-reward-option${chosen === null ? "" : chosen === index ? " is-chosen" : " is-passed"}`}>
                        <CharacterSlot
                            unit={unit}
                            index={index}
                            source="reward"
                            isSelected={chosen === index}
                            evolveReady={evolvesWith(unit)}
                            draggable={false}
                            onTap={setChosen}
                        />
                    </div>
                ))}
            </div>

            <div className="evolution-reward-actions">
                <button className="forged forged--blade" disabled={chosen === null} onClick={() => onChoose(chosen)}>
                    {chosen === null ? "Choose" : "Confirm"}
                </button>
                <button className="forged forged--red" onClick={onGold}>
                    +<span className="coin">{EVOLUTION_REWARD_GOLD}</span> gold
                </button>
            </div>
        </div>
    )
}
