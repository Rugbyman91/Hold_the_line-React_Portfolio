import { getCharacterById, getEvoCharacterById } from '../data/characters'
import { SKILLS, skillsOf } from '../game/skills/skills'
import './CharacterDetail.css'

const MERGE_COUNT = 3 // copies needed to evolve (see checkUpgrade)

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)

// Large foil card with the detail picture, and the unit's stats next to it.
// A base unit also shows what it evolves into.
export default function CharacterDetail({ unit }) {
    const evolution = unit.evolved ? null : getEvoCharacterById(unit.id)
    const base = unit.evolved ? getCharacterById(unit.id) : null
    const skills = skillsOf(unit.id).map(id => SKILLS[id])

    return (
        <div className="character-detail" onClick={event => event.stopPropagation()}>
            <div className={`detail-card ${unit.evolved ? "is-evolved" : ""}`}>
                <div className="detail-card-face">
                    <div className="detail-card-name">{unit.name}</div>
                    <img src={unit.detailImage} alt={unit.name} />
                    <div className="detail-card-sheen" aria-hidden="true" />
                </div>
            </div>

            <div className="detail-info">
                <span className="ribbon">{capitalize(unit.race)} · {capitalize(unit.class)}</span>

                <dl className="detail-stats panel-wood">
                    <div><dt>Health</dt><dd className="detail-hp">{unit.hp}</dd></div>
                    <div><dt>Strength</dt><dd className="detail-strength">{unit.strength}</dd></div>
                    <div><dt>Sells for</dt><dd className="detail-gold">{unit.sellValue} gold</dd></div>
                </dl>

                {skills.map(skill => (
                    <div key={skill.name} className="detail-skill panel-wood">
                        <h3>{skill.name}</h3>
                        <p>{unit.evolved ? skill.evoDescription ?? skill.description : skill.description}</p>
                        {!unit.evolved && skill.evoDescription && (
                            <p className="detail-skill-evo"><strong>Evolved:</strong> {skill.evoDescription}</p>
                        )}
                    </div>
                ))}

                {evolution && (
                    <div className="detail-evolution panel-slate">
                        <img src={evolution.image} alt="" />
                        <p>{MERGE_COUNT} {unit.name}s evolve into<br /><strong>{evolution.name}</strong></p>
                    </div>
                )}
                {base && (
                    <div className="detail-evolution panel-slate">
                        <img src={base.image} alt="" />
                        <p>Evolved from {MERGE_COUNT} <strong>{base.name}s</strong></p>
                    </div>
                )}

                <p className="detail-hint">Tap anywhere or press Esc to close</p>
            </div>
        </div>
    )
}
