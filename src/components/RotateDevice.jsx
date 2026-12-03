import './RotateDevice.css'

// Covers the game on phones held upright (shown by CSS only: see .rotate-device).
// The game is designed for landscape; on iOS this is the only way to "force" it.
export default function RotateDevice() {
    return (
        <div className="rotate-device" role="alert">
            <svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">
                <rect x="14" y="20" width="36" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />
                <circle cx="44" cy="32" r="2" fill="currentColor" />
                <path d="M20 12 a16 16 0 0 1 22 -2" fill="none" stroke="currentColor" strokeWidth="3" />
                <path d="M42 4 l1 7 -7 1" fill="none" stroke="currentColor" strokeWidth="3" />
            </svg>
            <p>Rotate your device to play</p>
        </div>
    )
}
