import './CharacterDetail.css'

export default function CharacterDetail({ unit }) {
    return (
        <div
            className={`character-detail ${unit.evolved ? "evolved" : "normal"}`}
            onClick={event => event.stopPropagation()}
        >
            <h2>{unit.name}</h2>
            <img src={unit.detailImage} alt={unit.name} />
            <p>Class: {unit.class}</p>
        </div>
    )
}
