import './CharacterSlot.css'

// One slot on a board, the bench or the shop.
// With onTap it is interactive (organiser): tappable/clickable, draggable and a drop target.
// Every slot carries data-index/data-source, used by the battle animations.
export default function CharacterSlot({
    unit, index, source, showPrice = false, isSelected = false, onTap, onDragStart, onDrop,
}) {
    const interactive = Boolean(onTap)
    const className = [
        "character-slot",
        unit && (unit.evolved ? "evolved" : "normal"),
        interactive && "interactive",
        isSelected && "selected",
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
            {unit && (
                <>
                    <h4>{unit.name}</h4>

                    <div
                        className="card"
                        draggable={interactive}
                        onDragStart={interactive ? () => onDragStart(index, source) : undefined}
                    >
                        <img src={unit.image} alt={unit.name} draggable={false} />

                        {/* Stats sit on top of the picture: hp bottom-left, strength bottom-right */}
                        <div className="card-details">
                            <span className="hp" title="Health">{unit.hp}</span>
                            {showPrice && <span className="gold" title="Price">{unit.price}</span>}
                            <span className="strength" title="Strength">{unit.strength}</span>
                        </div>
                    </div>
                </>
            )}
        </div>
    )
}
