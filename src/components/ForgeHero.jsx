import { getEvoCharacterById } from "../data/characters"
import { recipeNames } from "../data/heroes"
import { SKILLS, skillsOf } from "../game/skills/skills"
import KeywordText from "./KeywordText"
import "./ForgeHero.css"

// Confirmation before summoning a hero from its 3 evolved ingredients (see SummonHero).
// onForge merges them, onLater closes it.
export default function ForgeHero({ hero, onForge, onLater }) {
    const skills = skillsOf(hero.id).map(id => SKILLS[id])

    return (
        <div className="forge-hero panel-wood" role="dialog" aria-labelledby="forge-hero-title" onClick={event => event.stopPropagation()}>
            <h2 id="forge-hero-title" className="ribbon ribbon--gold">Summon a hero</h2>

            <div className="forge-hero-recipe" aria-label={recipeNames(hero).join(" + ")}>
                {hero.recipe.map((id, i) => (
                    <span key={i} className="forge-hero-part">
                        <img src={getEvoCharacterById(id).image} alt="" />
                        <span>{getEvoCharacterById(id).name}</span>
                    </span>
                ))}
                <span className="forge-hero-arrow" aria-hidden="true">→</span>
                <span className="forge-hero-part forge-hero-result">
                    <img src={hero.image} alt="" />
                    <span>{hero.name}</span>
                </span>
            </div>

            <p className="forge-hero-stats">
                <span>Health <strong>{hero.hp}</strong></span>
                <span>Strength <strong>{hero.strength}</strong></span>
            </p>
            <ul className="forge-hero-skills">
                {skills.map(skill => (
                    <li key={skill.name}><strong>{skill.name}:</strong> <KeywordText text={skill.description} /></li>
                ))}
            </ul>
            <p className="forge-hero-note">The hero takes the place of the first of the three (line-up before reserves). One of each hero per army.</p>

            <div className="forge-hero-actions">
                <button className="forged forged--blade" onClick={onForge} autoFocus>Summon {hero.name}</button>
                <button className="forged forged--chip forge-hero-later" onClick={onLater}>Cancel</button>
            </div>
        </div>
    )
}
