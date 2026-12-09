import "./ReviveTorch.css"

// The extra-life torch: burns while the run's extra life is unused, goes out once it is spent
export default function ReviveTorch({ lit }) {
    const label = lit
        ? "Extra life: the torch burns. Your first lost battle sends you back to the market to try that wave again."
        : "Extra life: used, the torch is out. The next lost battle ends the run."

    return (
        <span className={`revive-torch ${lit ? "is-lit" : "is-out"}`} role="img" aria-label={label} title={label}>
            <svg viewBox="0 0 32 48" aria-hidden="true">
                {lit ? (
                    <g className="revive-torch-flame">
                        <path d="M16 2c5 6 9 10 9 16a9 9 0 0 1-18 0c0-4 2-6 4-9 0 3 1 5 3 6-1-5 0-9 2-13z" fill="#e8742c" />
                        <path d="M16 10c3 4 5 7 5 10a5 5 0 0 1-10 0c0-2 1-4 2-5 0 2 1 3 2 3 0-3 0-5 1-8z" fill="#f6c453" />
                    </g>
                ) : (
                    <path className="revive-torch-smoke" d="M16 22c-3-3 3-5 0-8s3-5 0-9" fill="none" stroke="#8b8478" strokeWidth="2" strokeLinecap="round" />
                )}
                <path d="M9 24h14l-2 5H11z" fill={lit ? "#b8862e" : "#6b5d4a"} stroke="#1a120c" strokeWidth="1.5" strokeLinejoin="round" />
                <path d="M12 29h8l-2 17h-4z" fill={lit ? "#7a4a26" : "#4a3a2a"} stroke="#1a120c" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            <span className="revive-torch-label">Extra Life</span>
        </span>
    )
}
