import { baseCharacters, getEvoCharacterById } from "../Data/Characters/characterManager"
import { SHOP_SIZE } from "./constants"

// Returns SHOP_SIZE random base characters from the selected factions, limited to the current tier.
// While tier < 2 a knight is guaranteed, so a new run always has a frontliner available.
export function rollShopOptions(selectedFactions, tier, pool = baseCharacters) {
    const factionCharacters = pool.filter(
        character =>
            selectedFactions.includes(character.race) &&
            character.tier <= tier
    )

    if (factionCharacters.length === 0) {
        return []
    }

    const options = []

    for (let i = 0; i < SHOP_SIZE; i++) {
        const randomIndex = Math.floor(Math.random() * factionCharacters.length)
        options.push(factionCharacters[randomIndex])
    }

    if (tier < 2 && !options.some(char => char.class === "knight")) {
        const knight = factionCharacters.find(char => char.class === "knight")

        if (knight) {
            const randomSlot = Math.floor(Math.random() * SHOP_SIZE)
            options[randomSlot] = knight
        }
    }

    return options
}

// When 3 non-evolved copies of a character exist across team + bench, they merge into
// one evolved character. The first team copy (or, if none, the first bench copy) is
// replaced; the other copies are removed.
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
    }
}
