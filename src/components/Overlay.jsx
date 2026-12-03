import { useEffect } from "react"
import './Overlay.css'

// Dark full-screen layer above the page. With onClose, a click or Escape closes it.
// Content that should not close on click stops the click itself (see CharacterDetail).
export default function Overlay({ onClose, children }) {
    useEffect(() => {
        if (!onClose) return

        function handleKeyDown(event) {
            if (event.key === "Escape") onClose()
        }

        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [onClose])

    return (
        <div className="overlay" onClick={onClose}>
            {children}
        </div>
    )
}
