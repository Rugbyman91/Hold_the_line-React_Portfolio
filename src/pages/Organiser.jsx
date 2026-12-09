import { useState } from 'react'
import { Link } from 'react-router'
import { useGame } from '../game/GameContext'
import { useUnitControls } from '../hooks/useUnitControls'
import { shopSize, BENCH_SIZE } from '../game/constants'
import Board from '../components/Board'
import CharacterSlot from '../components/CharacterSlot'
import CharacterDetail from '../components/CharacterDetail'
import Overlay from '../components/Overlay'
import ForgeHero from '../components/ForgeHero'
import SummonHero from '../components/SummonHero'
import EvolutionReward from '../components/EvolutionReward'
import ReviveTorch from '../components/ReviveTorch'
import './gameScreen.css'
import './Organiser.css'

const ROW_LABELS = [
    <span className="ribbon ribbon--terracotta">Frontline</span>,
    <span className="ribbon ribbon--slate">Backline</span>,
]

export default function Organiser(){

    const {
        team, bench, shop, selectedFactions, hasTeam, rerollCost, heroes, forgeHero, reward, chooseReward, takeRewardGold, evolvesWith,
        reviveUsed,
    } = useGame()
    const {
        startDrag, drop, tap, selected, selectedUnit, canSell, sellSelected, reroll, detailUnit, closeDetail,
    } = useUnitControls()

    const slotProps = { onTap: tap, onDragStart: startDrag, onDrop: drop }

    // The hero being summoned: the Summon hero button asks for a confirmation first
    const [summoning, setSummoning] = useState(null)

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
                evolveReady={source === "shop" && evolvesWith(units[index])}
            />
        ))
    }

    return(
        <>
            {reward && (
                <Overlay>
                    <EvolutionReward reward={reward} evolvesWith={evolvesWith} onChoose={chooseReward} onGold={takeRewardGold} />
                </Overlay>
            )}
            {summoning && (
                <Overlay onClose={() => setSummoning(null)}>
                    <ForgeHero
                        hero={summoning}
                        onForge={() => { forgeHero(summoning.id); setSummoning(null) }}
                        onLater={() => setSummoning(null)}
                    />
                </Overlay>
            )}
            {detailUnit && (
                <Overlay onClose={closeDetail}>
                    <CharacterDetail unit={detailUnit} />
                </Overlay>
            )}
            <div className="character-container">

                {/* Dropping a unit anywhere on the market row sells it */}
                <section className="slot-row panel-wood"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => drop(null, "shop")}
                >
                    <div className="slot-row-left">
                        <span className="ribbon">Market</span>
                        {canSell && (
                            <button className="forged forged--rust" onClick={sellSelected}>
                                Sell <span className="coin">+{selectedUnit.sellValue}</span>
                            </button>
                        )}
                    </div>
                    <div className="slot-row-center">
                        {renderSlots(shopSize(selectedFactions.length), shop.offers, "shop", { showPrice: true })}
                    </div>
                    <div className="slot-row-right">
                        <button className="forged forged--chip reroll" onClick={reroll} aria-label={`Reroll the market (${rerollCost} gold)`}>
                            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                                <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                            </svg>
                            <span className="coin reroll-price">{rerollCost}</span>
                        </button>
                        <ReviveTorch lit={!reviveUsed} />
                    </div>
                </section>

                <section className="board-panel panel-moss">
                    <Board
                        units={team} source="team" rowLabels={ROW_LABELS} selected={selected} socketIcon {...slotProps}
                        aside={<SummonHero progress={heroes} onSummon={setSummoning} />}
                    />
                </section>

                <section className="slot-row panel-slate bench-row">
                    <div className="slot-row-left">
                        <span className="ribbon">Reserves</span>
                    </div>
                    <div className="slot-row-center">
                        {renderSlots(BENCH_SIZE, bench, "bench")}
                    </div>
                    <div className="slot-row-right">
                        {hasTeam
                            ? <Link to="/battle" className="forged forged--blade">To battle</Link>
                            : <button className="forged forged--blade" disabled title="Place a unit on the board first">To battle</button>}
                    </div>
                </section>
            </div>
        </>
    )
}
