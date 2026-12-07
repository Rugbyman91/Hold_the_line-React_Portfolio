import { getCharacterById, getEvoCharacterById } from '../data/characters'
import { heroes, recipeNames } from "../data/heroes"
import { factionStyles } from '../data/factionStyles'
import { SKILLS, TOKENS, skillsOf } from '../game/skills/skills'
import { STATUSES, STACKING_STATUSES } from '../game/skills/statuses'
import { keywordsIn } from '../game/skills/keywords'
import KeywordText, { KeywordBoxes } from './KeywordText'
import StatusChip from './StatusChip'
import './CharacterDetail.css'

const MERGE_COUNT = 3 // copies needed to evolve (see checkUpgrade)

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)

// Summoned tokens have no art yet: their faction's icon on the faction's colours
function TokenPicture({ race }) {
    const style = factionStyles[race]
    return (
        <div className="detail-token-art" style={{ "--cloth-top": style.cloth[0], "--cloth-bottom": style.cloth[1] }}>
            <span style={{ background: style.accent, maskImage: `url("${style.icon}")`, WebkitMaskImage: `url("${style.icon}")` }} />
        </div>
    )
}

// Large foil card with the detail picture, and the unit's stats and skills next to it.
// Outside a battle a base unit also shows what it evolves into; during a battle (inBattle)
// it shows the unit as it is right now: current health, strength and statuses.
export default function CharacterDetail({ unit, inBattle = false }) {
    const token = unit.isToken ? TOKENS[unit.tokenId] : null
    const skillIds = token ? token.skills ?? [] : skillsOf(unit.id)
    const skills = skillIds.map(id => SKILLS[id])
    const skillText = skill => {
        if (unit.hard && skill.hardDescription) return skill.hardDescription
        return unit.evolved ? skill.evoDescription ?? skill.description : skill.description
    }
    const keywords = keywordsIn(...skills.flatMap(skill => [skillText(skill), !unit.evolved && skill.evoDescription]))

    const evolution = !inBattle && !token && !unit.evolved ? getEvoCharacterById(unit.id) : null
    const base = !inBattle && !token && unit.evolved && !unit.hero ? getCharacterById(unit.id) : null
    // A hero shows what it is forged from; an evolved ingredient the hero it is part of
    const recipe = unit.hero ? unit.recipe ?? heroes.find(h => h.id === unit.id)?.recipe ?? [] : []
    const partOf = !token && unit.evolved && !unit.hero ? heroes.find(h => h.recipe.includes(unit.id)) : null
    const statuses = inBattle && unit.status ? STATUSES.filter(status => unit.status[status.key] > 0) : []
    const hurt = inBattle && unit.maxHp && unit.hp < unit.maxHp

    return (
        <div className="character-detail" onClick={event => event.stopPropagation()}>
            <div className={`detail-card ${unit.evolved ? "is-evolved" : ""} ${unit.hero ? "is-hero" : ""}`}>
                <div className="detail-card-face">
                    <div className="detail-card-name">{unit.name}</div>
                    {token ? <TokenPicture race={unit.race} /> : <img src={unit.detailImage} alt={unit.name} />}
                    <div className="detail-card-sheen" aria-hidden="true" />
                </div>
            </div>

            <div className="detail-info">
                <span className="ribbon">{capitalize(unit.race)} · {token ? `Summoned ${token.kind}` : capitalize(unit.class)}{unit.hard && " · Hard"}</span>

                <dl className="detail-stats panel-wood">
                    <div>
                        <dt>Health</dt>
                        <dd className="detail-hp">{unit.hp}{hurt && <span className="detail-max"> / {unit.maxHp}</span>}</dd>
                    </div>
                    {unit.strength !== null && <div><dt>Strength</dt><dd className="detail-strength">{unit.strength}</dd></div>}
                    {!inBattle && <div><dt>Sells for</dt><dd className="detail-gold">{unit.sellValue} gold</dd></div>}
                </dl>

                {statuses.length > 0 && (
                    <div className="detail-statuses panel-slate">
                        {statuses.map(status => (
                            <span key={status.key} className="detail-status">
                                <StatusChip status={status} />
                                {status.label}
                                {STACKING_STATUSES.includes(status.key) && unit.status[status.key] > 1 && ` ×${unit.status[status.key]}`}
                            </span>
                        ))}
                    </div>
                )}

                {skills.map(skill => (
                    <div key={skill.name} className="detail-skill panel-wood">
                        <h3>{skill.name}</h3>
                        <p><KeywordText text={skillText(skill)} /></p>
                        {!unit.evolved && skill.evoDescription && (
                            <p className="detail-skill-evo"><strong>Evolved:</strong> <KeywordText text={skill.evoDescription} /></p>
                        )}
                    </div>
                ))}
                <KeywordBoxes keywords={keywords} />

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

                {unit.hero && recipe.length > 0 && (
                    <div className="detail-evolution panel-slate">
                        <div className="detail-recipe">
                            {recipe.map((id, i) => <img key={i} src={getEvoCharacterById(id)?.image} alt="" />)}
                        </div>
                        <p>Summoned from<br /><strong>{recipeNames({ recipe }).join(" + ")}</strong></p>
                    </div>
                )}
                {partOf && (
                    <div className="detail-evolution panel-slate">
                        <img src={partOf.image} alt="" />
                        <p>Part of the hero <strong>{partOf.name}</strong><br />{recipeNames(partOf).join(" + ")}</p>
                    </div>
                )}

                <p className="detail-hint">Tap anywhere or press Esc to close</p>
            </div>
        </div>
    )
}
