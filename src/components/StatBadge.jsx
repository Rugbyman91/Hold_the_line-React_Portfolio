// Shaded heart (health) and shield (strength) drawn on the corners of a card.
// The gradients they use are defined once in <SvgDefs /> (rendered by Layout).
const SHAPES = {
    hp: {
        viewBox: "0 0 30 28",
        path: "M15 26 C5.5 19.5 2 14.5 2 9.2 2 5 5.2 2 9 2c2.7 0 4.8 1.5 6 3.7C16.2 3.5 18.3 2 21 2c3.8 0 7 3 7 7.2 0 5.3-3.5 10.3-13 16.8z",
        shine: "M6.5 7.2c0.9-1.5 2.4-2.1 3.8-1.7",
        fill: "url(#statShadeHp)",
        label: "Health",
    },
    strength: {
        viewBox: "0 0 28 30",
        path: "M14 2 L25.5 6 V13.5 C25.5 20.5 20.5 25.5 14 28 C7.5 25.5 2.5 20.5 2.5 13.5 V6 Z",
        shine: "M6.5 8.5 V13",
        fill: "url(#statShadeStrength)",
        label: "Strength",
    },
}

export default function StatBadge({ kind, value }) {
    const shape = SHAPES[kind]

    return (
        <span className={`stat-badge stat-badge--${kind}`} title={shape.label}>
            <svg viewBox={shape.viewBox} aria-hidden="true">
                <path d={shape.path} fill={shape.fill} stroke="#1a120c" strokeWidth="2" />
                <path d={shape.shine} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <span className="stat-badge-value">{value}</span>
        </span>
    )
}

export function SvgDefs() {
    return (
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id="statShadeHp" x1="0.2" y1="0" x2="0.8" y2="1">
                    <stop offset="0" stopColor="#e86a58" />
                    <stop offset="0.55" stopColor="#b8362a" />
                    <stop offset="1" stopColor="#7c1f17" />
                </linearGradient>
                <linearGradient id="statShadeStrength" x1="0.2" y1="0" x2="0.8" y2="1">
                    <stop offset="0" stopColor="#8fb0c8" />
                    <stop offset="0.55" stopColor="#4f7590" />
                    <stop offset="1" stopColor="#2c4558" />
                </linearGradient>
            </defs>
        </svg>
    )
}
