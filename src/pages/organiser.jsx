import { useState } from 'react'
import { Link } from 'react-router'
import { useGame } from '../game/GameContext'
import { useUnitDragging } from '../hooks/useUnitDragging'
import { SHOP_SIZE, BENCH_SIZE } from '../game/constants'
import Board from '../components/Board'
import CharacterSlot from '../components/CharacterSlot'
import CharacterDetail from '../components/CharacterDetail'
import Overlay from '../components/Overlay'

export default function Organiser(){

    const { team, bench, wallet, wave, shop, hasTeam, rerollCost, rerollShop } = useGame()
    const { startDrag, drop } = useUnitDragging()
    const [selectedCharacter, setSelectedCharacter] = useState(null)

    const slotProps = { onDragStart: startDrag, onDrop: drop, onSelect: setSelectedCharacter }

    function renderRow(size, units, source, extraProps = {}) {
        return Array.from({ length: size }, (_, index) => (
            <CharacterSlot key={index} unit={units[index]} index={index} source={source} {...slotProps} {...extraProps} />
        ))
    }

    return(
        <>
            <h1 className="indent">Shop Page</h1>
            {selectedCharacter && (
                <Overlay onClose={() => setSelectedCharacter(null)}>
                    <CharacterDetail unit={selectedCharacter} />
                </Overlay>
            )}
            <div className="character-container">
                <h2>Upcoming wave: {wave}</h2>

                {/* Dropping a unit anywhere on the shop sells it */}
                <div className="character-options shop-row"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => drop(null, "shop")}
                >
                    <div className="shop-offers">
                        {renderRow(SHOP_SIZE, shop.offers, "shop", { showPrice: true })}
                    </div>
                    <div className='retry-roll'>
                        <img src='./images/retry.png' alt='Reroll shop' onClick={rerollShop}/>
                        <span className='retry-roll-price'>{rerollCost}</span>
                    </div>
                    <span className="wallet">Wallet: {wallet} <img src='./images/gold.png' alt='Gold' /></span>
                </div>

                <Board units={team} source="team" {...slotProps} />

                <div className="character-options">
                    {renderRow(BENCH_SIZE, bench, "bench")}
                </div>

                {hasTeam && <Link to="/battle" className="start-battle">Start Battle</Link>}
            </div>
        </>
    )
}
