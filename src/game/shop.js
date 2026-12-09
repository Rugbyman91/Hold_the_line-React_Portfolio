import { baseCharacters, getEvoCharacterById } from "../data/characters"
import { heroDefinitions } from "../data/heroes"
import { shopSize, MAX_TIER, REWARD_CHOICES, OWNED_SHOP_WEIGHT } from "./constants"

// Returns shopSize(factions) random base characters from the selected factions, limited to the current tier.
// Characters in owned (ids of the player's non-evolved units) are OWNED_SHOP_WEIGHT times as likely.
// While tier < 2 a knight is guaranteed, so a new run always has a frontliner available.
export function rollShopOptions(selectedFactions, tier, pool = baseCharacters, owned = []) {
    const factionCharacters = pool.filter(
        character =>
            selectedFactions.includes(character.race) &&
            character.tier <= tier
    )

    if (factionCharacters.length === 0) {
        return []
    }

    const options = []
    const size = shopSize(selectedFactions.length)
    const weightOf = character => (owned.includes(character.id) ? OWNED_SHOP_WEIGHT : 1)
    const totalWeight = factionCharacters.reduce((sum, character) => sum + weightOf(character), 0)

    for (let i = 0; i < size; i++) {
        let roll = Math.random() * totalWeight
        options.push(factionCharacters.find(character => (roll -= weightOf(character)) < 0) ?? factionCharacters.at(-1))
    }

    if (tier < 2 && !options.some(char => char.class === "knight")) {
        const knight = factionCharacters.find(char => char.class === "knight")

        if (knight) {
            const randomSlot = Math.floor(Math.random() * size)
            options[randomSlot] = knight
        }
    }

    return options
}

// The ids of the player's non-evolved units (team + bench), for rollShopOptions
export const ownedIds = (team, bench) => [...team, ...bench].filter(unit => unit && !unit.evolved).map(unit => unit.id)

// True when the player already has 2 loose copies of the character: one more evolves it
export function wouldEvolve(characterId, team, bench) {
    const copies = [...team, ...bench].filter(unit => unit?.id === characterId && !unit.evolved)
    return copies.length === 2
}

// The choice after an evolution: REWARD_CHOICES base units of 1 tier higher than the
// evolved character, from the player's factions. After a top-tier evolution: the base
// characters of the hero recipes of those factions. Different characters as long as
// there are enough, then repeats (some tiers or recipes have only 2 different ones).
export function rollEvolutionReward(character, selectedFactions, pool = baseCharacters) {
    const candidates = character.tier < MAX_TIER
        ? pool.filter(c => selectedFactions.includes(c.race) && c.tier === character.tier + 1)
        : [...new Set(heroDefinitions.filter(hero => selectedFactions.includes(hero.race)).flatMap(hero => hero.recipe))]
            .map(id => pool.find(c => c.id === id))
            .filter(Boolean)
    if (candidates.length === 0) return []

    const randomIndex = list => Math.floor(Math.random() * list.length)
    const remaining = [...candidates]
    const options = []
    while (options.length < REWARD_CHOICES) {
        options.push(remaining.length
            ? remaining.splice(randomIndex(remaining), 1)[0]
            : candidates[randomIndex(candidates)])
    }
    return options
}

// When 3 non-evolved copies of a character exist across team + bench, they merge into
// one evolved character. The first team copy (or, if none, the first bench copy) is
// replaced; the other copies are removed. Returns the evolved character, or null.
// NOTE: mutates newTeam and newBench in place.
export function checkUpgrade(characterId, newTeam, newBench) {

    const upgradedCharacter = getEvoCharacterById(characterId)
    const teamMatches = newTeam
        .map((character, index) =>
            character?.id === characterId && !character.evolved
            ? index : null
        )
        .filter(index => index !== null)

    const benchMatches = newBench
        .map((character, index) =>
            character?.id === characterId && !character.evolved
            ? index : null
        )
        .filter(index => index !== null)

    const count = teamMatches.length + benchMatches.length

    if (count >= 3) {

        const firstInstance = teamMatches[0] === undefined ? benchMatches[0] : teamMatches[0]

        if (teamMatches[0] === undefined) {
            newBench[firstInstance] = upgradedCharacter
        } else {
            newTeam[firstInstance] = upgradedCharacter
        }
        // Remove the remaining team copies
        teamMatches.forEach(index => {
            if (!(teamMatches[0] === index && teamMatches[0] === firstInstance)) {
                newTeam[index] = null
            }
        })

        // Remove the remaining bench copies
        benchMatches.forEach(index => {
            if (!(teamMatches[0] === undefined && benchMatches[0] === index)) {
                newBench[index] = null
            }
        })
        return upgradedCharacter
    }
    return null
}
