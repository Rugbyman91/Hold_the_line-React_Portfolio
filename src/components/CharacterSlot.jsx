import StatBadge from './StatBadge'
import StatusChip from './StatusChip'
import { factionStyles } from '../data/factionStyles'
import { STATUSES, STACKING_STATUSES } from '../game/skills/statuses'
import './CharacterSlot.css'

// Summoned tokens have no art yet: their faction's icon on the faction's colours
function TokenArt({ race, name }) {
    const style = factionStyles[race]
    if (!style) return <div className="token-art" role="img" aria-label={name} />

    return (
        <div
            className="token-art"
            role="img"
            aria-label={name}
            style={{ "--token-cloth-top": style.cloth[0], "--token-cloth-bottom": style.cloth[1] }}
        >
            <span
                className="token-art-icon"
                style={{
                    background: style.accent,
                    maskImage: `url("${style.icon}")`,
                    WebkitMaskImage: `url("${style.icon}")`,
                }}
            />
        </div>
    )
}

// Battle statuses as small markers on the card (only set during a battle)
function StatusChips({ status }) {
    const active = STATUSES.filter(marker => status[marker.key] > 0)
    if (!active.length) return null

    return (
        <div className="card-statuses">
            {active.map(marker => (
                <StatusChip
                    key={marker.key}
                    status={marker}
                    count={STACKING_STATUSES.includes(marker.key) ? status[marker.key] : 0}
                />
            ))}
        </div>
    )
}

// One slot on a board, the bench or the shop.
// With onTap it is interactive (organiser): tappable/clickable, draggable and a drop target.
// Every slot carries data-index/data-source, used by the battle animations.
// A filled slot is a foil card: navy frame for normal units, gold for evolved ones, crimson for heroes;
// enemy cards get a terracotta name band.
// With onInspect (battle) a filled slot can only be tapped, to look at the unit.
// evolveReady: the player has 2 copies already, so this one would evolve them (a golden glow).
// draggable: false for cards that can only be tapped (the evolution reward).
export default function CharacterSlot({
    unit, index, source, showPrice = false, isSelected = false, socketIcon = false, evolveReady = false, draggable = true,
    onTap, onDragStart, onDrop, onInspect,
}) {
    const interactive = Boolean(onTap)
    const inspectable = !interactive && Boolean(onInspect) && Boolean(unit)
    const className = [
        "character-slot",
        unit ? "is-filled" : "is-empty",
        unit && (unit.evolved ? "is-evolved" : "is-normal"),
        unit?.hero && "is-hero",
        source === "enemy" && "is-enemy",
        (interactive || inspectable) && "is-interactive",
        isSelected && "is-selected",
        unit && evolveReady && "is-evolve-ready",
    ].filter(Boolean).join(" ")
    const label = unit && `${unit.name}${evolveReady ? " (evolves your 2 copies)" : ""}`

    const inspectProps = inspectable && {
        role: "button",
        tabIndex: 0,
        "aria-label": `Inspect ${unit.name}`,
        onClick: () => onInspect(index, source),
        onKeyDown: event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                onInspect(index, source)
            }
        },
    }

    const interactiveProps = interactive ? {
        role: "button",
        tabIndex: 0,
        "aria-pressed": isSelected,
        "aria-label": unit ? label : `Empty ${source} slot`,
        onClick: () => onTap(index, source),
        onKeyDown: event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                onTap(index, source)
            }
        },
        onDragOver: event => event.preventDefault(),
        onDrop: event => {
            // Don't let the drop bubble up to the shop row (it would be handled twice)
            event.stopPropagation()
            onDrop?.(index, source)
        },
    } : inspectProps

    return (
        <div className={className} data-index={index} data-source={source} {...interactiveProps}>
            {unit ? (
                <div
                    className="card"
                    draggable={interactive && draggable}
                    onDragStart={interactive && draggable ? () => onDragStart(index, source) : undefined}
                >
                    <div className="card-face">
                        <div className="card-name">{unit.name}</div>
                        {unit.isToken
                            ? <TokenArt race={unit.race} name={unit.name} />
                            : <img src={unit.image} alt={unit.name} draggable={false} />}
                        <div className="card-sheen" aria-hidden="true" />
                    </div>

                    {unit.status && <StatusChips status={unit.status} />}

                    <StatBadge kind="hp" value={unit.hp} />
                    {showPrice && <span className="card-price coin" title="Price">{unit.price}</span>}
                    {unit.strength !== null && <StatBadge kind="strength" value={unit.strength} />}
                </div>
            ) : socketIcon && (
                <svg className="socket-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
                </svg>
            )}
        </div>
    )
}
