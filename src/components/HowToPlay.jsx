import './HowToPlay.css'

export default function HowToPlay(){
    return(
        <div className="HowToPlay">
            <h1>How to play</h1>

            <img src="./HowToPlay/FactionScreen.png" alt="Faction selection screen" className="HowToPlay-image"/>

                <p>
                    <span className="red">Amount of factions:</span> With these buttons you can increase or decrease the amount of factions you would
                    like to take on your journey.
                    </p>
                <p>
                    <span className="purple">The factions:</span> Here you can choose which factions to take with you.
                </p>
                <p>
                    <span className="green">Start run:</span> When you have selected the right amount of factions, this button will appear and you will
                    be able to start your journey.
                </p>
                <p>------------------------------------------------------------------------------------------</p>

                <div className="card-explanation">
                    <img src="./HowToPlay/card-detail.png" alt="Unit card with hp, gold and strength" />
                    <div>
                        <p><span className="red">Hp:</span> These are the health points of a unit</p>
                        <p><span className="yellow">Gold:</span> This is the cost of a unit in the shop</p>
                        <p><span className="purple">Strength:</span> These are the strength points of a unit</p>
                    </div>
                </div>
                <p>------------------------------------------------------------------------------------------</p>

            <img src="./HowToPlay/ShopScreen.png" alt="Shop screen" className="HowToPlay-image"/>

                <p>

                    <span className="purple">Your wallet:</span> This will tell you how many coins you have now.
                    </p>
                <p>
                    <span className="red">The Shop options:</span> Here you can see the units that are on sale. Buy one by dragging it into your
                    army-space* or onto your bench*, or tap it and then tap an empty slot.
                    When you own 3 of the same base unit, they will combine into a stronger evolved unit.
                </p>
                <p>
                    <span className="green">Reroll button:</span> With this button you can change the units that are available for sale. The coin shows
                    the price: your first reroll every round is free, the next ones cost 1 coin. A reroll will always give you 3 new options.
                </p>
                <p>
                    <span className="orange">Selling & details:</span> Tap one of your units to select it, then press Sell (or drag it back onto the shop).
                    Tap a selected unit again to see its details.
                </p>
                <p>*The next part will explain more on the army-space and bench</p>

            <img src="./HowToPlay/ShopScreen2.png" alt="Army-space and bench" className="HowToPlay-image"/>
            
                <p>

                    <span className="red">The Army-space:</span> These units in this formation will come with you to fight the next battle. The top
                    row is the Frontline, the bottom row is the Backline. Move or swap units by dragging them, or by tapping one and then another slot.
                    </p>
                <p>
                    <span className="green">The Bench:</span> Here you can store interesting units that you don't want to take into battle with you
                    yet.
                </p>
                <p>
                    <span className="orange">Start battle:</span> When you are done buying units and modifying your formation, you can click this
                    button to start the battle against the next wave of enemies.
                </p>

            <img src="./HowToPlay/BattleScreen.png" alt="Battle screen" className="HowToPlay-image"/>
            
                <p>

                    <span className="green">Enemy Army-space:</span> This will be the enemy army to fight this wave.
                </p>
                
                <p>
                    <span className="orange">Speed up:</span> With these buttons you can control the battle speed. The speed of the battle has no
                    influence on the outcome of the fight.
                </p>
                <p>------------------------------------------------------------------------------------------</p>

            <h1>Rules of combat</h1>
                <ul>
                    <li>Player and enemy take turns attacking, the player will always start the battle.</li>
                    <li>Attacking: first the Frontrow attacks from left to right, afterwards the Backrow will attack in the same fashion.</li>
                    <li>Defending: The Frontrow has to be defeated first, before units can start targeting the Backrow.</li>
                    <li>Only a defending unit loses health, the attacking unit does not.</li>
                    <li>The battle resolves automatically, units will target each other at random.</li>
                    <li>Returning to the Homepage will reset all progress.</li>
                    <li>Having fun is encouraged, but at your own discretion, of course.</li>
                </ul>
                <p>Enjoy my game!</p>
                <p>*Click anywhere to close this window*</p>
        </div>
    )
}