// DOM animations for the battle board. Units are found by their data-index / data-source
// attributes (set by CharacterSlot); the timing scales with the battle speed.

const ATTACK_DURATION = 400
const HIT_DURATION = 300
const DAMAGE_DURATION = 900 // the number keeps floating a bit after the hit flash
const LUNGE_DISTANCE = 0.85 // how far the attacker moves towards its target

const opponentOf = source => (source === "team" ? "enemy" : "team")
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

function findUnit(boardRef, index, source) {
    return boardRef.current?.querySelector(`[data-index="${index}"][data-source="${source}"]`)
}

export async function animateAttack(attackerIndex, defenderIndex, source, boardRef, speedRef) {
    const attacker = findUnit(boardRef, attackerIndex, source)
    const defender = findUnit(boardRef, defenderIndex, opponentOf(source))
    if (!attacker || !defender) return

    const attackerRect = attacker.getBoundingClientRect()
    const defenderRect = defender.getBoundingClientRect()

    const dx = (defenderRect.left - attackerRect.left) * LUNGE_DISTANCE
    const dy = (defenderRect.top - attackerRect.top) * LUNGE_DISTANCE
    const angle = Math.atan2(dy, dx) * 180 / Math.PI + (source === "team" ? 90 : -90)

    attacker.style.setProperty("--move-x", `${dx}px`)
    attacker.style.setProperty("--move-y", `${dy}px`)
    attacker.style.setProperty("--angle", `${angle}deg`)

    attacker.classList.add("attacking")
    await wait(ATTACK_DURATION * speedRef.current)
    attacker.classList.remove("attacking")
}

export async function animateHit(defenderIndex, source, damage, boardRef, speedRef) {
    const defender = findUnit(boardRef, defenderIndex, opponentOf(source))
    if (!defender) return

    // Floating "−damage" over the defender; it removes itself when its animation ends
    const number = document.createElement("span")
    number.className = "damage-number"
    number.textContent = `−${damage}`
    number.style.setProperty("--damage-duration", `${DAMAGE_DURATION * speedRef.current}ms`)
    number.addEventListener("animationend", () => number.remove())
    setTimeout(() => number.remove(), DAMAGE_DURATION * speedRef.current + 200) // in case no animation runs
    defender.appendChild(number)

    defender.classList.add("hit")
    await wait(HIT_DURATION * speedRef.current)
    defender.classList.remove("hit")
}
