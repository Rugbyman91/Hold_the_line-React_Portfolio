import React from "react";
import { NavLink } from "react-router"
import { factions } from "../Data/Characters/characterManager";
import '../App.css'
import HowToPlay from "../components/HowToPlay"
import { useGame } from "../game/GameContext"

export default function Home() {

        const { selectedFactions, factionAmount, toggleFaction, changeFactionAmount, startRun } = useGame()
        const [showHowTo, setShowHowTo] = React.useState(false)

        function chosenFactionElements() {
                return selectedFactions.map(element => (
                        <span
                                className={element} key={element}
                                onClick={() => toggleFaction(element)}>
                        {element}
                        </span>
                ));
                }
        return (
        <>
        {showHowTo && (
                <div
                    className="overlay"
                    onClick={() => setShowHowTo(false)}
                >
                    <HowToPlay />
                </div>
        )}
                <div className="home-background">
                        <h1>Select your factions</h1>
                        <div className="chosen-faction-container">
                                <p>
                                Select {factionAmount} factions to start your run{selectedFactions.length < 1 ? "." : ":"}
                                </p>
                                {selectedFactions.length > 0 && chosenFactionElements()}
                        </div>
                        <div className="faction-amount">
                                <button onClick={() => changeFactionAmount(-1)}>-</button>
                                <span>{selectedFactions.length} / {factionAmount}</span>
                                <button onClick={() => changeFactionAmount(+1)}>+</button>
                        </div>

                </div>
                <nav className="faction-navigation">

                        {factions.map(faction => (
                        <button
                                key={faction}
                                className={`nav-button ${
                                selectedFactions.includes(faction)
                                        ? "selected"
                                        : ""
                                }`}
                                onClick={() => toggleFaction(faction)}
                        >
                                {faction}
                        </button>
                        ))}

                </nav>
                <div className="bottom-buttons">
                        <button className="start-run" onClick={() => setShowHowTo(true)}>How to play</button>
                        {selectedFactions.length === factionAmount && (
                        <NavLink
                                to="/organiser"
                                className="start-run"
                                onClick={startRun}
                        >
                                Start Run
                        </NavLink>)}
                </div>

        </>
        )
}
