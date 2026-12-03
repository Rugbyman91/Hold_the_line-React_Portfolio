// One slot on a board, the bench or the shop.
// With onDrop it is interactive (organiser): draggable, a drop target and clickable.
// Without it, it only shows the unit (battle) and carries data-index/data-source for the animations.
export default function CharacterSlot({ unit, index, source, showPrice = false, onDragStart, onDrop, onSelect }) {
    const interactive = Boolean(onDrop)
    const className = `character-slot ${unit ? (unit.evolved ? "evolved" : "normal") : ""}`

    const content = unit && (
        <>
            <h4>{unit.name}</h4>

            <div
                className="card"
                draggable={interactive}
                onDragStart={interactive ? () => onDragStart(index, source) : undefined}
                onClick={onSelect ? () => onSelect(unit) : undefined}
            >
                <img src={unit.image} alt={unit.name} />
            </div>

            <div className="card-details">
                <span className="hp">{unit.hp}</span>
                {showPrice && <span className="gold">{unit.price}</span>}
                <span className="strength">{unit.strength}</span>
            </div>
        </>
    )

    if (!interactive) {
        return (
            <div className={className} data-index={index} data-source={source}>
                {content}
            </div>
        )
    }

    return (
        <div
            className={className}
            onDragOver={event => event.preventDefault()}
            onDrop={event => {
                // Don't let the drop bubble up to the shop container (it would be handled twice)
                event.stopPropagation()
                onDrop(index, source)
            }}
        >
            {/* The extra wrapper keeps the organiser layout as it was; revisit in the CSS phase */}
            {content && <div>{content}</div>}
        </div>
    )
}
