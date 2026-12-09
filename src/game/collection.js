// The collection: which units the player has used and won a run with, kept between visits in
// localStorage (per browser; a free game, so no accounts or cloud saves).
//   used:    units that fought in a battle (in the line-up when it started): they unlock their
//            glossary card and their skills
//   won:     units in the line-up of a won run (the last battle won): evolved units keep a silver
//            frame in the glossary until then
//   showAll: the glossary shows everything, as if all were unlocked (a view, the progress stays)
// A unit is known by its key: "b<id>" base, "e<id>" evolved, "h<id>" hero (base and evolved
// share their id).

const KEY = "hold-the-line:collection:v1"

export const emptyCollection = () => ({ used: [], won: [], showAll: false })

export const unitKey = unit => `${unit.hero ? "h" : unit.evolved ? "e" : "b"}${unit.id}`

export function loadCollection() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY))
        if (!saved || typeof saved !== "object") return emptyCollection()
        return {
            used: Array.isArray(saved.used) ? saved.used : [],
            won: Array.isArray(saved.won) ? saved.won : [],
            showAll: saved.showAll === true,
        }
    } catch {
        return emptyCollection() // no localStorage (private mode, tests) or broken data
    }
}

export function saveCollection(collection) {
    try { localStorage.setItem(KEY, JSON.stringify(collection)) } catch { /* not saved: fine */ }
}

// The keys of the units in a team (empty slots and summoned tokens without an id are skipped)
const keysOf = team => team.filter(unit => unit && unit.id !== undefined).map(unitKey)

function withKeys(list, keys) {
    const added = keys.filter(key => !list.includes(key))
    return added.length ? [...list, ...new Set(added)] : list
}

// Returns the same object when nothing changes (so React doesn't re-render or save for nothing)
export function withUsed(collection, team) {
    const used = withKeys(collection.used, keysOf(team))
    return used === collection.used ? collection : { ...collection, used }
}

// A won run also counts as using its units
export function withWon(collection, team) {
    const used = withUsed(collection, team)
    const won = withKeys(used.won, keysOf(team))
    return won === used.won ? used : { ...used, won }
}

export const isUnlocked = (collection, unit) => collection.showAll || collection.used.includes(unitKey(unit))

// Evolved units (not heroes) get a silver frame while unlocked but not yet in a won run
export const isSilver = (collection, unit) =>
    !collection.showAll && unit.evolved && !unit.hero
    && collection.used.includes(unitKey(unit)) && !collection.won.includes(unitKey(unit))

// The character ids (skill owners) the player has used, as base, evolved or hero
export const usedCharacterIds = collection => new Set(collection.used.map(key => Number(key.slice(1))))
