import { characterDefinitions } from "./characterData";
import { getCharacterById, getEvoCharacterById } from "./characters";
import { getHeroByRace } from "./heroes";

// Enemy waves, tuned with the run simulation (sim/runs.js). There are 4 sets of waves: difficulty normal/hard ×
// variant "he" (the player plays human and/or elf) or "std" (everyone else).
//
// A unit is [slot, class, evolved (0/1), hp, strength]; slot F0-F3 = front row, B0-B3 = back row.
// The stats are fixed and the same for every faction, apart from a small faction correction:
//   waves 1-19: × factionFactor[block][enemy faction] (blocks: waves 1-5, 6-10, 11-15, 16-19)
//   wave 20:    × wave20Factor[enemy faction] of the set
//   every wave: × the set's scale and its factionScale[enemy faction] (default 1; tuned per set
//               with the run simulation; normal and hard separately)
//   wave 20:    × also the set's wave20Scale (default 1), so waves 1-19 and the boss tune apart
// Name, art and skill come from the enemy faction's character of that class; class "hero" is
// the faction's hero (with the hard skill values on hard). With 2 enemy factions (hard) the
// front row is one faction and the back row the other: a unit takes its row's faction
// (character, hero and faction correction). Hard wave 20 has a hero in each row. Race and tier tuning and Rivalry
// don't apply to wave units.
// gold = the gold of that wave (wave 1 = starting gold); winning wave w pays the gold of wave w + 1.

export const factionFactor = [ // [waves 1-5, 6-10, 11-15, 16-19][faction]
  {human:1.02,orc:1,beast:1.06,undead:0.94,dragon:1.01,elf:0.96,dwarf:1.01},
  {human:0.96,orc:1.01,beast:1.03,undead:0.95,dragon:1.05,elf:1,dwarf:1.02},
  {human:0.96,orc:0.99,beast:1.04,undead:1.01,dragon:1.05,elf:0.94,dwarf:1.01},
  {human:0.94,orc:0.99,beast:1.08,undead:1.02,dragon:1.01,elf:0.93,dwarf:1},
];
export const waveBlueprints = {
  normal_std: {
    scale: 1.13,
    factionScale: {human:0.98,elf:0.95,dwarf:1.01,orc:1.01,beast:1.01,undead:1.03,dragon:0.97},
    wave20Factor: {human:0.8,orc:1.06,beast:1.21,undead:1.13,dragon:1.13,elf:0.89,dwarf:0.94},
    waves: [
      { id: 1, gold: 6, units: [["F0","knight",0,45,16]] },
      { id: 2, gold: 5, units: [["F0","knight",0,42,16], ["F1","knight",0,42,16]] },
      { id: 3, gold: 7, units: [["F0","knight",0,48,17], ["F1","knight",0,48,17], ["B0","archer",0,36,19]] },
      { id: 4, gold: 7, units: [["F0","knight",0,47,17], ["F1","knight",0,47,17], ["B0","archer",0,36,19], ["B1","mage",0,35,27]] },
      { id: 5, gold: 8, units: [["F0","knight",1,109,38], ["B0","archer",0,43,23], ["B1","mage",0,42,33]] },
      { id: 6, gold: 9, units: [["F0","knight",0,49,17], ["F1","knight",0,49,17], ["F2","rogue",0,49,28], ["B0","archer",0,37,20], ["B1","mage",0,35,28], ["B2","cleric",0,62,20]] },
      { id: 7, gold: 9, units: [["F0","knight",1,95,33], ["F1","knight",0,49,18], ["F2","rogue",0,49,29], ["B0","archer",0,37,20], ["B1","mage",0,36,29], ["B2","cleric",0,63,20]] },
      { id: 8, gold: 10, units: [["F0","knight",1,97,34], ["F1","knight",0,50,18], ["F2","rogue",0,50,29], ["B0","archer",0,37,21], ["B1","mage",0,36,29], ["B2","cleric",0,64,21], ["B3","mage",0,36,29]] },
      { id: 9, gold: 11, units: [["F0","knight",1,96,33], ["F1","rogue",0,50,29], ["B0","archer",1,77,42], ["B1","mage",0,36,29], ["B2","cleric",0,64,20], ["B3","mage",0,36,29]] },
      { id: 10, gold: 11, units: [["F0","knight",1,109,39], ["F1","rogue",0,56,33], ["F2","paladin",0,92,26], ["B0","archer",0,43,23], ["B1","mage",0,42,33], ["B2","cleric",0,72,23], ["B3","mage",0,42,33]] },
      { id: 11, gold: 12, units: [["F0","knight",1,113,40], ["F1","rogue",0,58,35], ["F2","paladin",0,96,27], ["B0","archer",0,45,24], ["B1","mage",0,43,35], ["B2","cleric",0,75,24], ["B3","summoner",0,61,41]] },
      { id: 12, gold: 13, units: [["F0","rogue",1,112,65], ["F1","monk",0,52,25], ["F2","paladin",0,87,25], ["B0","archer",1,83,44], ["B1","mage",0,39,32], ["B2","cleric",0,69,22], ["B3","summoner",0,56,38]] },
      { id: 13, gold: 13, units: [["F0","rogue",1,108,64], ["F1","monk",1,105,51], ["F2","paladin",0,84,24], ["F3","paladin",0,84,24], ["B0","archer",1,81,43], ["B1","cleric",0,67,22], ["B2","summoner",0,54,37]] },
      { id: 14, gold: 14, units: [["F0","monk",1,122,59], ["F1","paladin",0,99,28], ["F2","paladin",0,99,28], ["B0","archer",1,93,50], ["B1","cleric",0,77,24], ["B2","summoner",0,64,42], ["B3","summoner",0,64,42]] },
      { id: 15, gold: 15, units: [["F0","monk",1,113,55], ["F1","monk",1,113,55], ["F2","paladin",0,91,26], ["F3","paladin",0,91,26], ["B0","cleric",1,142,45], ["B1","summoner",0,58,39], ["B2","summoner",0,58,39]] },
      { id: 16, gold: 15, units: [["F0","monk",1,111,54], ["F1","monk",1,111,54], ["F2","paladin",0,90,26], ["F3","paladin",0,90,26], ["B0","cleric",1,140,44], ["B1","summoner",0,57,39], ["B2","summoner",0,57,39], ["B3","summoner",0,57,39]] },
      { id: 17, gold: 16, units: [["F0","monk",1,106,52], ["F1","monk",0,51,24], ["F2","paladin",0,86,24], ["F3","paladin",0,86,24], ["B0","cleric",1,136,44], ["B1","summoner",1,114,75], ["B2","summoner",0,55,37], ["B3","summoner",0,55,37]] },
      { id: 18, gold: 17, units: [["F0","monk",1,109,52], ["F1","paladin",1,175,50], ["F2","monk",0,51,25], ["F3","paladin",0,88,25], ["B0","cleric",1,138,44], ["B1","summoner",0,56,38], ["B2","mage",0,39,32], ["B3","summoner",0,56,38]] },
      { id: 19, gold: 17, units: [["F0","monk",1,97,47], ["F1","paladin",1,157,45], ["F2","monk",0,47,23], ["F3","paladin",0,78,23], ["B0","cleric",1,123,39], ["B1","summoner",1,103,69], ["B2","mage",0,35,28], ["B3","summoner",0,51,34]] },
      { id: 20, gold: 18, units: [["F0","paladin",1,126,35], ["F1","hero",1,104,67], ["F2","paladin",1,126,35], ["F3","monk",1,78,37], ["B0","cleric",1,98,31], ["B1","summoner",1,83,55]] },
    ],
  },
  normal_he: {
    scale: 1.19,
    factionScale: {human:0.98,elf:0.95,dwarf:1.01,orc:1.01,beast:1.01,undead:1.03,dragon:0.97},
    wave20Factor: {human:0.84,orc:1.04,beast:1.12,undead:1.1,dragon:1.12,elf:0.88,dwarf:0.95},
    waves: [
      { id: 1, gold: 6, units: [["F0","knight",0,46,16]] },
      { id: 2, gold: 5, units: [["F0","knight",0,46,15], ["F1","knight",0,46,15]] },
      { id: 3, gold: 7, units: [["F0","knight",0,48,17], ["F1","knight",0,48,17], ["B0","archer",0,37,20]] },
      { id: 4, gold: 7, units: [["F0","knight",0,48,17], ["F1","knight",0,48,17], ["B0","archer",0,37,19], ["B1","mage",0,36,29]] },
      { id: 5, gold: 8, units: [["F0","knight",1,109,38], ["B0","archer",0,43,23], ["B1","mage",0,41,33]] },
      { id: 6, gold: 9, units: [["F0","knight",0,47,17], ["F1","knight",0,47,17], ["F2","rogue",0,47,28], ["B0","archer",0,36,19], ["B1","mage",0,35,28], ["B2","cleric",0,61,19]] },
      { id: 7, gold: 9, units: [["F0","knight",1,91,32], ["F1","knight",0,47,17], ["F2","rogue",0,47,28], ["B0","archer",0,36,19], ["B1","mage",0,35,28], ["B2","cleric",0,61,19]] },
      { id: 8, gold: 10, units: [["F0","knight",1,95,33], ["F1","knight",0,48,17], ["F2","rogue",0,48,28], ["B0","archer",0,37,20], ["B1","mage",0,36,28], ["B2","cleric",0,63,20], ["B3","mage",0,36,28]] },
      { id: 9, gold: 11, units: [["F0","knight",1,97,34], ["F1","rogue",0,49,29], ["B0","archer",1,78,42], ["B1","mage",0,37,29], ["B2","cleric",0,64,21], ["B3","mage",0,37,29]] },
      { id: 10, gold: 11, units: [["F0","knight",1,110,39], ["F1","rogue",0,56,33], ["F2","paladin",0,92,27], ["B0","archer",0,43,24], ["B1","mage",0,41,33], ["B2","cleric",0,73,24], ["B3","mage",0,41,33]] },
      { id: 11, gold: 12, units: [["F0","knight",1,116,40], ["F1","rogue",0,60,35], ["F2","paladin",0,98,28], ["B0","archer",0,46,24], ["B1","mage",0,44,35], ["B2","cleric",0,77,24], ["B3","summoner",0,63,42]] },
      { id: 12, gold: 13, units: [["F0","rogue",1,112,66], ["F1","monk",0,52,25], ["F2","paladin",0,88,25], ["B0","archer",1,84,45], ["B1","mage",0,40,32], ["B2","cleric",0,69,22], ["B3","summoner",0,56,37]] },
      { id: 13, gold: 13, units: [["F0","rogue",1,107,64], ["F1","monk",1,105,50], ["F2","paladin",0,85,25], ["F3","paladin",0,85,25], ["B0","archer",1,81,44], ["B1","cleric",0,66,21], ["B2","summoner",0,55,36]] },
      { id: 14, gold: 14, units: [["F0","monk",1,121,58], ["F1","paladin",0,98,27], ["F2","paladin",0,98,27], ["B0","archer",1,94,50], ["B1","cleric",0,77,24], ["B2","summoner",0,63,42], ["B3","summoner",0,63,42]] },
      { id: 15, gold: 15, units: [["F0","monk",1,109,53], ["F1","monk",1,109,53], ["F2","paladin",0,89,26], ["F3","paladin",0,89,26], ["B0","cleric",1,139,45], ["B1","summoner",0,57,38], ["B2","summoner",0,57,38]] },
      { id: 16, gold: 15, units: [["F0","monk",1,107,51], ["F1","monk",1,107,51], ["F2","paladin",0,87,25], ["F3","paladin",0,87,25], ["B0","cleric",1,136,43], ["B1","summoner",0,56,37], ["B2","summoner",0,56,37], ["B3","summoner",0,56,37]] },
      { id: 17, gold: 16, units: [["F0","monk",1,102,49], ["F1","monk",0,49,23], ["F2","paladin",0,82,23], ["F3","paladin",0,82,23], ["B0","cleric",1,129,42], ["B1","summoner",1,109,73], ["B2","summoner",0,53,35], ["B3","summoner",0,53,35]] },
      { id: 18, gold: 17, units: [["F0","monk",1,105,50], ["F1","paladin",1,170,48], ["F2","monk",0,50,25], ["F3","paladin",0,85,25], ["B0","cleric",1,133,42], ["B1","summoner",0,55,36], ["B2","mage",0,38,30], ["B3","summoner",0,55,36]] },
      { id: 19, gold: 17, units: [["F0","monk",1,93,45], ["F1","paladin",1,150,43], ["F2","monk",0,44,22], ["F3","paladin",0,75,22], ["B0","cleric",1,117,37], ["B1","summoner",1,99,66], ["B2","mage",0,34,27], ["B3","summoner",0,48,32]] },
      { id: 20, gold: 18, units: [["F0","paladin",1,124,36], ["F1","hero",1,103,66], ["F2","paladin",1,124,36], ["F3","monk",1,76,37], ["B0","cleric",1,96,30], ["B1","summoner",1,81,54]] },
    ],
  },
  hard_std: {
    scale: 1.09,
    wave20Scale: 0.88,
    factionScale: { human: 0.95, elf: 0.95, orc: 1.02, beast: 1.04 },
    wave20Factor: {human:0.75,orc:1.08,beast:1.21,undead:1.13,dragon:1.15,elf:0.88,dwarf:0.96},
    waves: [
      { id: 1, gold: 6, units: [["F0","knight",0,46,17]] },
      { id: 2, gold: 5, units: [["F0","knight",0,45,17], ["F1","knight",0,45,17]] },
      { id: 3, gold: 7, units: [["F0","knight",0,51,18], ["F1","knight",0,51,18], ["B0","archer",0,39,21]] },
      { id: 4, gold: 7, units: [["F0","knight",0,50,18], ["F1","knight",0,50,18], ["B0","archer",0,38,21], ["B1","mage",0,37,29]] },
      { id: 5, gold: 8, units: [["F0","knight",1,115,40], ["B0","archer",0,46,25], ["B1","mage",0,43,35]] },
      { id: 6, gold: 9, units: [["F0","knight",0,51,19], ["F1","knight",0,51,19], ["F2","rogue",0,51,30], ["B0","archer",0,39,21], ["B1","mage",0,38,30], ["B2","cleric",0,66,21]] },
      { id: 7, gold: 9, units: [["F0","knight",1,101,35], ["F1","knight",0,52,19], ["F2","rogue",0,52,30], ["B0","archer",0,40,21], ["B1","mage",0,39,30], ["B2","cleric",0,67,21]] },
      { id: 8, gold: 10, units: [["F0","knight",1,101,36], ["F1","knight",0,51,19], ["F2","rogue",0,51,31], ["B0","archer",0,39,22], ["B1","mage",0,38,31], ["B2","cleric",0,67,22], ["B3","mage",0,38,31]] },
      { id: 9, gold: 11, units: [["F0","knight",1,102,37], ["F1","rogue",0,53,31], ["B0","archer",1,83,45], ["B1","mage",0,39,31], ["B2","cleric",0,68,21], ["B3","mage",0,39,31]] },
      { id: 10, gold: 11, units: [["F0","knight",1,115,41], ["F1","rogue",0,59,35], ["F2","paladin",0,98,27], ["B0","archer",0,45,24], ["B1","mage",0,44,35], ["B2","cleric",0,76,24], ["B3","mage",0,44,35]] },
      { id: 11, gold: 12, units: [["F0","knight",1,120,43], ["F1","rogue",0,62,37], ["F2","paladin",0,101,28], ["B0","archer",0,47,25], ["B1","mage",0,46,37], ["B2","cleric",0,79,25], ["B3","summoner",0,65,44]] },
      { id: 12, gold: 13, units: [["F0","rogue",1,119,70], ["F1","monk",0,55,27], ["F2","paladin",0,94,27], ["B0","archer",1,88,48], ["B1","mage",0,42,33], ["B2","cleric",0,73,23], ["B3","summoner",0,60,40]] },
      { id: 13, gold: 13, units: [["F0","rogue",1,116,68], ["F1","monk",1,111,54], ["F2","paladin",0,90,25], ["F3","paladin",0,90,25], ["B0","archer",1,86,47], ["B1","cleric",0,71,22], ["B2","summoner",0,58,38]] },
      { id: 14, gold: 14, units: [["F0","monk",1,129,62], ["F1","paladin",0,104,30], ["F2","paladin",0,104,30], ["B0","archer",1,99,54], ["B1","cleric",0,82,26], ["B2","summoner",0,67,45], ["B3","summoner",0,67,45]] },
      { id: 15, gold: 15, units: [["F0","monk",1,120,58], ["F1","monk",1,120,58], ["F2","paladin",0,97,28], ["F3","paladin",0,97,28], ["B0","cleric",1,152,49], ["B1","summoner",0,63,41], ["B2","summoner",0,63,41]] },
      { id: 16, gold: 15, units: [["F0","monk",1,117,56], ["F1","monk",1,117,56], ["F2","paladin",0,95,27], ["F3","paladin",0,95,27], ["B0","cleric",1,149,48], ["B1","summoner",0,61,40], ["B2","summoner",0,61,40], ["B3","summoner",0,61,40]] },
      { id: 17, gold: 16, units: [["F0","monk",1,113,55], ["F1","monk",0,54,26], ["F2","paladin",0,91,26], ["F3","paladin",0,91,26], ["B0","cleric",1,144,45], ["B1","summoner",1,120,80], ["B2","summoner",0,58,39], ["B3","summoner",0,58,39]] },
      { id: 18, gold: 17, units: [["F0","monk",1,115,55], ["F1","paladin",1,186,53], ["F2","monk",0,54,27], ["F3","paladin",0,93,27], ["B0","cleric",1,147,46], ["B1","summoner",0,60,40], ["B2","mage",0,42,33], ["B3","summoner",0,60,40]] },
      { id: 19, gold: 17, units: [["F0","monk",1,103,50], ["F1","paladin",1,166,47], ["F2","monk",0,49,24], ["F3","paladin",0,83,24], ["B0","cleric",1,130,41], ["B1","summoner",1,109,73], ["B2","mage",0,37,30], ["B3","summoner",0,53,36]] },
      { id: 20, gold: 18, units: [["F0","paladin",1,122,35], ["F1","hero",1,135,87], ["F2","paladin",1,122,35], ["F3","monk",1,75,37], ["B0","cleric",1,96,31], ["B1","hero",1,135,87]] },
    ],
  },
  hard_he: {
    scale: 1.11,
    wave20Scale: 0.92,
    factionScale: { human: 0.95, elf: 0.95, orc: 1.02, beast: 1.04 },
    wave20Factor: {human:0.8,orc:1.06,beast:1.17,undead:1.09,dragon:1.14,elf:0.88,dwarf:0.97},
    waves: [
      { id: 1, gold: 6, units: [["F0","knight",0,49,17]] },
      { id: 2, gold: 5, units: [["F0","knight",0,47,17], ["F1","knight",0,47,17]] },
      { id: 3, gold: 7, units: [["F0","knight",0,53,18], ["F1","knight",0,53,18], ["B0","archer",0,41,21]] },
      { id: 4, gold: 7, units: [["F0","knight",0,52,18], ["F1","knight",0,52,18], ["B0","archer",0,39,21], ["B1","mage",0,38,30]] },
      { id: 5, gold: 8, units: [["F0","knight",1,114,40], ["B0","archer",0,45,25], ["B1","mage",0,43,34]] },
      { id: 6, gold: 9, units: [["F0","knight",0,50,18], ["F1","knight",0,50,18], ["F2","rogue",0,50,29], ["B0","archer",0,38,21], ["B1","mage",0,37,29], ["B2","cleric",0,65,21]] },
      { id: 7, gold: 9, units: [["F0","knight",1,99,35], ["F1","knight",0,51,18], ["F2","rogue",0,51,29], ["B0","archer",0,39,20], ["B1","mage",0,38,29], ["B2","cleric",0,65,20]] },
      { id: 8, gold: 10, units: [["F0","knight",1,101,35], ["F1","knight",0,51,18], ["F2","rogue",0,51,30], ["B0","archer",0,39,21], ["B1","mage",0,38,30], ["B2","cleric",0,67,21], ["B3","mage",0,38,30]] },
      { id: 9, gold: 11, units: [["F0","knight",1,104,37], ["F1","rogue",0,54,32], ["B0","archer",1,85,45], ["B1","mage",0,39,32], ["B2","cleric",0,69,22], ["B3","mage",0,39,32]] },
      { id: 10, gold: 11, units: [["F0","knight",1,117,41], ["F1","rogue",0,60,35], ["F2","paladin",0,99,28], ["B0","archer",0,45,25], ["B1","mage",0,44,35], ["B2","cleric",0,77,25], ["B3","mage",0,44,35]] },
      { id: 11, gold: 12, units: [["F0","knight",1,123,43], ["F1","rogue",0,63,37], ["F2","paladin",0,104,30], ["B0","archer",0,49,26], ["B1","mage",0,47,37], ["B2","cleric",0,81,26], ["B3","summoner",0,67,44]] },
      { id: 12, gold: 13, units: [["F0","rogue",1,120,71], ["F1","monk",0,55,27], ["F2","paladin",0,95,27], ["B0","archer",1,91,49], ["B1","mage",0,42,34], ["B2","cleric",0,74,23], ["B3","summoner",0,61,41]] },
      { id: 13, gold: 13, units: [["F0","rogue",1,116,68], ["F1","monk",1,113,55], ["F2","paladin",0,92,26], ["F3","paladin",0,92,26], ["B0","archer",1,87,47], ["B1","cleric",0,71,22], ["B2","summoner",0,59,39]] },
      { id: 14, gold: 14, units: [["F0","monk",1,130,63], ["F1","paladin",0,105,30], ["F2","paladin",0,105,30], ["B0","archer",1,100,53], ["B1","cleric",0,83,26], ["B2","summoner",0,67,45], ["B3","summoner",0,67,45]] },
      { id: 15, gold: 15, units: [["F0","monk",1,118,58], ["F1","monk",1,118,58], ["F2","paladin",0,96,27], ["F3","paladin",0,96,27], ["B0","cleric",1,151,49], ["B1","summoner",0,62,41], ["B2","summoner",0,62,41]] },
      { id: 16, gold: 15, units: [["F0","monk",1,114,56], ["F1","monk",1,114,56], ["F2","paladin",0,93,26], ["F3","paladin",0,93,26], ["B0","cleric",1,146,47], ["B1","summoner",0,60,39], ["B2","summoner",0,60,39], ["B3","summoner",0,60,39]] },
      { id: 17, gold: 16, units: [["F0","monk",1,109,53], ["F1","monk",0,53,26], ["F2","paladin",0,88,26], ["F3","paladin",0,88,26], ["B0","cleric",1,138,44], ["B1","summoner",1,116,77], ["B2","summoner",0,57,38], ["B3","summoner",0,57,38]] },
      { id: 18, gold: 17, units: [["F0","monk",1,112,54], ["F1","paladin",1,181,52], ["F2","monk",0,53,26], ["F3","paladin",0,91,26], ["B0","cleric",1,142,45], ["B1","summoner",0,58,39], ["B2","mage",0,41,32], ["B3","summoner",0,58,39]] },
      { id: 19, gold: 17, units: [["F0","monk",1,100,48], ["F1","paladin",1,161,46], ["F2","monk",0,48,23], ["F3","paladin",0,80,23], ["B0","cleric",1,126,40], ["B1","summoner",1,106,71], ["B2","mage",0,36,29], ["B3","summoner",0,52,34]] },
      { id: 20, gold: 18, units: [["F0","paladin",1,120,35], ["F1","hero",1,133,86], ["F2","paladin",1,120,35], ["F3","monk",1,75,36], ["B0","cleric",1,94,30], ["B1","hero",1,133,86]] },
    ],
  },
};

export const BLUEPRINT_KEYS = Object.keys(waveBlueprints);
export const DEFAULT_BLUEPRINT = "normal_std";

// The set of waves for a run, e.g. "hard_he" (the test difficulty uses the normal waves)
export function blueprintKey(difficulty, playerFactions) {
  if (difficulty === "test") difficulty = "normal";
  const variant = playerFactions.some((faction) => faction === "human" || faction === "elf") ? "he" : "std";
  return `${difficulty}_${variant}`;
}

const wavesOf = (key) => (waveBlueprints[key] ?? waveBlueprints[DEFAULT_BLUEPRINT]).waves;

// The gold for winning a wave: the gold of the next wave (0 after the last one).
// Every set uses the same gold curve.
export function waveReward(waveId, key = DEFAULT_BLUEPRINT) {
  return wavesOf(key).find((wave) => wave.id === waveId + 1)?.gold ?? 0;
}

export const waveGold = (key = DEFAULT_BLUEPRINT) => wavesOf(key).map((wave) => wave.gold);

const blockOf = (waveId) => Math.min(3, Math.floor((waveId - 1) / 5));

export function factionFactorFor(waveId, faction, key = DEFAULT_BLUEPRINT) {
  const set = waveBlueprints[key];
  const base = waveId >= 20 ? set.wave20Factor[faction] : factionFactor[blockOf(waveId)][faction];
  const boss = waveId >= 20 ? (set.wave20Scale ?? 1) : 1;
  return base * boss * (set.scale ?? 1) * (set.factionScale?.[faction] ?? 1);
}

function slotIndex(slot) {
  if (!/^[FB][0-3]$/.test(slot)) throw new Error(`Unknown slot "${slot}"`);
  return (slot[0] === "F" ? 0 : 4) + Number(slot[1]);
}

function characterFor(faction, className, evolved) {
  if (className === "hero") return getHeroByRace(faction);
  const definition = characterDefinitions.find((d) => d.race === faction && d.class === className);
  if (!definition) throw new Error(`No "${className}" for faction "${faction}"`);
  return evolved ? getEvoCharacterById(definition.id) : getCharacterById(definition.id);
}

// A wave: { id, gold, team } with team = 8 slots (front 0-3, back 4-7), null where nobody stands.
// factions: one enemy faction, or [front row faction, back row faction]
export function getWave(waveId, factions, key = DEFAULT_BLUEPRINT) {
  const blueprint = wavesOf(key).find((wave) => wave.id === waveId);
  if (!blueprint) return null;
  const [front, back = front] = [].concat(factions);
  for (const faction of [front, back]) {
    if (factionFactor[0][faction] === undefined) throw new Error(`Unknown faction "${faction}"`);
  }

  const hard = key.startsWith("hard");
  const team = Array(8).fill(null);

  for (const [slot, className, evolved, hp, strength] of blueprint.units) {
    const faction = slot.startsWith("F") ? front : back;
    const f = factionFactorFor(waveId, faction, key);
    const character = characterFor(faction, className, evolved === 1);
    team[slotIndex(slot)] = {
      ...character,
      hp: Math.max(1, Math.round(hp * f)),
      strength: Math.max(1, Math.round(strength * f)),
      blueprint: true,
      ...(character.hero && hard ? { hard: true } : {}),
    };
  }

  return { id: blueprint.id, gold: blueprint.gold, team };
}
