import * as gameData from "./characterData";

// Class stats before the race multipliers. An evolved unit gets its class's fixed
// evoFactor on both hp and strength: evoHp = round(hp × evoFactor), same for strength.
function classStatsFor(classData, evolved) {
  if (!evolved) return { hp: classData.hp, strength: classData.strength };
  return {
    hp: Math.round(classData.hp * classData.evoFactor),
    strength: Math.round(classData.strength * classData.evoFactor),
  };
}

// Builds every base and evolved character from the data (exported so the roster can
// also be built from another configuration, e.g. for balance testing).
export function buildRoster(data = gameData) {
  const { baseSellValue, evoSellValue, basePrice, classStats, raceModifiers, characterDefinitions } = data;

  function generatedStats(className, race, evolved) {
    const classData = classStats[className];
    const raceData = raceModifiers[race];
    const base = classStatsFor(classData, evolved);

    return {
      hp: Math.round(base.hp * raceData.hpMult),
      strength: Math.round(base.strength * raceData.strMult),
      price: evolved ? undefined : basePrice[classData.tier] + raceData.priceMod,
      tier: classData.tier,
    };
  }

  const baseCharacters = characterDefinitions.map((char) => {
    const stats = generatedStats(char.class, char.race, false);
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
    const stats = generatedStats(char.class, char.race, true);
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

function preloadImages() {
  // Image only exists in the browser (not in Node/Vitest).
  if (typeof Image === "undefined") return;

  gameData.characterDefinitions.forEach((character) => {
    const images = [
      character.image,
      character.detailImage,
      character.evoImage,
      character.evoDetailImage,
    ];

    images.forEach((src) => {
      if (!src) return;

      const img = new Image();
      img.src = src;
      imageCache[src] = img;
    });
  });
}

preloadImages();
