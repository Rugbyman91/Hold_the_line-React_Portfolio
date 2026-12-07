import { evolutionCharacters } from "./characters"

// One hero per faction, forged from 3 evolved characters (the recipe, character ids;
// a repeated id means 2 copies). Heroes count as evolved and are never sold in the shop.
//   hp/strength = round(0.6 × the sum of the recipe's evolved stats)
//   skills: see characterSkills 101-107 in src/game/skills/skills.js
export const HERO_SELL_VALUE = 9
export const HERO_STAT_SHARE = 0.6

export const heroDefinitions = [
  { id: 101, race: "human", name: "Archon of Flame", file: "archon-of-flame", recipe: [3, 4, 6] },
  { id: 102, race: "orc", name: "Blood King", file: "blood-king", recipe: [14, 9, 9] },
  { id: 103, race: "beast", name: "Primal Titan", file: "primal-titan", recipe: [17, 19, 22] },
  { id: 104, race: "undead", name: "Hollow King", file: "hollow-king", recipe: [27, 27, 25] },
  { id: 105, race: "dragon", name: "Chromatic Sovereign", file: "chromatic-sovereign", recipe: [34, 35, 37] },
  { id: 106, race: "elf", name: "Heart of the Grove", file: "heart-of-the-grove", recipe: [43, 44, 48] },
  { id: 107, race: "dwarf", name: "Stonefather", file: "stonefather", recipe: [49, 54, 54] },
]

const evolvedById = id => evolutionCharacters.find(character => character.id === id)

export function buildHero(definition, evolved = evolutionCharacters) {
  const parts = definition.recipe.map(id => evolved.find(character => character.id === id))
  const sum = stat => parts.reduce((total, part) => total + part[stat], 0)
  return {
    id: definition.id,
    name: definition.name,
    race: definition.race,
    class: "hero",
    hero: true,
    hp: Math.round(HERO_STAT_SHARE * sum("hp")),
    strength: Math.round(HERO_STAT_SHARE * sum("strength")),
    sellValue: HERO_SELL_VALUE,
    evolved: true,
    recipe: definition.recipe,
    image: `./cardimages/cards/${definition.file}.webp`,
    detailImage: `./cardimages/${definition.file}-full.webp`,
  }
}

export const heroes = heroDefinitions.map(definition => buildHero(definition))

export function getHeroByRace(race) {
  const hero = heroes.find(h => h.race === race)
  return hero ? { ...hero } : null
}

export function getHeroById(id) {
  const hero = heroes.find(h => h.id === id)
  return hero ? { ...hero } : null
}

// The names of a recipe's ingredients, e.g. ["Lich King", "Lich King", "Bone Lord"]
export const recipeNames = hero => hero.recipe.map(id => evolvedById(id).name)

// Every unit with where it stands: { unit, source: "team" | "bench", index }.
// The team (front row before back row, left to right) comes before the bench.
function positions(team, bench) {
  return [
    ...team.map((unit, index) => ({ unit, source: "team", index })),
    ...bench.map((unit, index) => ({ unit, source: "bench", index })),
  ].filter(position => position.unit)
}

// Per recipe ingredient: where the player has an evolved copy (team or bench), or null.
// A repeated ingredient needs as many copies.
export function recipeProgress(hero, team, bench = []) {
  const used = []
  return hero.recipe.map(id => {
    const found = positions(team, bench)
      .find(p => p.unit.id === id && p.unit.evolved && !p.unit.hero && !used.includes(p.source + p.index))
    if (!found) return null
    used.push(found.source + found.index)
    return { source: found.source, index: found.index }
  })
}

// The heroes of the given factions with the player's progress:
//   have   ingredients owned (0-3)
//   owned  the hero is already on the team or bench (one of each)
//   ready  every ingredient owned and the hero not yet: it can be summoned
export function heroProgress(races, team, bench = []) {
  return heroes
    .filter(hero => races.includes(hero.race))
    .map(hero => {
      const parts = recipeProgress(hero, team, bench)
      const owned = positions(team, bench).some(p => p.unit.hero && p.unit.id === hero.id)
      const have = parts.filter(Boolean).length
      return { hero, parts, have, owned, ready: !owned && have === parts.length }
    })
}

// The heroes that can be summoned right now (any faction)
export const availableHeroes = (team, bench = []) =>
  heroProgress(heroes.map(hero => hero.race), team, bench).filter(progress => progress.ready)

// Summoning: the hero takes the place of the first ingredient (team before bench), the other
// ingredients disappear. Returns the new { team, bench }, or null when it cannot be summoned.
export function forgeHero(team, bench, heroId) {
  const option = availableHeroes(team, bench).find(({ hero }) => hero.id === heroId)
  if (!option) return null

  const boards = { team: [...team], bench: [...bench] }
  const order = p => (p.source === "team" ? 0 : 100) + p.index
  const [first, ...rest] = [...option.parts].sort((a, b) => order(a) - order(b))
  boards[first.source][first.index] = { ...option.hero }
  rest.forEach(({ source, index }) => { boards[source][index] = null })
  return boards
}
