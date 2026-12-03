import React from "react"
import { Outlet } from "react-router"
import Header from "./Header"
import Footer from "./Footer"
import { getEnemyFaction } from "./Functions/BattleFunctions"
import { getTier, createEmptyTeam, createEmptyBench } from "../game/rules"
import { STARTING_GOLD, STARTING_WAVE, DEFAULT_FACTION_AMOUNT } from "../game/constants"

export default function Layout(){

    const [teamPlayer, setTeamPlayer] = React.useState(createEmptyTeam)
    const [benchPlayer, setBenchPlayer] = React.useState(createEmptyBench)
    const [selectedEnemyFaction, setSelectedEnemyFaction] = React.useState(null)
    const [wallet, setWallet] = React.useState(STARTING_GOLD)
    const [wave, setWave] = React.useState(STARTING_WAVE)
    const [selectedFaction, setSelectedFaction] = React.useState([])
    const [amountOfFactions, setAmountOfFactions] = React.useState(DEFAULT_FACTION_AMOUNT)
    const [ignoreBattleProtection, setIgnoreBattleProtection] = React.useState(false)
    const tier = getTier(wave)

    function RestartSameFactions(){
        setTeamPlayer(createEmptyTeam())
        setBenchPlayer(createEmptyBench())
        setWallet(STARTING_GOLD)
        setWave(STARTING_WAVE)
    }

    function ResetGame(){
        RestartSameFactions()
        setSelectedEnemyFaction(null)
        setAmountOfFactions(DEFAULT_FACTION_AMOUNT)
        setSelectedFaction([])
    }

    function ConfirmFaction(factions){
        setSelectedEnemyFaction(getEnemyFaction(factions))
    }

    return(
        <div className="layout">
            <Header resetGame={ResetGame} />
            <main>
                <Outlet context={{
                    teamPlayer,
                    benchPlayer,
                    setTeamPlayer,
                    setBenchPlayer,
                    selectedFaction,
                    setSelectedFaction,
                    selectedEnemyFaction,
                    setSelectedEnemyFaction,
                    amountOfFactions,
                    setAmountOfFactions,
                    wallet,
                    setWallet,
                    tier,
                    wave,
                    setWave,
                    ConfirmFaction,
                    ResetGame,
                    RestartSameFactions,
                    ignoreBattleProtection,
                    setIgnoreBattleProtection
                }} />
            </main>
            <Footer />
        </div>
    )
}
