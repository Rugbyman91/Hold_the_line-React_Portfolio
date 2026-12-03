import { useEffect, useState } from "react"

// Fullscreen toggle. Entering fullscreen also tries to lock the screen in landscape:
// that works on Android, not on iOS (there the RotateDevice overlay is the fallback).
// `supported` is false when the browser or the itch.io iframe doesn't allow fullscreen.
export function useFullscreen() {
    const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement))

    useEffect(() => {
        const handleChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
        document.addEventListener("fullscreenchange", handleChange)
        return () => document.removeEventListener("fullscreenchange", handleChange)
    }, [])

    async function toggle() {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen()
                return
            }
            await document.documentElement.requestFullscreen()
        } catch {
            return // not allowed here
        }

        try {
            await screen.orientation?.lock?.("landscape")
        } catch {
            // Orientation lock is not supported on this device (desktop, iOS): fine
        }
    }

    return { supported: document.fullscreenEnabled === true, isFullscreen, toggle }
}
