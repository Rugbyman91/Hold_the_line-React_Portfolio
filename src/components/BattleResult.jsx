import { NavLink } from "react-router"
import ResolutionScreen from "./ResolutionScreen"
import { useRunNavigation, handledBy } from "../hooks/useRunNavigation"
import { FINAL_WAVE } from "../game/constants"

const ShieldEmblem = () => (
    <svg viewBox="0 0 64 64">
        <path d="M32 6l20 8v15c0 13-9 23-20 29C21 52 12 42 12 29V14z" fill="#4f7590" stroke="#2c4558" strokeWidth="3" />
        <path d="M23 31l7 7 12-14" fill="none" stroke="#f1ead6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
)

const BrokenShieldEmblem = () => (
    <svg viewBox="0 0 64 64">
        <path d="M32 6l20 8v15c0 13-9 23-20 29C21 52 12 42 12 29V14z" fill="#7a5a3a" stroke="#4a3422" strokeWidth="3" />
        <path d="M36 10l-8 18 9 4-10 22" fill="none" stroke="#e6d6b6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
)

const CrownEmblem = () => (
    <svg viewBox="0 0 72 64">
        <path d="M8 50L4 16l18 14L36 6l14 24 18-14-4 34z" fill="#d9a441" stroke="#7a5214" strokeWidth="3" strokeLinejoin="round" />
        <rect x="8" y="50" width="56" height="8" rx="3" fill="#b8862e" stroke="#7a5214" strokeWidth="3" />
    </svg>
)

// The screen shown after a battle; result is "won", "lost" or "victory"
export default function BattleResult({ result, wave, reward, enemyFaction }) {
    if (result === "won") {
        return (
            <ResolutionScreen
                tone="won"
                ribbon="Battle won"
                emblem={<ShieldEmblem />}
                title="The line holds"
                actions={<NavLink to="/organiser" className="forged forged--blade">Next wave</NavLink>}
            >
                <p className="resolution-text">We are safe for now, but a new army is already on the horizon.</p>
                <div className="resolution-reward"><span className="coin" aria-hidden="true" /> +{reward} gold</div>
            </ResolutionScreen>
        )
    }

    if (result === "lost") {
        return (
            <ResolutionScreen
                tone="lost"
                ribbon="Defeat"
                emblem={<BrokenShieldEmblem />}
                title="The line is broken"
                actions={<RunOverActions />}
            >
                <p className="resolution-text">The {enemyFaction} horde broke through at wave {wave}.</p>
                <RunOverHelp />
            </ResolutionScreen>
        )
    }

    return (
        <ResolutionScreen
            tone="victory"
            ribbon="Victory"
            emblem={<CrownEmblem />}
            title="You held the line"
            actions={<RunOverActions />}
        >
            <p className="resolution-text">{FINAL_WAVE} waves of enemies, and not one broke through.</p>
            <RunOverHelp />
        </ResolutionScreen>
    )
}

function RunOverHelp() {
    return (
        <ul className="resolution-help">
            <li><strong>Restart run</strong> · same factions, back to the market</li>
            <li><strong>Reset</strong> · choose new banners</li>
        </ul>
    )
}

function RunOverActions() {
    const { restartRun, resetGame } = useRunNavigation()

    return (
        <>
            <NavLink to="/" onClick={handledBy(resetGame)} className="forged">
                Reset
            </NavLink>
            <NavLink to="/organiser" onClick={handledBy(restartRun)} className="forged forged--blade">
                Restart run
            </NavLink>
        </>
    )
}
