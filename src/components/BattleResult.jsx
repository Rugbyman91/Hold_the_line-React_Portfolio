import { NavLink } from "react-router"
import ResolutionScreen from "./ResolutionScreen"
import { useRunNavigation, handledBy } from "../hooks/useRunNavigation"
import { FINAL_WAVE } from "../game/constants"

// The screen shown after a battle; result is "won", "lost" or "victory"
export default function BattleResult({ result }) {
    if (result === "won") {
        return (
            <ResolutionScreen
                title="Congratulations"
                titleClass="olive"
                actions={<NavLink to="/organiser" className="start-run">Continue to next fight</NavLink>}
            >
                <div className="center">
                    <h2>You have won the battle</h2>
                    <p>We are safe for now, but a new army is already on the horizon</p>
                </div>
            </ResolutionScreen>
        )
    }

    const lost = result === "lost"

    return (
        <ResolutionScreen
            title={lost ? "You lost" : "Victory"}
            titleClass={lost ? "scarlet" : "goldenrod"}
            actions={<RunOverActions />}
        >
            <h2>
                {lost
                    ? "The enemy broke through our line"
                    : `You have held the line against ${FINAL_WAVE} waves of enemies`}
            </h2>
            <p>Reset to go back to faction selection</p>
            <p>Restart run to start back from the shop with the same factions (you & enemy)</p>
        </ResolutionScreen>
    )
}

function RunOverActions() {
    const { restartRun, resetGame } = useRunNavigation()

    return (
        <>
            <NavLink to="/organiser" onClick={handledBy(restartRun)} className="start-run">
                Restart run
            </NavLink>
            <NavLink to="/" onClick={handledBy(resetGame)} className="start-run">
                Reset
            </NavLink>
        </>
    )
}
