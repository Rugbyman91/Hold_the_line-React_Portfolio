import React from "react";
import { NavLink, useOutletContext } from "react-router"
import { factions } from "../Data/Characters/characterManager";
import '../App.css'
import HowToPlay from "../components/HowToPlay"
import { createEmptyTeam, createEmptyBench } from "../game/rules"
import { MIN_FACTION_AMOUNT, MAX_FACTION_AMOUNT } from "../game/constants"

function App() {

        const { setTeamPlayer, setBenchPlayer, selectedFaction, setSelectedFaction,
                amountOfFactions, setAmountOfFactions, ConfirmFaction } = useOutletContext();
        const [showHowTo, setShowHowTo] = React.useState(false)

        function selectFaction(faction){
                const newFaction = selectedFaction.includes(faction)
                        ? selectedFaction.filter(item => (item !== faction))
                        : [...selectedFaction, faction]
                if(newFaction.length <= amountOfFactions) { setSelectedFaction(newFaction)}
        }
        function lowerAmountOfFactions(){
                if(amountOfFactions > MIN_FACTION_AMOUNT){
                        setAmountOfFactions(amountOfFactions - 1)
                }
                if(selectedFaction.length > amountOfFactions - 1 && amountOfFactions > MIN_FACTION_AMOUNT){
                        const newFaction = selectedFaction.slice(0, amountOfFactions - 1)
                        setSelectedFaction(newFaction)
                }
        }  
        function chosenFactionElements() {
                return selectedFaction.map(element => (
                        <span 
                                className={element} key={element}
                                onClick={() => selectFaction(element)}>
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
                                Select {amountOfFactions} factions to start your run{selectedFaction.length < 1 ? "." : ":"}
                                </p>
                                {selectedFaction.length > 0 && chosenFactionElements()}
                        </div>
                        <div className="faction-amount">
                                <button onClick={() => lowerAmountOfFactions()}>-</button>
                                <span>{selectedFaction.length} / {amountOfFactions}</span>
                                <button onClick={() => amountOfFactions < MAX_FACTION_AMOUNT ? setAmountOfFactions(amountOfFactions + 1) : null}>+</button>
                        </div>
                                
                </div>
                <nav className="faction-navigation">

                        {factions.map(faction => (
                        <button
                                key={faction}
                                className={`nav-button ${
                                selectedFaction?.includes(faction)
                                        ? "selected"
                                        : ""
                                }`}
                                onClick={() => selectFaction(faction)}
                        >
                                {faction}
                        </button>
                        ))}

                </nav>
                <div className="bottom-buttons">
                        <button className="start-run" onClick={() => setShowHowTo(true)}>How to play</button>
                        {selectedFaction.length === amountOfFactions && (
                        <NavLink
                                to="/organiser"
                                className="start-run"
                                onClick={() => {
                                setTeamPlayer(createEmptyTeam())
                                setBenchPlayer(createEmptyBench())
                                ConfirmFaction(selectedFaction)
                                }}
                        >
                                Start Run
                        </NavLink>)}
                </div>
                
        </>
        )
}

export default App
