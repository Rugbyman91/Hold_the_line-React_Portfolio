import CharacterSlot from "./CharacterSlot"
import { ROW_SIZE, TEAM_SIZE } from "../game/constants"
import './Board.css'

const allIndexes = Array.from({ length: TEAM_SIZE }, (_, index) => index)
const FRONTROW_FIRST = allIndexes
const BACKROW_FIRST = [...allIndexes.slice(ROW_SIZE), ...allIndexes.slice(0, ROW_SIZE)]

// A team in formation: frontrow (0-3) on top, backrow (4-7) below.
// `mirrored` flips that for the enemy, so both frontrows face each other.
// `selected` is the { index, source } of the selected unit, if any.
export default function Board({ units, source, mirrored = false, selected = null, ...slotProps }) {
    const order = mirrored ? BACKROW_FIRST : FRONTROW_FIRST

    return (
        <div className="player-board">
            <div className="character-board">
                {order.map(index => (
                    <CharacterSlot
                        key={index}
                        unit={units[index]}
                        index={index}
                        source={source}
                        isSelected={selected?.source === source && selected.index === index}
                        {...slotProps}
                    />
                ))}
            </div>
        </div>
    )
}
