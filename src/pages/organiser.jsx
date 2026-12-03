import React from 'react';
import { useOutletContext, Link } from 'react-router'
import { createSlots } from '../components/Functions/Functions'
import { getCharacterById } from '../Data/Characters/characterManager'
import { rollShopOptions, checkUpgrade } from '../game/shop'

export default function Organiser(){

    const { teamPlayer, benchPlayer, setTeamPlayer, setBenchPlayer, selectedFaction, wallet, setWallet, tier, wave } = useOutletContext();
    const [selectedCharacter, setSelectedCharacter] = React.useState(null)
    const [ draggedId, setDraggedId ] = React.useState(null);
    const [ shopCharacters, setShopCharacters] = React.useState(() => rollShopOptions(selectedFaction, tier))
    const [paidReroll, setPaidReroll] = React.useState(false);

    function rerollShop() {
        setShopCharacters(rollShopOptions(selectedFaction, tier))
    }
    function rerollTheShop(){
        if(wallet > 0){    
            if(paidReroll){ setWallet(wallet -1); }
            else{ setPaidReroll(true); }
            rerollShop();
        }
        
    }
    function handleDragStart(index, source) {setDraggedId({index: index, source: source})}
    function handleDrop(targetIndex, targetSource) {

        const sourceIndex = draggedId.index
        const source = draggedId.source

        // SHOP -> TEAM / BENCH
        if ( source === "shop" &&
            (targetSource === "team" || targetSource === "bench") &&
            wallet >= shopCharacters[sourceIndex].price) {
            const character = getCharacterById(shopCharacters[sourceIndex].id)
            const targetArray = getArray(targetSource)

            if (targetArray[targetIndex] != null) {
                return
            }

            targetArray[targetIndex] = character

            const newShop = [...shopCharacters]
            newShop[sourceIndex] = null

            setShopCharacters(newShop)

            if (targetSource === "team") {
                checkUpgrade(character.id, targetArray, benchPlayer)
                setTeamPlayer(targetArray)
            } else {
                checkUpgrade(character.id, teamPlayer, targetArray)
                setBenchPlayer(targetArray)
            }

            setDraggedId(null)
            setWallet(wallet - character.price)

            return
        }


        // TEAM / BENCH -> SHOP = DELETE
        if (
            targetSource === "shop" &&
            (source === "team" || source === "bench")
        ) {
            const sourceArray = getArray(source)
            setWallet(wallet + sourceArray[sourceIndex].sellValue)
            sourceArray[sourceIndex] = null

            if (source === "team") {
                setTeamPlayer(sourceArray)
            } else {
                setBenchPlayer(sourceArray)
            }

            setDraggedId(null)
            return
        }


        // TEAM / BENCH -> TEAM / BENCH
        if (
            (source === "team" || source === "bench") &&
            (targetSource === "team" || targetSource === "bench")
        ) {
            const sourceArray = getArray(source)
            const targetArray = source === targetSource
                ? sourceArray
                : getArray(targetSource)

            const draggedCharacter = sourceArray[sourceIndex]
            const targetCharacter = targetArray[targetIndex]

            // Verplaatsen naar lege slot
            if (targetCharacter == null) {
                sourceArray[sourceIndex] = null
                targetArray[targetIndex] = draggedCharacter
            }

            // Swappen
            else {
                sourceArray[sourceIndex] = targetCharacter
                targetArray[targetIndex] = draggedCharacter
            }

            if (source === targetSource) {
                if (source === "team") {
                    setTeamPlayer(sourceArray)
                } else {
                    setBenchPlayer(sourceArray)
                }
            } else {
                if (source === "team") {
                    setTeamPlayer(sourceArray)
                    setBenchPlayer(targetArray)
                } else {
                    setBenchPlayer(sourceArray)
                    setTeamPlayer(targetArray)
                }
            }

            setDraggedId(null)
            return
        }

        setDraggedId(null)
    } 
    function getArray(source) {
        if (source === "team") return [...teamPlayer]
        if (source === "bench") return [...benchPlayer]
        if (source === "shop") return [...shopCharacters]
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
                    {createSlots(3, shopCharacters, "shop", handleDragStart, handleDrop, setSelectedCharacter)}
                    <div className='retry-roll'>
                        <img src='./images/retry.png' alt='Reroll shop' onClick={() => rerollTheShop()}/>
                        {paidReroll && <span className='retry-roll-price'>1</span>}
                    </div>
                    <span className="wallet">Wallet: {wallet} <img src='./images/gold.png' alt='Gold' /></span>
                </div>
                <div className="player-board">
                    <div className="character-board">
                        {createSlots(8, teamPlayer, "team", handleDragStart, handleDrop, setSelectedCharacter)}
                    </div>
                </div>
                <div className="character-options">
                    {createSlots(5, benchPlayer, "bench", handleDragStart, handleDrop, setSelectedCharacter)}
                    
                </div>
                {teamPlayer.some(character => character !== null) && <Link to="/battle" className="start-battle">Start Battle</Link>}
            </div>
            
        </>
    )
}