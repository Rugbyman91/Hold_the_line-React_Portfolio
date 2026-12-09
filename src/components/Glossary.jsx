import { useState } from "react"
import { baseCharacters, evolutionCharacters, factions } from "../data/characters"
import { heroes, recipeNames } from "../data/heroes"
import { factionStyles } from "../data/factionStyles"
import { SKILLS, TOKENS, characterSkills } from "../game/skills/skills"
import { STATUSES } from "../game/skills/statuses"
import { useGame } from "../game/GameContext"
import { isUnlocked, isSilver, usedCharacterIds, unitKey } from "../game/collection"
import CharacterSlot from "./CharacterSlot"
import CharacterDetail from "./CharacterDetail"
import StatusChip from "./StatusChip"
import Overlay from "./Overlay"
import KeywordText from "./KeywordText"
import "./Glossary.css"

const CHAPTERS = [
    { key: "units", label: "Units" },
    { key: "skills", label: "Skills" },
]

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)
const TRIGGERS = {
    battleStart: "Before battle",
    onTurn: "Every turn",
    onAttack: "On attack",
    onHit: "When hit",
    onKill: "On a kill",
    firstAllyDeath: "First ally falls",
    allyDeath: "When allies fall",
    ownDeath: "When it falls",
    belowHalf: "Below 50% health",
    quarterHpLost: "Per 25% health lost",
    attackModifier: "Attack bonus",
    allySummoned: "Ally summoned",
    allyAttack: "After an ally attacks",
}

// Every character that has skills of its own: the base units and the heroes
const skillOwners = [...baseCharacters, ...heroes]

const triggerLabel = skill => skill.triggerLabel ?? TRIGGERS[skill.trigger]

// Who has each skill: units (by name) and summoned tokens
const usersOfSkill = {}
const ownerIdsOfSkill = {} // the character ids (base/evolved or hero) that have the skill
for (const character of skillOwners) {
    for (const id of [].concat(characterSkills[character.id] ?? [])) {
        (usersOfSkill[id] ??= []).push(`${character.name} (${character.race})`);
        (ownerIdsOfSkill[id] ??= []).push(character.id)
    }
}
for (const token of Object.values(TOKENS)) {
    for (const id of token.skills ?? []) (usersOfSkill[id] ??= []).push(`${token.name} (summoned)`)
}

// Which skills summon each token
const summonedBy = {}
for (const [id, skill] of Object.entries(SKILLS)) {
    for (const action of skill.actions ?? []) {
        if (action.effect === "summon") (summonedBy[action.token] ??= []).push(id)
    }
}

// Which factions use each skill. A token's skill counts for the token's own race,
// or (for tokens that take their summoner's race) for the factions that summon it.
const factionsOfSkill = {}
for (const character of skillOwners) {
    for (const id of [].concat(characterSkills[character.id] ?? [])) {
        (factionsOfSkill[id] ??= new Set()).add(character.race)
    }
}
for (const [tokenId, token] of Object.entries(TOKENS)) {
    const races = token.race
        ? [token.race]
        : (summonedBy[tokenId] ?? []).flatMap(skillId => [...(factionsOfSkill[skillId] ?? [])])
    for (const id of token.skills ?? []) {
        for (const race of races) (factionsOfSkill[id] ??= new Set()).add(race)
    }
}

// One faction: that faction's own skill. Several factions (or none yet): a general skill.
const sortedSkills = Object.entries(SKILLS).sort(([, a], [, b]) => a.name.localeCompare(b.name))
const factionOf = id => (factionsOfSkill[id]?.size === 1 ? [...factionsOfSkill[id]][0] : null)
const generalSkills = sortedSkills.filter(([id]) => !factionOf(id))
const skillsOfFaction = faction => sortedSkills.filter(([id]) => factionOf(id) === faction)
const evolvedOf = Object.fromEntries(evolutionCharacters.map(c => [c.id, c]))
const allUnits = [...baseCharacters, ...evolutionCharacters, ...heroes]

// Locked or not (see collection.js): a skill unlocks with a unit that has it; a summoned unit's
// skill, and the summoned unit itself, with a skill that summons it
function unlockedSkills(collection) {
    if (collection.showAll) return null // null = everything
    const used = usedCharacterIds(collection)
    const unlocked = new Set(Object.keys(ownerIdsOfSkill).filter(id => ownerIdsOfSkill[id].some(owner => used.has(owner))))
    for (const [tokenId, token] of Object.entries(TOKENS)) {
        if ((summonedBy[tokenId] ?? []).some(id => unlocked.has(id))) for (const id of token.skills ?? []) unlocked.add(id)
    }
    return unlocked
}
const skillOpen = (unlocked, id) => unlocked === null || unlocked.has(id)
const tokenOpen = (unlocked, tokenId) => unlocked === null || (summonedBy[tokenId] ?? []).some(id => unlocked.has(id))

// The glossary: every unit (base + evolved, tap for details) and every skill, status and token.
export default function Glossary({ onClose }) {
    const [chapter, setChapter] = useState("units")
    const [detailUnit, setDetailUnit] = useState(null)
    const { collection, toggleShowAll } = useGame()
    const found = allUnits.filter(unit => collection.used.includes(unitKey(unit))).length

    return (
        <div className="glossary" role="dialog" aria-label="Glossary" onClick={event => event.stopPropagation()}>
            <header className="glossary-header">
                <h1>Glossary</h1>
                <div className="glossary-tabs" role="tablist">
                    {CHAPTERS.map(({ key, label }) => (
                        <button
                            key={key}
                            role="tab"
                            aria-selected={chapter === key}
                            className={`glossary-tab ${chapter === key ? "is-active" : ""}`}
                            onClick={() => setChapter(key)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <button className="forged forged--chip glossary-close" aria-label="Close the glossary" onClick={onClose}>×</button>
            </header>

            <div className="glossary-body">
                <div className="glossary-toolbar">
                    <span className="glossary-progress">{found} / {allUnits.length} units found</span>
                    <button
                        className={`forged forged--chip glossary-unlock ${collection.showAll ? "is-active" : ""}`}
                        aria-pressed={collection.showAll}
                        onClick={toggleShowAll}
                        title="Show every unit and skill, as if all were unlocked. Your progress is kept."
                    >
                        {collection.showAll ? "Showing all" : "Unlock all"}
                    </button>
                </div>
                {chapter === "units"
                    ? <UnitsChapter onSelect={setDetailUnit} collection={collection} />
                    : <SkillsChapter unlocked={unlockedSkills(collection)} />}
            </div>

            {/* Inside .glossary, so clicks on it never reach (and close) the glossary's own overlay */}
            {detailUnit && (
                <Overlay onClose={() => setDetailUnit(null)}>
                    <CharacterDetail unit={detailUnit} />
                </Overlay>
            )}
        </div>
    )
}

function FactionIcon({ faction }) {
    const style = factionStyles[faction]
    return (
        <span
            className="glossary-faction-icon"
            aria-hidden="true"
            style={{ background: style.accent, maskImage: `url("${style.icon}")`, WebkitMaskImage: `url("${style.icon}")` }}
        />
    )
}

// A glossary card: locked (dark, no details), silver (evolved, no run won with it yet) or open
function GlossaryCard({ unit, collection, onSelect }) {
    if (!isUnlocked(collection, unit)) {
        return (
            <div className="glossary-card is-locked" role="img" aria-label="Locked: use this unit in a run to unlock it">
                <CharacterSlot unit={unit} index={0} source="glossary" />
            </div>
        )
    }
    const silver = isSilver(collection, unit)
    return (
        <button
            className={`glossary-card ${silver ? "is-silver" : ""}`}
            aria-label={`${unit.name}: show details${silver ? " (win a run with it for its golden frame)" : ""}`}
            onClick={() => onSelect(unit)}
        >
            <CharacterSlot unit={unit} index={0} source="glossary" />
        </button>
    )
}

function UnitsChapter({ onSelect, collection }) {
    return (
        <>
            <p className="glossary-intro">
                Every unit and its evolved form, and each faction's hero: own its 3 evolved units to summon it.
                Tap a card to see it up close. Units unlock once they fight in a run; an evolved unit keeps a
                silver frame until you win a run with it.
            </p>
            {factions.map(faction => {
                const style = factionStyles[faction]
                return (
                    <section key={faction} className="glossary-faction">
                        <h2
                            className="glossary-faction-title"
                            style={{ "--cloth-top": style.cloth[0], "--cloth-bottom": style.cloth[1] }}
                        >
                            <FactionIcon faction={faction} />
                            {faction}
                        </h2>
                        <div className="glossary-units">
                            {baseCharacters.filter(c => c.race === faction).map(character => (
                                <div key={character.id} className="glossary-pair">
                                    <span className="glossary-pair-class">{capitalize(character.class)}</span>
                                    <div className="glossary-pair-cards">
                                        {[character, evolvedOf[character.id]].map(unit => (
                                            <GlossaryCard key={unit.name} unit={unit} collection={collection} onSelect={onSelect} />
                                        ))}
                                    </div>
                                </div>
                            ))}
                            {heroes.filter(hero => hero.race === faction).map(hero => (
                                <div key={hero.id} className="glossary-pair glossary-hero">
                                    <span className="glossary-pair-class">Hero</span>
                                    <div className="glossary-pair-cards">
                                        <GlossaryCard unit={hero} collection={collection} onSelect={onSelect} />
                                        <ul className="glossary-hero-recipe" aria-label={`Recipe for ${hero.name}`}>
                                            {recipeNames(hero).map((name, i) => <li key={i}>{name}</li>)}
                                        </ul>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )
            })}
        </>
    )
}

function SkillCards({ skills, unlocked }) {
    return (
        <div className="glossary-skills">
            {skills.map(([id, skill]) => (
                <article
                    key={id}
                    className={`glossary-skill ${skillOpen(unlocked, id) ? "" : "is-locked"}`}
                    aria-hidden={!skillOpen(unlocked, id) || undefined}
                >
                    <header>
                        <h3>{skill.name}</h3>
                        <span className="glossary-trigger">{triggerLabel(skill)}</span>
                    </header>
                    <p><KeywordText text={skill.description} explain /></p>
                    {skill.evoDescription && skill.evoDescription !== skill.description && (
                        <p className="glossary-evo"><strong>Evolved:</strong> <KeywordText text={skill.evoDescription} explain /></p>
                    )}
                    {skill.hardDescription && (
                        <p className="glossary-evo"><strong>Enemy hero on hard:</strong> <KeywordText text={skill.hardDescription} explain /></p>
                    )}
                    <p className="glossary-users">
                        {usersOfSkill[id] ? usersOfSkill[id].join(" · ") : "No unit has this skill yet."}
                    </p>
                </article>
            ))}
        </div>
    )
}

function SkillsChapter({ unlocked }) {
    return (
        <>
            <p className="glossary-intro">
                Skills shared by several factions come first, then the skills that belong to one faction.
                Statuses and summoned units are explained at the bottom. A skill unlocks with a unit that has it.
            </p>

            <section className="glossary-section">
                <h2 className="ribbon">General skills</h2>
                <SkillCards skills={generalSkills} unlocked={unlocked} />
            </section>

            {factions.map(faction => {
                const skills = skillsOfFaction(faction)
                if (!skills.length) return null
                const style = factionStyles[faction]
                return (
                    <section key={faction} className="glossary-section">
                        <h2
                            className="glossary-faction-title"
                            style={{ "--cloth-top": style.cloth[0], "--cloth-bottom": style.cloth[1] }}
                        >
                            <FactionIcon faction={faction} />
                            {faction}
                        </h2>
                        <SkillCards skills={skills} unlocked={unlocked} />
                    </section>
                )
            })}

            <section className="glossary-section">
                <h2 className="ribbon">Statuses</h2>
                <div className="glossary-statuses">
                    {STATUSES.map(status => (
                        <div key={status.key} className="glossary-status">
                            <StatusChip status={status} />
                            <div>
                                <h3>{status.label}</h3>
                                <p>{status.description}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <section className="glossary-section">
                <h2 className="ribbon">Summoned units</h2>
                <div className="glossary-tokens">
                    {Object.entries(TOKENS).map(([id, token]) => (
                        <div
                            key={id}
                            className={`glossary-token ${tokenOpen(unlocked, id) ? "" : "is-locked"}`}
                            aria-hidden={!tokenOpen(unlocked, id) || undefined}
                        >
                            <h3>{token.name}</h3>
                            <p className="glossary-token-stats">
                                {capitalize(token.kind)} · <span className="detail-hp">{token.value} hp</span>
                                {token.kind === "minion" && <> = <span className="detail-strength">str</span></>}
                                {" "}(evolved {token.value * 2})
                            </p>
                            <p>{token.race ? `Always ${token.race}.` : "Takes the race of its summoner."}
                                {token.skills ? ` Skill: ${token.skills.map(s => SKILLS[s].name).join(", ")}.` : ""}</p>
                            <p className="glossary-users">Summoned by {summonedBy[id]?.map(skillId => SKILLS[skillId].name).join(", ")}</p>
                        </div>
                    ))}
                </div>
            </section>
        </>
    )
}
