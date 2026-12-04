import { useEffect, useEffectEvent } from "react"
import './Overlay.css'

// Overlays that are open right now, in the order they opened: Escape only closes the top one
// (e.g. a card's detail screen opened from inside the glossary).
const openOverlays = []

// Dark full-screen layer above the page. With onClose, a click or Escape closes it.
// Content that should not close on click stops the click itself (see CharacterDetail).
export default function Overlay({ onClose, children }) {
    const close = useEffectEvent(() => onClose?.())

    useEffect(() => {
        const overlay = {}
        openOverlays.push(overlay)

        function handleKeyDown(event) {
            if (event.key === "Escape" && openOverlays.at(-1) === overlay) close()
        }

        window.addEventListener("keydown", handleKeyDown)
        return () => {
            window.removeEventListener("keydown", handleKeyDown)
            openOverlays.splice(openOverlays.indexOf(overlay), 1)
        }
    }, [])

    return (
        <div className="overlay" onClick={onClose}>
            {children}
        </div>
    )
}
