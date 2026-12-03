import { NavLink } from "react-router"
import { useRunNavigation, handledBy } from "../game/useRunNavigation"

export default function Header(){
    const { resetGame } = useRunNavigation()

    return(
        <header>
            <NavLink
                to="/" className="game-title"
                onClick={handledBy(resetGame)}>
                    Hold the line
            </NavLink>
        </header>
    )
}
