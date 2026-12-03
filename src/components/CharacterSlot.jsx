import StatBadge from './StatBadge'
import { factionStyles } from '../data/factionStyles'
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
const STATUS_MARKERS = [
    { key: "shield", label: "Shield", path: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" },
    { key: "poison", label: "Poison", path: "M12 3c3 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-6.5 6-11z" },
    { key: "stun", label: "Stunned", path: "M12 2l2.6 6.6L21 9.3l-5 4.4 1.6 6.8L12 17l-5.6 3.5L8 13.7 3 9.3l6.4-.7z" },
    { key: "taunt", label: "Taunt", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" },
    { key: "flying", label: "Flying", path: "M3 14c4-1 7-4 9-9 1 4 4 7 9 8-4 2-7 3-9 7-2-3-5-5-9-6z" },
    { key: "berserk", label: "Berserk", path: "M13 2L4 14h7l-1 8 9-12h-7z" },
]

function StatusChips({ status }) {
    const active = STATUS_MARKERS.filter(marker => status[marker.key] > 0)
    if (!active.length) return null

    return (
        <div className="card-statuses">
            {active.map(marker => (
                <span key={marker.key} className={`status-chip status-chip--${marker.key}`} title={marker.label}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={marker.path} /></svg>
                    {["shield", "poison", "berserk"].includes(marker.key) && status[marker.key] > 1 && (
                        <span className="status-chip-count">{status[marker.key]}</span>
                    )}
                </span>
            ))}
        </div>
    )
}

// One slot on a board, the bench or the shop.
// With onTap it is interactive (organiser): tappable/clickable, draggable and a drop target.
// Every slot carries data-index/data-source, used by the battle animations.
// A filled slot is a foil card: navy frame for normal units, gold for evolved ones;
// enemy cards get a terracotta name band.
export default function CharacterSlot({
    unit, index, source, showPrice = false, isSelected = false, socketIcon = false, onTap, onDragStart, onDrop,
}) {
    const interactive = Boolean(onTap)
    const className = [
        "character-slot",
        unit ? "is-filled" : "is-empty",
        unit && (unit.evolved ? "is-evolved" : "is-normal"),
        source === "enemy" && "is-enemy",
        interactive && "is-interactive",
        isSelected && "is-selected",
    ].filter(Boolean).join(" ")

    const interactiveProps = interactive && {
        role: "button",
        tabIndex: 0,
        "aria-pressed": isSelected,
        "aria-label": unit ? unit.name : `Empty ${source} slot`,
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
            onDrop(index, source)
        },
    }

    return (
        <div className={className} data-index={index} data-source={source} {...interactiveProps}>
            {unit ? (
                <div
                    className="card"
                    draggable={interactive}
                    onDragStart={interactive ? () => onDragStart(index, source) : undefined}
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
                    <StatBadge kind="strength" value={unit.strength} />
                </div>
            ) : socketIcon && (
                <svg className="socket-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
                </svg>
            )}
        </div>
    )
}
