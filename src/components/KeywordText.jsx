import { useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { splitKeywords } from "../game/skills/keywords"
import "./KeywordText.css"

const TIP_WIDTH = 260
const EDGE = 8 // minimum distance between the tooltip and the screen edge

// A skill text with its keywords (poison, shield, Militia, ...) in bold and colour.
// With `explain`, every keyword also explains itself in a small tooltip (see KeywordTip).
export default function KeywordText({ text, explain = false }) {
    return splitKeywords(text).map((part, index) => {
        if (!part.keyword) return part.text
        return explain
            ? <KeywordTip key={index} text={part.text} keyword={part.keyword} />
            : <strong key={index} className={`keyword keyword--${part.keyword.tone}`}>{part.text}</strong>
    })
}

// A keyword as a button with a tooltip: it opens on hover and on keyboard focus,
// a click/tap pins it open (touch screens have no hover), Escape or a click elsewhere closes it.
// The tooltip is rendered in <body> with a fixed position, so a scrolling parent can't clip it.
function KeywordTip({ text, keyword }) {
    const id = useId()
    const trigger = useRef(null)
    const [hovered, setHovered] = useState(false)
    const [focused, setFocused] = useState(false)
    const [pinned, setPinned] = useState(false)
    const [position, setPosition] = useState(null)
    const open = hovered || focused || pinned

    function place() {
        const box = trigger.current.getBoundingClientRect()
        const half = TIP_WIDTH / 2
        setPosition({
            left: Math.min(Math.max(box.left + box.width / 2, half + EDGE), window.innerWidth - half - EDGE),
            // above the word, unless there is no room left above it
            above: box.top > 120,
            top: box.top,
            bottom: box.bottom,
        })
    }

    function close() {
        setHovered(false)
        setFocused(false)
        setPinned(false)
    }

    // While open: scrolling or resizing closes it (it would stay behind),
    // and so does a click anywhere outside the word
    useEffect(() => {
        if (!open) return
        function handlePointerDown(event) {
            if (!trigger.current?.contains(event.target)) close()
        }
        window.addEventListener("scroll", close, true)
        window.addEventListener("resize", close)
        document.addEventListener("pointerdown", handlePointerDown)
        return () => {
            window.removeEventListener("scroll", close, true)
            window.removeEventListener("resize", close)
            document.removeEventListener("pointerdown", handlePointerDown)
        }
    }, [open])

    return (
        <>
            <button
                ref={trigger}
                type="button"
                className={`keyword keyword-trigger keyword--${keyword.tone}`}
                aria-describedby={open ? id : undefined}
                onMouseEnter={() => { place(); setHovered(true) }}
                onMouseLeave={() => setHovered(false)}
                onFocus={() => { place(); setFocused(true) }}
                onBlur={() => setFocused(false)}
                onClick={() => {
                    if (pinned) close()
                    else { place(); setPinned(true) }
                }}
                onKeyDown={event => {
                    if (event.key === "Escape" && open) {
                        event.stopPropagation() // close only the tooltip, not the glossary around it
                        close()
                    }
                }}
            >
                {text}
            </button>

            {open && position && createPortal(
                <div
                    id={id}
                    role="tooltip"
                    className={`keyword-tooltip keyword-tooltip--${keyword.tone} ${position.above ? "is-above" : "is-below"}`}
                    style={{
                        left: position.left,
                        top: position.above ? position.top - 8 : position.bottom + 8,
                        width: TIP_WIDTH,
                    }}
                >
                    <strong>{keyword.label}</strong>
                    {keyword.description}
                </div>,
                document.body
            )}
        </>
    )
}

// Explanation boxes for the given keywords
export function KeywordBoxes({ keywords }) {
    if (!keywords.length) return null
    return (
        <div className="keyword-boxes">
            {keywords.map(keyword => (
                <div key={keyword.key} className={`keyword-box keyword-box--${keyword.tone}`}>
                    <strong>{keyword.label}</strong> {keyword.description}
                </div>
            ))}
        </div>
    )
}
