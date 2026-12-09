import './ResolutionScreen.css'

// Shared layout for the end-of-battle screens: a parchment sheet with a coloured ribbon
// on top (tone: "won", "revived", "lost" or "victory"), an emblem, a title, free content and the actions.
export default function ResolutionScreen({ tone, ribbon, emblem, title, actions, children }) {
    return (
        <div className={`resolution-screen resolution-screen--${tone}`} role="dialog" aria-label={title}>
            <div className="resolution-ribbon ribbon">{ribbon}</div>
            <div className="resolution-emblem" aria-hidden="true">{emblem}</div>
            <h2 className="resolution-title">{title}</h2>
            {children}
            <div className="resolution-actions">{actions}</div>
        </div>
    )
}
