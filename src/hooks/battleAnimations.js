// DOM animations for the battle board. Units are found by their data-index / data-source
// attributes (set by CharacterSlot); all timings scale with the battle speed.

const ATTACK_DURATION = 400
const HIT_DURATION = 300
const FLOAT_DURATION = 900 // how long a floating text stays visible
const FLOAT_GAP = 220 // time before the next event starts, so texts overlap a little
const LUNGE_DISTANCE = 0.85 // how far the attacker moves towards its target

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

function findUnit(boardRef, position) {
    return boardRef.current?.querySelector(`[data-index="${position.index}"][data-source="${position.side}"]`)
}

export async function animateAttack(attackerPosition, targetPosition, boardRef, speedRef) {
    const attacker = findUnit(boardRef, attackerPosition)
    const defender = findUnit(boardRef, targetPosition)
    if (!attacker || !defender) return

    const attackerRect = attacker.getBoundingClientRect()
    const defenderRect = defender.getBoundingClientRect()

    const dx = (defenderRect.left - attackerRect.left) * LUNGE_DISTANCE
    const dy = (defenderRect.top - attackerRect.top) * LUNGE_DISTANCE
    const angle = Math.atan2(dy, dx) * 180 / Math.PI + (attackerPosition.side === "team" ? 90 : -90)

    attacker.style.setProperty("--move-x", `${dx}px`)
    attacker.style.setProperty("--move-y", `${dy}px`)
    attacker.style.setProperty("--angle", `${angle}deg`)

    attacker.classList.add("attacking")
    await wait(ATTACK_DURATION * speedRef.current)
    attacker.classList.remove("attacking")
}

// A text that floats up from a unit and removes itself: damage, heals, skill names, ...
function floatText(position, text, tone, boardRef, speedRef) {
    const slot = findUnit(boardRef, position)
    if (!slot) return

    const element = document.createElement("span")
    element.className = `float-text float-text--${tone}`
    element.textContent = text
    element.style.setProperty("--float-duration", `${FLOAT_DURATION * speedRef.current}ms`)
    element.addEventListener("animationend", () => element.remove())
    setTimeout(() => element.remove(), FLOAT_DURATION * speedRef.current + 200) // in case no animation runs
    slot.appendChild(element)
}

async function flash(position, className, boardRef, speedRef) {
    const slot = findUnit(boardRef, position)
    if (!slot) return
    slot.classList.add(className)
    await wait(HIT_DURATION * speedRef.current)
    slot.classList.remove(className)
}

const STATUS_TEXT = {
    shield: value => (value > 1 ? `Shield ×${value}` : "Shield"),
    poison: value => (value > 0 ? `Poison ${value}` : "Cured"),
    stun: () => "Stunned",
    taunt: () => "Taunt",
    flying: () => "Flying",
    revive: () => "Undying",
    berserk: value => (value > 1 ? `Berserk ×${value}` : "Berserk"),
}

// Plays back one event of the battle engine (see src/game/skills/skillEngine.js)
export async function playEvent(event, boardRef, speedRef) {
    const show = (text, tone) => floatText(event.unit, text, tone, boardRef, speedRef)
    const gap = () => wait(FLOAT_GAP * speedRef.current)

    switch (event.type) {
        case "attack":
            return animateAttack(event.unit, event.target, boardRef, speedRef)
        case "damage":
            show(`−${event.amount}`, "damage")
            return flash(event.unit, "hit", boardRef, speedRef)
        case "poison":
            show(`−${event.amount}`, "poison")
            return flash(event.unit, "poisoned", boardRef, speedRef)
        case "block":
            show("Blocked", "block")
            return gap()
        case "heal":
            show(`+${event.amount}`, "heal")
            return gap()
        case "buff":
            show(`${event.amount > 0 ? "+" : "−"}${Math.abs(event.amount)} str`, event.amount > 0 ? "buff" : "debuff")
            return gap()
        case "status":
            show(STATUS_TEXT[event.status]?.(event.value) ?? event.status, "status")
            return gap()
        case "stunned":
            show("Stunned", "status")
            return gap()
        case "skill":
            show(event.name, "skill")
            return gap()
        case "revive":
            show("Rises again!", "heal")
            return gap()
        default:
            // death, summon, move: the board update after the turn shows these
            return undefined
    }
}
