import { Link } from 'react-router'
import { useGame } from '../game/GameContext'
import { useUnitControls } from '../hooks/useUnitControls'
import { SHOP_SIZE, BENCH_SIZE } from '../game/constants'
import Board from '../components/Board'
import CharacterSlot from '../components/CharacterSlot'
import CharacterDetail from '../components/CharacterDetail'
import Overlay from '../components/Overlay'
import retryIcon from '../assets/images/retry.png'
import goldIcon from '../assets/images/gold.png'
import './gameScreen.css'
import './Organiser.css'

export default function Organiser(){

    const { team, bench, wallet, wave, shop, hasTeam, rerollCost } = useGame()
    const {
        startDrag, drop, tap, selected, selectedUnit, canSell, sellSelected, reroll, detailUnit, closeDetail,
    } = useUnitControls()

    const slotProps = { onTap: tap, onDragStart: startDrag, onDrop: drop }

    function renderSlots(size, units, source, extraProps = {}) {
        return Array.from({ length: size }, (_, index) => (
            <CharacterSlot
                key={index}
                unit={units[index]}
                index={index}
                source={source}
                isSelected={selected?.source === source && selected.index === index}
                {...slotProps}
                {...extraProps}
            />
        ))
    }

    return(
        <>
            {detailUnit && (
                <Overlay onClose={closeDetail}>
                    <CharacterDetail unit={detailUnit} />
                </Overlay>
            )}
            <div className="character-container">

                {/* Dropping a unit anywhere on the shop row sells it */}
                <div className="slot-row"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => drop(null, "shop")}
                >
                    <div className="slot-row-left">
                        <h2 className="wave-label">Upcoming wave: {wave}</h2>
                        {canSell && (
                            <button className="sell-button" onClick={sellSelected}>
                                Sell <span className="gold">+{selectedUnit.sellValue}</span>
                            </button>
                        )}
                    </div>
                    <div className="slot-row-center">
                        {renderSlots(SHOP_SIZE, shop.offers, "shop", { showPrice: true })}
                    </div>
                    <div className="slot-row-right">
                        <button className="retry-roll" onClick={reroll} aria-label={`Reroll shop (${rerollCost} gold)`}>
                            <img src={retryIcon} alt='' />
                            <span className='retry-roll-price'>{rerollCost}</span>
                        </button>
                        <span className="wallet">Wallet: {wallet} <img src={goldIcon} alt='Gold' /></span>
                    </div>
                </div>

                <Board units={team} source="team" selected={selected} {...slotProps} />

                <div className="slot-row">
                    <div className="slot-row-center">
                        {renderSlots(BENCH_SIZE, bench, "bench")}
                    </div>
                    <div className="slot-row-right">
                        {hasTeam && <Link to="/battle" className="start-battle">Start Battle</Link>}
                    </div>
                </div>
            </div>
        </>
    )
}
