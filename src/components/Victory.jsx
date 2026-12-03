import { NavLink } from "react-router"
import { useRunNavigation, handledBy } from "../game/useRunNavigation"
import { FINAL_WAVE } from "../game/constants"

export default function Victory()
{
    const { restartRun, resetGame } = useRunNavigation()

    return(
        <div className="resolution-screen">
            <h1 className="goldenrod">Victory</h1>
            <h2>You have held the line against {FINAL_WAVE} waves of enemies</h2>
            <p>Reset to go back to faction selection</p>
            <p>Restart run to start back from the shop with the same factions (you & enemy)</p>
            <div className="bottom-buttons2">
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
