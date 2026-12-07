import { useId, useState } from "react"
import { getEvoCharacterById } from "../data/characters"
import "./SummonHero.css"

// The "Summon hero" button next to the line-up, with a counter below it.
// It lights up as soon as every ingredient of a hero (evolved, on the board or the bench) is owned.
// Hovering, focusing or tapping it shows the recipes of all chosen factions, with a tick for every
// ingredient the player already has. progress = heroProgress(...) from heroes.js.
export default function SummonHero({ progress, onSummon }) {
    const [open, setOpen] = useState(false)
    const tooltipId = useId()

    const ready = progress.find(p => p.ready)
    const notOwned = progress.filter(p => !p.owned)
    const best = notOwned.reduce((top, p) => (p.have > (top?.have ?? -1) ? p : top), null)
    const total = best ? best.parts.length : 3

    function handleClick() {
        if (ready) onSummon(ready.hero)
        else setOpen(value => !value) // touch screens: tapping shows the recipes
    }

    return (
        <div
            className={`summon-hero ${open ? "is-open" : ""}`}
            onMouseLeave={() => setOpen(false)}
            onBlur={() => setOpen(false)}
        >
            <button
                className={`forged forged--blade summon-hero-button ${ready ? "is-ready" : ""}`}
                aria-disabled={!ready}
                aria-describedby={tooltipId}
                onClick={handleClick}
            >
                Summon hero
            </button>
            <span className="summon-hero-count" aria-hidden="true">
                {ready ? "Ready!" : `${best?.have ?? 0}/${total}`}
            </span>

            <div className="summon-hero-tooltip panel-wood" role="tooltip" id={tooltipId}>
                <p className="summon-hero-intro">
                    {ready ? `${ready.hero.name} can be summoned.` : "Own all 3 evolved units of a recipe (line-up or reserves)."}
                </p>
                {progress.map(({ hero, parts, have, owned }) => (
                    <div key={hero.id} className={`summon-hero-recipe ${owned ? "is-owned" : ""}`}>
                        <div className="summon-hero-name">
                            <img src={hero.image} alt="" />
                            <strong>{hero.name}</strong>
                            <span className="summon-hero-have">{owned ? "Summoned" : `${have}/${parts.length}`}</span>
                        </div>
                        <ul>
                            {hero.recipe.map((id, i) => {
                                const has = owned || Boolean(parts[i])
                                return (
                                    <li key={i} className={has ? "has" : ""}>
                                        <span className="summon-hero-tick" aria-hidden="true">{has ? "✓" : "○"}</span>
                                        {getEvoCharacterById(id).name}
                                        <span className="visually-hidden">{has ? " (owned)" : " (missing)"}</span>
                                    </li>
                                )
                            })}
                        </ul>
                    </div>
                ))}
            </div>
        </div>
    )
}
