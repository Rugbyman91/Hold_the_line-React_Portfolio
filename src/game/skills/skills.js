// Every skill = a trigger + a list of actions.
// action = { effect, target, base?, value?, ...extra params }
// evo = fields that override every action for an evolved character.
//
// Triggers: battleStart, onTurn, onAttack, onHit, onKill, allyDeath, enemyDeath, anyDeath
// Statuses: shield, poison, stun, taunt, flying, revive, berserk (each stack = 1 extra attack per turn)
// onTurn = at the start of each of the unit's own turns (also when it is stunned).
// "every: n" = only fires every n-th time the trigger goes off.
// Battles are short, so skills that should work regularly use onTurn.
//
// description / evoDescription are shown in the detail screen.

// Tokens take the race of their summoner unless stated otherwise, and use the same skills.
// row = preferred row; when it is full, the other row.
export const TOKENS = {
    militia: { name: "Militia", plural: "Militia", row: "front", hp: 15, strength: 6, skills: ["shieldWall"] },
    ancestor: { name: "Ancestor", plural: "Ancestors", row: "back", hp: 10, strength: 15 },
    wolfPup: { name: "Wolf Pup", plural: "Wolf Pups", row: "front", hp: 12, strength: 6 },
    skeleton: { name: "Skeleton", plural: "Skeletons", row: "front", race: "undead", hp: 10, strength: 6 },
    sprite: { name: "Sprite", plural: "Sprites", row: "back", hp: 8, strength: 2, skills: ["bless"] },
    golem: { name: "Golem", plural: "Golems", row: "front", hp: 30, strength: 5, skills: ["taunt"] },
}

export const SKILLS = {
    // --- Shields / defence ---
    shieldWall: {
        name: "Shield Wall",
        description: "Starts with a shield, and so do adjacent allies.",
        evoDescription: "Starts with 2 shields, and so do adjacent allies.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "shield", target: "aroundSelf", radius: 1, value: 1 }],
        evo: { value: 2 },
    },
    defender: {
        name: "Defender",
        description: "Taunts and starts with a shield.",
        evoDescription: "Taunts and starts with 2 shields.",
        trigger: "battleStart",
        actions: [
            { effect: "status", status: "taunt", target: "self", value: 1 },
            { effect: "status", status: "shield", target: "self", value: 1 },
        ],
        evo: { value: 2 },
    },
    taunt: {
        name: "Taunt",
        description: "Enemies are forced to target this unit while it stands in the frontline.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "taunt", target: "self", value: 1 }],
    },
    crystalWard: {
        name: "Crystal Ward",
        description: "Every 3rd turn, shields all allies.",
        evoDescription: "Every 2nd turn, shields all allies.",
        trigger: "onTurn",
        every: 3,
        actions: [{ effect: "status", status: "shield", target: "allAllies", value: 1 }],
        evo: { every: 2 },
    },
    radiance: {
        name: "Radiance",
        description: "Every 2nd turn, shields the weakest ally.",
        evoDescription: "Every turn, shields the weakest ally.",
        trigger: "onTurn",
        every: 2,
        actions: [{ effect: "status", status: "shield", target: "weakestAlly", value: 1 }],
        evo: { every: 1 },
    },
    reassemble: {
        name: "Reassemble",
        description: "Returns once with a third of its health.",
        evoDescription: "Returns once with 60% of its health.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "revive", target: "self", value: 0.33 }],
        evo: { value: 0.6 },
    },

    // --- Extra damage on an attack ---
    stabThrough: {
        name: "Stab Through",
        description: "Also hits the enemy behind the target for half damage.",
        evoDescription: "Also hits the enemy behind the target for 80% damage.",
        trigger: "onAttack",
        actions: [{ effect: "damage", target: "behindTarget", base: "strength", value: 0.5 }],
        evo: { value: 0.8 },
    },
    bomb: {
        name: "Bomb",
        description: "Hits enemies next to the target for half damage.",
        evoDescription: "Hits enemies next to the target for 75% damage.",
        trigger: "onAttack",
        actions: [{ effect: "damage", target: "aroundTarget", radius: 1, skipCenter: true, base: "strength", value: 0.5 }],
        evo: { value: 0.75 },
    },
    bloodMagic: {
        name: "Blood Magic",
        description: "Pays 5% of its health to hit enemies next to the target for 75% damage.",
        trigger: "onAttack",
        actions: [
            { effect: "damage", target: "self", base: "maxHp", value: 0.05 },
            { effect: "damage", target: "aroundTarget", radius: 1, skipCenter: true, base: "strength", value: 0.75 },
        ],
    },
    chainLightning: {
        name: "Chain Lightning",
        description: "Also hits 2 random enemies for 40% damage.",
        evoDescription: "Also hits 3 random enemies for 40% damage.",
        trigger: "onAttack",
        actions: [{ effect: "damage", target: "randomEnemy", count: 2, base: "strength", value: 0.4 }],
        evo: { count: 3 },
    },
    fireBreath: {
        name: "Fire Breath",
        description: "Hits enemies next to the target for half damage and burns them (poison 2).",
        evoDescription: "Hits enemies up to 2 places from the target for half damage and burns them (poison 2).",
        trigger: "onAttack",
        actions: [
            { effect: "damage", target: "aroundTarget", radius: 1, skipCenter: true, base: "strength", value: 0.5 },
            { effect: "status", status: "poison", target: "previous", value: 2, stack: true },
        ],
        evo: { radius: 2 },
    },
    poisonShot: {
        name: "Rot Arrow",
        description: "Attacks poison the target (poison 2).",
        evoDescription: "Attacks poison the target (poison 3).",
        trigger: "onAttack",
        actions: [{ effect: "status", status: "poison", target: "target", value: 2, stack: true }],
        evo: { value: 3 },
    },
    lifeDrain: {
        name: "Life Drain",
        description: "Heals for half the damage dealt.",
        evoDescription: "Heals for 80% of the damage dealt.",
        trigger: "onAttack",
        actions: [{ effect: "heal", target: "self", base: "damage", value: 0.5 }],
        evo: { value: 0.8 },
    },
    wither: {
        name: "Wither",
        description: "Attacks permanently lower the target's strength by 2.",
        evoDescription: "Attacks permanently lower the target's strength by 4.",
        trigger: "onAttack",
        actions: [{ effect: "buff", stat: "strength", target: "target", value: -2 }],
        evo: { value: -4 },
    },
    frenzy: {
        name: "Frenzy",
        description: "Gains 1 strength with every attack.",
        evoDescription: "Gains 2 strength with every attack.",
        trigger: "onAttack",
        actions: [{ effect: "buff", stat: "strength", target: "self", value: 1 }],
        evo: { value: 2 },
    },
    entangle: {
        name: "Entangle",
        description: "Every 2nd attack stuns the target for a turn.",
        trigger: "onAttack",
        every: 2,
        actions: [{ effect: "status", status: "stun", target: "target", value: 1 }],
    },
    berserk: {
        name: "Berserk",
        description: "Attacks twice every turn.",
        evoDescription: "Attacks three times every turn.",
        trigger: "battleStart",
        // Every stack of the berserk status = 1 extra attack per turn (see takeTurn)
        actions: [{ effect: "status", status: "berserk", target: "self", value: 1 }],
        evo: { value: 2 },
    },
    push: {
        name: "Push",
        description: "Pushes the target to the other row.",
        trigger: "onAttack",
        actions: [{ effect: "push", target: "target" }],
    },

    // --- Before the battle ---
    backstab: {
        name: "Backstab",
        description: "Before battle, hits a random backline enemy for half strength.",
        evoDescription: "Before battle, hits a random backline enemy for full strength.",
        trigger: "battleStart",
        actions: [{ effect: "damage", target: "randomEnemyBack", base: "strength", value: 0.5 }],
        evo: { value: 1 },
    },
    ambush: {
        name: "Ambush",
        description: "Before battle, hits 2 random backline enemies for 40% strength.",
        evoDescription: "Before battle, hits 2 random backline enemies for 60% strength.",
        trigger: "battleStart",
        actions: [{ effect: "damage", target: "randomEnemyBack", count: 2, base: "strength", value: 0.4 }],
        evo: { value: 0.6 },
    },
    suckerpunch: {
        name: "Suckerpunch",
        description: "Before battle, hits a random frontline enemy for half strength.",
        evoDescription: "Before battle, hits a random frontline enemy for full strength.",
        trigger: "battleStart",
        actions: [{ effect: "damage", target: "randomEnemyFront", base: "strength", value: 0.5 }],
        evo: { value: 1 },
    },
    volley: {
        name: "Volley",
        description: "Before battle, hits a random enemy for half strength.",
        evoDescription: "Before battle, hits 2 random enemies for half strength.",
        trigger: "battleStart",
        actions: [{ effect: "damage", target: "randomEnemy", base: "strength", value: 0.5 }],
        evo: { count: 2 },
    },
    venomPounce: {
        name: "Venom Pounce",
        description: "Before battle, hits a random backline enemy for half strength and poisons it (poison 3).",
        trigger: "battleStart",
        actions: [
            { effect: "damage", target: "randomEnemyBack", base: "strength", value: 0.5 },
            { effect: "status", status: "poison", target: "previous", value: 3, stack: true },
        ],
    },
    plague: {
        name: "Plague",
        description: "Before battle, poisons all enemies (poison 2).",
        evoDescription: "Before battle, poisons all enemies (poison 3).",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "poison", target: "allEnemies", value: 2, stack: true }],
        evo: { value: 3 },
    },
    flying: {
        name: "Flying",
        description: "Attacks the enemy backline, even while its frontline still stands.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "flying", target: "self", value: 1 }],
    },

    // --- Buffs and debuffs ---
    warCry: {
        name: "War Cry",
        description: "Before battle, allies of the same race gain 3 strength.",
        evoDescription: "Before battle, allies of the same race gain 5 strength.",
        trigger: "battleStart",
        actions: [{ effect: "buff", stat: "strength", target: "alliesOfRace", value: 3 }],
        evo: { value: 5 },
    },
    warDrums: {
        name: "War Drums",
        description: "Before battle, all allies gain 2 strength.",
        evoDescription: "Before battle, all allies gain 4 strength.",
        trigger: "battleStart",
        actions: [{ effect: "buff", stat: "strength", target: "allAllies", value: 2 }],
        evo: { value: 4 },
    },
    packHunter: {
        name: "Pack Hunter",
        description: "Before battle, gains 2 strength for every other ally of the same race.",
        evoDescription: "Before battle, gains 3 strength for every other ally of the same race.",
        trigger: "battleStart",
        actions: [{ effect: "buff", stat: "strength", target: "self", base: "raceCount", value: 2 }],
        evo: { value: 3 },
    },
    runeOfPower: {
        name: "Rune of Power",
        description: "Before battle, a random ally gains 4 strength.",
        evoDescription: "Before battle, 2 random allies gain 4 strength.",
        trigger: "battleStart",
        actions: [{ effect: "buff", stat: "strength", target: "randomAlly", value: 4 }],
        evo: { count: 2 },
    },
    dreadPresence: {
        name: "Dread Presence",
        description: "Before battle, all enemies lose 3 strength.",
        evoDescription: "Before battle, all enemies lose 5 strength.",
        trigger: "battleStart",
        actions: [{ effect: "buff", stat: "strength", target: "allEnemies", value: -3 }],
        evo: { value: -5 },
    },
    hex: {
        name: "Hex",
        description: "When an ally dies, allies of the same race gain 2 strength.",
        evoDescription: "When an ally dies, allies of the same race gain 3 strength.",
        trigger: "allyDeath",
        actions: [{ effect: "buff", stat: "strength", target: "alliesOfRace", value: 2 }],
        evo: { value: 3 },
    },

    // --- Reactions ---
    rage: {
        name: "Rage",
        description: "Gains 2 strength when hit.",
        evoDescription: "Gains 3 strength when hit.",
        trigger: "onHit",
        actions: [{ effect: "buff", stat: "strength", target: "self", value: 2 }],
        evo: { value: 3 },
    },
    thorns: {
        name: "Thorns",
        description: "Reflects 30% of the damage it takes.",
        evoDescription: "Reflects 50% of the damage it takes.",
        trigger: "onHit",
        actions: [{ effect: "damage", target: "attacker", base: "damage", value: 0.3 }],
        evo: { value: 0.5 },
    },
    riposte: {
        name: "Riposte",
        description: "When hit, strikes back for half strength.",
        evoDescription: "When hit, strikes back for 80% strength.",
        trigger: "onHit",
        actions: [{ effect: "damage", target: "attacker", base: "strength", value: 0.5 }],
        evo: { value: 0.8 },
    },

    // --- Healing ---
    bless: {
        name: "Bless",
        description: "Every 2nd turn, heals the weakest ally for 20%.",
        evoDescription: "Every 2nd turn, heals the weakest ally for 30%.",
        trigger: "onTurn",
        every: 2,
        actions: [{ effect: "heal", target: "weakestAlly", base: "targetMaxHp", value: 0.2 }],
        evo: { value: 0.3 },
    },
    purify: {
        name: "Purify",
        description: "Every 2nd turn, heals the weakest ally for 15% and removes its poison.",
        evoDescription: "Every turn, heals the weakest ally for 15% and removes its poison.",
        trigger: "onTurn",
        every: 2,
        actions: [
            { effect: "heal", target: "weakestAlly", base: "targetMaxHp", value: 0.15 },
            { effect: "status", status: "poison", target: "previous", value: 0 },
        ],
        evo: { every: 1 },
    },
    regenerate: {
        name: "Regenerate",
        description: "Each turn, allies of the same race heal 5%.",
        evoDescription: "Each turn, allies of the same race heal 10%.",
        trigger: "onTurn",
        actions: [{ effect: "heal", target: "alliesOfRace", base: "targetMaxHp", value: 0.05 }],
        evo: { value: 0.1 },
    },
    repair: {
        name: "Repair",
        description: "Every 2nd turn, heals the frontline for 10%.",
        evoDescription: "Every 2nd turn, heals the frontline for 20%.",
        trigger: "onTurn",
        every: 2,
        actions: [{ effect: "heal", target: "frontAllies", base: "targetMaxHp", value: 0.1 }],
        evo: { value: 0.2 },
    },
    soulHarvest: {
        name: "Soul Harvest",
        description: "Heals 10% whenever any unit dies.",
        evoDescription: "Heals 20% whenever any unit dies.",
        trigger: "anyDeath",
        actions: [{ effect: "heal", target: "self", base: "maxHp", value: 0.1 }],
        evo: { value: 0.2 },
    },
    wildRage: {
        name: "Wild Rage",
        description: "Heals 20% on a kill.",
        evoDescription: "Heals 35% on a kill.",
        trigger: "onKill",
        actions: [{ effect: "heal", target: "self", base: "maxHp", value: 0.2 }],
        evo: { value: 0.35 },
    },

    // --- Summons ---
    summonMilitia: summonSkill("Call Militia", "militia"),
    summonSpirit: summonSkill("Ancestor Spirit", "ancestor"),
    summonPups: summonSkill("Call the Pack", "wolfPup", 2),
    summonSkeletons: summonSkill("Raise Skeletons", "skeleton", 2),
    summonSprite: summonSkill("Fey Sprite", "sprite"),
    summonGolem: summonSkill("Stone Golem", "golem"),
    raise: {
        name: "Raise Dead",
        description: "Every 2nd death on the battlefield raises a Skeleton.",
        evoDescription: "Every death on the battlefield raises a Skeleton.",
        trigger: "anyDeath",
        every: 2,
        actions: [{ effect: "summon", target: "self", token: "skeleton" }],
        evo: { every: 1 },
    },
}

function summonSkill(name, token, count = 1) {
    const describe = n => `Before battle, summons ${n === 1 ? "a" : n} ${n === 1 ? TOKENS[token].name : TOKENS[token].plural}.`
    return {
        name,
        description: describe(count),
        evoDescription: describe(count + 1),
        trigger: "battleStart",
        actions: [{ effect: "summon", target: "self", token, count }],
        evo: { count: count + 1 },
    }
}

// Character id -> skill(s). An array combines skills.
export const characterSkills = {
    // Human: discipline and shields
    1: "shieldWall",
    2: "stabThrough",
    3: "bomb",
    4: "bless",
    5: "backstab",
    6: "defender",
    7: "suckerpunch",
    8: "summonMilitia",
    // Orc: rage
    9: "rage",
    10: "frenzy",
    11: "bloodMagic",
    12: "hex",
    13: "ambush",
    14: "warCry",
    15: "wildRage",
    16: "summonSpirit",
    // Beast: the pack
    17: "packHunter",
    18: "flying",
    19: "chainLightning",
    20: "regenerate",
    21: "venomPounce",
    22: "thorns",
    23: "taunt",
    24: "summonPups",
    // Undead: death and rising again
    25: "reassemble",
    26: "poisonShot",
    27: "raise",
    28: "plague",
    29: "lifeDrain",
    30: "soulHarvest",
    31: "wither",
    32: "summonSkeletons",
    // Dragon: elemental power
    33: "taunt",
    34: ["flying", "stabThrough"],
    35: "fireBreath",
    36: "crystalWard",
    37: "ambush",
    38: "dreadPresence",
    39: "push",
    40: "warDrums",
    // Elf: precision and fey
    41: "riposte",
    42: "volley",
    43: "entangle",
    44: "purify",
    45: "venomPounce",
    46: "radiance",
    47: "push",
    48: "summonSprite",
    // Dwarf: armour and runes
    49: "taunt",
    50: "stabThrough",
    51: "runeOfPower",
    52: "repair",
    53: "backstab",
    54: "thorns",
    55: "bomb",
    56: "summonGolem",
}

// The skill ids of a character (always an array)
export function skillsOf(characterId) {
    const skills = characterSkills[characterId]
    return skills === undefined ? [] : [].concat(skills)
}
