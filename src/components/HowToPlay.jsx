import { ICON_CREDITS } from '../data/factionStyles'
import './HowToPlay.css'

export default function HowToPlay(){
    return(
        <div className="HowToPlay">
            <h1>How to play</h1>

            <img src="./HowToPlay/FactionScreen.png" alt="Faction selection screen" className="HowToPlay-image"/>

            <p><span className="htp-tag htp-tag--red">Factions to lead:</span> With the − and + buttons you choose how many factions you
                take on your journey.</p>
            <p><span className="htp-tag htp-tag--orange">Difficulty:</span> Normal or Hard: how strong the enemy waves are. Test: the normal waves, but
                every tier in the market from the start and 999 gold, to try things out.</p>
            <p><span className="htp-tag htp-tag--purple">The banners:</span> Tap a banner to choose that faction.</p>
            <p><span className="htp-tag htp-tag--green">March out:</span> When you have chosen enough factions, this button lights up and
                your journey begins.</p>

            <hr />

            <div className="card-explanation">
                <img src="./HowToPlay/card-detail.png" alt="Unit card with health, gold and strength" />
                <div>
                    <p><span className="htp-tag htp-tag--red">Health:</span> the heart, the health points of a unit</p>
                    <p><span className="htp-tag htp-tag--gold">Gold:</span> the coin, the cost of a unit in the market</p>
                    <p><span className="htp-tag htp-tag--blue">Strength:</span> the shield, the strength points of a unit</p>
                </div>
            </div>

            <hr />

            <img src="./HowToPlay/ShopScreen.png" alt="Market screen" className="HowToPlay-image"/>

            <p><span className="htp-tag htp-tag--purple">Your gold:</span> The coin at the top shows how much gold you have.</p>
            <p><span className="htp-tag htp-tag--red">The market:</span> Here you see the units that are for sale. Buy one by dragging it onto
                your board or reserves, or tap it and then tap an empty slot.
                When you own 3 of the same base unit, they combine into a stronger evolved unit. A unit in the market that
                would do that glows gold.</p>
            <p><span className="htp-tag htp-tag--orange">Evolution reward:</span> Every evolution earns a reward: pick one of 3 units of
                the next tier from your factions for free, or take 3 gold. After evolving a tier 4 unit you pick from your heroes'
                ingredients instead. The unit goes to your reserves (or your board when they are full), and it can evolve again.</p>
            <p><span className="htp-tag htp-tag--green">Reroll:</span> Changes the units for sale. The coin shows the price: your first reroll
                every wave is free, the next ones cost 1 gold. A reroll fills every place in the market with new options.</p>
            <p><span className="htp-tag htp-tag--orange">Selling &amp; details:</span> Tap one of your units to select it, then press Sell
                (or drag it back onto the market). Tap a selected unit again to see its details.</p>

            <img src="./HowToPlay/ShopScreen2.png" alt="Board and reserves" className="HowToPlay-image"/>

            <p><span className="htp-tag htp-tag--red">The board:</span> These units, in this formation, fight the next battle. The top row is
                the Frontline, the bottom row the Backline. Move or swap units by dragging them, or by tapping one and then another slot.</p>
            <p><span className="htp-tag htp-tag--purple">Heroes:</span> Every faction has one hero. When you own its 3 evolved units
                (line-up or reserves), the Summon hero button next to the line-up lights up and merges them into the hero (one of each
                hero per army). Hover or tap the button to see every recipe and what you already have.</p>
            <p><span className="htp-tag htp-tag--green">The reserves:</span> Here you keep units you don't want to take into battle yet.</p>
            <p><span className="htp-tag htp-tag--orange">To battle:</span> When you are happy with your army, press this button to fight the
                next wave of enemies.</p>

            <img src="./HowToPlay/BattleScreen.png" alt="Battle screen" className="HowToPlay-image"/>

            <p><span className="htp-tag htp-tag--green">The enemy:</span> Above the line stands the enemy army of this wave.</p>
            <p><span className="htp-tag htp-tag--orange">Speed:</span> The 1x, 2x and 3x buttons control the battle speed. The speed has no
                influence on the outcome of the fight.</p>

            <hr />

            <h1>Rules of combat</h1>
            <ul>
                <li>Player and enemy take turns attacking, the player always starts the battle.</li>
                <li>Attacking: first the Frontline attacks from left to right, afterwards the Backline attacks in the same fashion.</li>
                <li>Defending: the Frontline has to be defeated first, before units can target the Backline.</li>
                <li>Only a defending unit loses health, the attacking unit does not.</li>
                <li>The battle resolves automatically, units target each other at random.</li>
                <li>Every unit has a skill: shields, poison, summons, extra hits and more. Tap a unit twice to read what its skill does,
                    and how it gets stronger when the unit evolves.</li>
                <li>Extra Life: every run has one extra life, shown by the torch next to the market. After your first lost battle you go
                    back to the market with the same army, get the previous wave's gold once more and fight that wave again. The torch
                    then goes out: the next defeat ends the run.</li>
                <li>Returning to the home screen resets all progress.</li>
                <li>Having fun is encouraged, but at your own discretion, of course.</li>
            </ul>
            <p>Enjoy my game!</p>
            <p className="htp-close">Tap anywhere or press Esc to close</p>

            <p className="htp-credits">{ICON_CREDITS}</p>
        </div>
    )
}
