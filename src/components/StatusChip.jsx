// One battle status as a small round marker (on a card, or in the glossary)
export default function StatusChip({ status, count = 0 }) {
    return (
        <span className={`status-chip status-chip--${status.key}`} title={status.label}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={status.path} /></svg>
            {count > 1 && <span className="status-chip-count">{count}</span>}
        </span>
    )
}
