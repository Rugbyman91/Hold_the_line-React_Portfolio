import React from 'react';
import { Link } from 'react-router'
import { createSlots } from '../components/Functions/Functions'
import { useGame } from '../game/GameContext'
import { SHOP_SIZE, TEAM_SIZE, BENCH_SIZE } from '../game/constants'

export default function Organiser(){

    const { team, bench, wallet, wave, shop, hasTeam, rerollCost, rerollShop, buyUnit, sellUnit, moveUnit } = useGame()
    const [selectedCharacter, setSelectedCharacter] = React.useState(null)
    const [dragged, setDragged] = React.useState(null)

    function handleDragStart(index, source) {
        setDragged({ index, source })
    }

    // Translates a drag & drop into a game action; the reducer decides whether it's allowed.
    function handleDrop(targetIndex, targetSource) {
        const from = dragged
        setDragged(null)
        if (!from) return // e.g. a file or image dragged in from outside the game

        const to = { index: targetIndex, source: targetSource }

        if (from.source === "shop" && to.source !== "shop") buyUnit(from.index, to)
        else if (from.source !== "shop" && to.source === "shop") sellUnit(from)
        else if (from.source !== "shop" && to.source !== "shop") moveUnit(from, to)
    }

    return(
        <>
            <h1 className="indent">Shop Page</h1>
            {selectedCharacter && (
                <div
                    className="overlay"
                    onClick={() => setSelectedCharacter(null)}
                >
                    <div
                        className={`character-detail ${
                            selectedCharacter? selectedCharacter.evolved ? "evolved" : "normal" : ""}`}
                        onClick={(event) => event.stopPropagation()}
                    >
                        <h2>{selectedCharacter.name}</h2>
                        <img
                            src={selectedCharacter.detailImage}
                            alt={selectedCharacter.name}
                        />
                        <p>Class: {selectedCharacter.class}</p>
                    </div>
                </div>
            )}
            <div className="character-container">
                <h2>Upcoming wave: {wave}</h2>
                <div className="character-options"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => handleDrop(null, "shop")}
                >
                    <div className='placeholder' />
                    {createSlots(SHOP_SIZE, shop.offers, "shop", handleDragStart, handleDrop, setSelectedCharacter)}
                    <div className='retry-roll'>
                        <img src='./images/retry.png' alt='Reroll shop' onClick={rerollShop}/>
                        <span className='retry-roll-price'>{rerollCost}</span>
                    </div>
                    <span className="wallet">Wallet: {wallet} <img src='./images/gold.png' alt='Gold' /></span>
                </div>
                <div className="player-board">
                    <div className="character-board">
                        {createSlots(TEAM_SIZE, team, "team", handleDragStart, handleDrop, setSelectedCharacter)}
                    </div>
                </div>
                <div className="character-options">
                    {createSlots(BENCH_SIZE, bench, "bench", handleDragStart, handleDrop, setSelectedCharacter)}

                </div>
                {hasTeam && <Link to="/battle" className="start-battle">Start Battle</Link>}
            </div>

        </>
    )
}
