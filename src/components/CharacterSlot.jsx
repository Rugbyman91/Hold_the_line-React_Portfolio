import StatBadge from './StatBadge'
import './CharacterSlot.css'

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
                        <img src={unit.image} alt={unit.name} draggable={false} />
                        <div className="card-sheen" aria-hidden="true" />
                    </div>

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
