import * as gameData from "./characterData";

// Builds every base and evolved character from the data (exported so the roster can
// also be built from another configuration, e.g. for balance testing).
//   hp       = round(class hp × race hpMult × √tier multiplier), the same for strength
//            (+ the character's hpBonus, if any)
//   evolved  = round(base stat × the class's evoFactor)
export function buildRoster(data = gameData) {
  const { baseSellValue, evoSellValue, basePrice, classStats, raceModifiers, tierMultipliers, characterDefinitions } = data;

  function generatedStats(className, race, evolved, hpBonus = 0) {
    const classData = classStats[className];
    const raceData = raceModifiers[race];
    const tuning = Math.sqrt(tierMultipliers?.[race]?.[classData.tier] ?? 1);

    const hp = Math.round(classData.hp * raceData.hpMult * tuning) + hpBonus;
    const strength = Math.round(classData.strength * raceData.strMult * tuning);
    const factor = evolved ? classData.evoFactor : 1;

    return {
      hp: Math.round(hp * factor),
      strength: Math.round(strength * factor),
      price: evolved ? undefined : basePrice[classData.tier] + raceData.priceMod + (raceData.tierPriceMod?.[classData.tier] ?? 0),
      tier: classData.tier,
    };
  }

  const baseCharacters = characterDefinitions.map((char) => {
    const stats = generatedStats(char.class, char.race, false, char.hpBonus);
    return {
      id: char.id,
      name: char.name,
      race: char.race,
      class: char.class,
      hp: stats.hp,
      strength: stats.strength,
      price: stats.price,
      tier: stats.tier,
      sellValue: baseSellValue,
      evolved: false,
      image: char.image,
      detailImage: char.detailImage,
    };
  });

  const evolutionCharacters = characterDefinitions.map((char) => {
    const stats = generatedStats(char.class, char.race, true, char.hpBonus);
    return {
      id: char.id,
      name: char.evoName,
      race: char.race,
      class: char.class,
      hp: stats.hp,
      strength: stats.strength,
      sellValue: evoSellValue,
      evolved: true,
      image: char.evoImage,
      detailImage: char.evoDetailImage,
    };
  });

  return { baseCharacters, evolutionCharacters };
}

export const { baseCharacters, evolutionCharacters } = buildRoster();

export const factions = [
  "human",
  "elf",
  "dwarf",
  "orc",
  "beast",
  "undead",
  "dragon",
];

export function getCharacterById(id) {
  const character = baseCharacters.find((character) => character.id === id);

  if (!character) {
    return null;
  }

  return { ...character };
}

export function getEvoCharacterById(id) {
  const character = evolutionCharacters.find(
    (character) => character.id === id,
  );

  return character ? { ...character } : null;
}

const imageCache = {};

// Only the small card images (shop, boards, glossary). The large detail images load when a
// detail is opened: preloading all of them took ±20 MB (as PNG ±180 MB) and pushed the cards
// and the opened detail to the back of the queue.
function preloadImages() {
  // Image only exists in the browser (not in Node/Vitest).
  if (typeof Image === "undefined") return;

  gameData.characterDefinitions.forEach((character) => {
    const images = [character.image, character.evoImage];

    images.forEach((src) => {
      if (!src) return;

      const img = new Image();
      img.src = src;
      imageCache[src] = img;
    });
  });
}

preloadImages();
