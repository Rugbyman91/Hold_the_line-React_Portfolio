import { NavLink } from "react-router"
import { useRunNavigation, handledBy } from "../game/useRunNavigation"

export default function Lose()
{
    const { restartRun, resetGame } = useRunNavigation()

    return(
        <div className="resolution-screen">
            <h1 className="scarlet">You lost</h1>
            <h2>The enemy broke through our line</h2>
            <p>Reset to go back to faction selection</p>
            <p>Restart run to start back from the shop with the same factions (you & enemy)</p>
            <div className="bottom-buttons">
                <NavLink
                    to="/organiser"
                    onClick={handledBy(restartRun)}
                    className="start-run">
                        Restart run
                </NavLink>
                <NavLink
                    to="/"
                    onClick={handledBy(resetGame)}
                    className="start-run">
                        Reset
                </NavLink>
            </div>
        </div>
    )
}
