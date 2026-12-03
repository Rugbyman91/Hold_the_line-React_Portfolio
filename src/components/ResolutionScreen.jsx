import './ResolutionScreen.css'

// Shared layout for the end-of-battle screens: a coloured title, free content and
// the action buttons at the bottom.
export default function ResolutionScreen({ title, titleClass, actions, children }) {
    return (
        <div className="resolution-screen">
            <h1 className={titleClass}>{title}</h1>
            {children}
            <div className="resolution-actions">{actions}</div>
        </div>
    )
}
