// Every skill = a trigger + a list of actions (see skillEngine.js for how they run).
// action = { effect, target, base?, value?, count?, ...extra, evo? }
// action.evo = the fields that change when the unit is evolved.
//
// Triggers
//   battleStart     before the first attack (also when a summoned unit appears)
//   onTurn          start of the unit's own turn, after poison
//   onAttack        after the unit's own attack (target, damage)
//   onHit           hit by an attack and survived (attacker, damage). Reactions never trigger reactions.
//   onKill          killed an enemy that is not summoned
//   firstAllyDeath  the first ally of the battle that falls (not summoned)
//   allyDeath       every ally that falls (not summoned); with "every: n" only every n-th one
//   ownDeath        the unit itself falls (killer)
//   belowHalf       the first time the unit drops below 50% health
//   quarterHpLost   every full 25% of its max health it has lost (damage taken adds up)
//   attackModifier  passive: changes the damage of its own attacks (modifier + value)
//   allySummoned    a summoned unit appears on its own side (summoned)
//   allyAttack      a unit on its own side (itself too) attacked and is hurt (attacker, aura)
//
// Extra skill fields
//   phase   battleStart order: 1 first, then the normal start skills (no phase), then 2, then 3
//   limit   the skill works at most this many times per battle
//   every   only every n-th time the trigger happens
//   hard    fields that change for an enemy hero on hard difficulty (also per action)
//   targeting  "backline": its attacks go past the frontline (taunt still comes first)
//   triggerLabel  the glossary's label instead of the trigger's
// Extra action fields: cycle (statuses used in turn), once (each target only once per unit),
// evolvedOnly (only evolved units do this action; a skill without actions left doesn't fire)
//
// description / evoDescription are shown in the detail screen and the glossary.

// Summoned units. One stat: strength = health (strength buffs raise both).
// kind "minion" attacks, kind "token" never attacks and doesn't count as a fighter.
// Evolved summoners summon evolved ones: double value, and the evolved version of their skills.
// row = preferred row when the summon has no fixed place.
export const TOKENS = {
    militia: { name: "Militia", plural: "Militia", kind: "minion", value: 12, row: "front" },
    ancestor: { name: "Ancestor", plural: "Ancestors", kind: "token", value: 8, row: "back", skills: ["ancestralBlessing"] },
    wolfPup: { name: "Wolf Pup", plural: "Wolf Pups", kind: "minion", value: 8, row: "front" },
    skeleton: { name: "Skeleton", plural: "Skeletons", kind: "minion", value: 6, row: "front", race: "undead" },
    boneColossus: { name: "Bone Colossus", plural: "Bone Colossi", kind: "minion", value: 14, row: "front" },
    dragonWhelp: { name: "Dragon Whelp", plural: "Dragon Whelps", kind: "minion", value: 8, row: "back", skills: ["elementalSpark"] },
    thornling: { name: "Thornling", plural: "Thornlings", kind: "token", value: 6, row: "front", skills: ["thornHide"] },
    golem: { name: "Golem", plural: "Golems", kind: "token", value: 14, row: "front", skills: ["guard", "thornHide"] },
}

// The statuses that count as "different statuses" (Exploit, Attunement, ...)
export const AILMENTS = ["poison", "burn", "weaken", "daze"]

const summonText = (token, place) => ({
    description: `When the first ally falls, a ${TOKENS[token].name} (${TOKENS[token].kind}, ${TOKENS[token].value}) ${place}.`,
    evoDescription: `When the first ally falls, an evolved ${TOKENS[token].name} (${TOKENS[token].value * 2}) ${place}.`,
})

export const SKILLS = {
    // ------------------------------------------------------------------ HUMAN
    cleave: {
        name: "Cleave",
        description: "After attacking, hits the units left and right of the target for 20% strength.",
        trigger: "onAttack",
        actions: [{ effect: "damage", target: "targetNeighbors", base: "strength", value: 0.2 }],
    },
    fireArrow: {
        name: "Fire Arrow",
        description: "Attacks Burn the target (Burn 1).",
        evoDescription: "Attacks Burn the target (Burn 2).",
        trigger: "onAttack",
        actions: [{ effect: "status", status: "burn", target: "target", value: 1, evo: { value: 2 } }],
    },
    fireball: {
        name: "Fireball",
        description: "After attacking, hits the units next to the target for 30% strength and Burns them (Burn 1).",
        evoDescription: "After attacking, hits the units next to the target for 30% strength and Burns them (Burn 2).",
        trigger: "onAttack",
        actions: [
            { effect: "damage", target: "targetNeighbors", base: "strength", value: 0.3 },
            { effect: "status", status: "burn", target: "previous", value: 1, evo: { value: 2 } },
        ],
    },
    whirlwind: {
        name: "Whirlwind",
        description: "Before battle, hits 2 random frontline enemies for 25% strength.",
        trigger: "battleStart",
        actions: [{ effect: "damage", target: "randomEnemyFront", count: 2, base: "strength", value: 0.25 }],
    },
    purifyingFlame: {
        name: "Purifying Flame",
        description: "At the start of its turn, Burns a random enemy (Burn 3).",
        evoDescription: "At the start of its turn, Burns a random enemy (Burn 4).",
        trigger: "onTurn",
        actions: [{ effect: "status", status: "burn", target: "randomEnemy", skipTokens: true, value: 3, evo: { value: 4 } }],
    },
    exploit: {
        name: "Exploit",
        description: "Attacks deal 25% more damage for every different status on the target (Poison, Burn, Weaken, Daze).",
        trigger: "attackModifier",
        modifier: "perAilment",
        value: 0.25,
    },
    sweep: {
        name: "Sweep",
        description: "After attacking, hits the rest of the target's row for 30% strength.",
        trigger: "onAttack",
        actions: [{ effect: "damage", target: "restOfTargetRow", base: "strength", value: 0.3 }],
    },
    callMilitia: {
        name: "Call Militia",
        ...summonText("militia", "takes its place"),
        trigger: "firstAllyDeath",
        actions: [{ effect: "summon", target: "self", token: "militia", at: "fallenSpot" }],
    },

    // ------------------------------------------------------------------ ORC
    warShout: {
        name: "War Shout",
        description: "Before battle, the allies left and right of it gain 3 strength.",
        evoDescription: "Before battle, the allies left and right of it gain 5 strength.",
        trigger: "battleStart",
        actions: [{ effect: "buff", target: "selfNeighbors", value: 3, evo: { value: 5 } }],
    },
    poisonArrow: {
        name: "Poison Arrow",
        description: "Attacks Poison the target (Poison 2).",
        evoDescription: "Attacks Poison the target (Poison 3).",
        trigger: "onAttack",
        actions: [{ effect: "status", status: "poison", target: "target", value: 2, evo: { value: 3 } }],
    },
    plagueBolt: {
        name: "Plague Bolt",
        description: "Attacks Poison the target and the units next to it (Poison 1).",
        evoDescription: "Attacks Poison the target and the units next to it (Poison 2).",
        trigger: "onAttack",
        actions: [{ effect: "status", status: "poison", target: "targetAndNeighbors", value: 1, evo: { value: 2 } }],
    },
    bloodlust: {
        name: "Bloodlust",
        description: "On a kill, 2 random allies gain 3 strength.",
        evoDescription: "On a kill, 2 random allies gain 4 strength.",
        trigger: "onKill",
        actions: [{ effect: "buff", target: "randomAllies", count: 2, value: 3, evo: { value: 4 } }],
    },
    hexBrew: {
        name: "Hex Brew",
        description: "At the start of its turn, Poisons a random enemy (Poison 2).",
        evoDescription: "At the start of its turn, Poisons a random enemy (Poison 3).",
        trigger: "onTurn",
        actions: [{ effect: "status", status: "poison", target: "randomEnemy", skipTokens: true, value: 2, evo: { value: 3 } }],
    },
    finisher: {
        name: "Finisher",
        description: "Attacks deal 40% more damage to a Poisoned target.",
        trigger: "attackModifier",
        modifier: "vsPoisoned",
        value: 0.4,
    },
    rallyTheHorde: {
        name: "Rally the Horde",
        description: "Before battle, 2 random allies gain 4 strength.",
        evoDescription: "Before battle, 2 random allies gain 6 strength.",
        trigger: "battleStart",
        actions: [{ effect: "buff", target: "randomAllies", count: 2, value: 4, evo: { value: 6 } }],
    },
    ancestorSpirit: {
        name: "Ancestor Spirit",
        ...summonText("ancestor", "takes its place"),
        trigger: "firstAllyDeath",
        actions: [{ effect: "summon", target: "self", token: "ancestor", at: "fallenSpot" }],
    },

    // ------------------------------------------------------------------ BEAST
    packHunter: {
        name: "Pack Hunter",
        description: "Before battle, gains 1 strength for every other unit in its row.",
        evoDescription: "Before battle, gains 2 strength for every other unit in its row.",
        trigger: "battleStart",
        actions: [{ effect: "buff", target: "self", base: "rowCount", value: 1, evo: { value: 2 } }],
    },
    venomTalons: {
        name: "Venom Talons",
        description: "Attacks Poison the target (Poison 1).",
        evoDescription: "Attacks Poison the target (Poison 2).",
        trigger: "onAttack",
        actions: [{ effect: "status", status: "poison", target: "target", value: 1, evo: { value: 2 } }],
    },
    packFury: {
        name: "Pack Fury",
        description: "Attacks deal 10% more damage for every other unit in its row.",
        trigger: "attackModifier",
        modifier: "perRowUnit",
        value: 0.1,
    },
    chestBeat: {
        name: "Chest Beat",
        description: "Taunts.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "taunt", target: "self", value: 1 }],
    },
    denMother: {
        name: "Den Mother",
        description: "At the start of its turn, heals 2 random units in its row for 6% of their health.",
        trigger: "onTurn",
        actions: [{ effect: "heal", target: "randomInOwnRow", count: 2, base: "targetMaxHp", value: 0.06 }],
    },
    venomPounce: {
        name: "Venom Pounce",
        description: "Before battle, hits a random backline enemy for 50% strength and Poisons it (Poison 3).",
        evoDescription: "Before battle, hits a random backline enemy for 50% strength and Poisons it (Poison 4).",
        trigger: "battleStart",
        actions: [
            { effect: "damage", target: "randomEnemyBack", base: "strength", value: 0.5 },
            { effect: "status", status: "poison", target: "previous", value: 3, evo: { value: 4 } },
        ],
    },
    packLeader: {
        name: "Pack Leader",
        description: "Before battle, 2 random other units in its row gain 3 strength.",
        evoDescription: "Before battle, 2 random other units in its row gain 5 strength.",
        trigger: "battleStart",
        actions: [{ effect: "buff", target: "randomOthersInOwnRow", count: 2, value: 3, evo: { value: 5 } }],
    },
    callThePack: {
        name: "Call the Pack",
        ...summonText("wolfPup", "takes its place, and one in every other free place of that row"),
        trigger: "firstAllyDeath",
        actions: [{ effect: "summon", target: "self", token: "wolfPup", at: "fallenRow" }],
    },

    // ------------------------------------------------------------------ UNDEAD
    boneReturn: {
        name: "Bone Return",
        description: "When it falls, a Skeleton (minion, 6) takes its place.",
        evoDescription: "When it falls, an evolved Skeleton (12) takes its place.",
        trigger: "ownDeath",
        actions: [{ effect: "summon", target: "self", token: "skeleton", at: "ownSpot" }],
    },
    graveArrow: {
        name: "Grave Arrow",
        description: "On a kill, raises a Skeleton (minion, 6) in a free place.",
        evoDescription: "On a kill, raises an evolved Skeleton (12) in a free place.",
        trigger: "onKill",
        actions: [{ effect: "summon", target: "self", token: "skeleton", at: "free" }],
    },
    raiseDead: {
        name: "Raise Dead",
        description: "Every 2nd ally that falls raises a Skeleton (minion, 6) in a free place.",
        evoDescription: "Every 2nd ally that falls raises an evolved Skeleton (12) in a free place.",
        trigger: "allyDeath",
        every: 2,
        actions: [{ effect: "summon", target: "self", token: "skeleton", at: "free" }],
    },
    wither: {
        name: "Wither",
        description: "Attacks Weaken the target (Weaken 1).",
        evoDescription: "Attacks Weaken the target (Weaken 2).",
        trigger: "onAttack",
        actions: [{ effect: "status", status: "weaken", target: "target", value: 1, evo: { value: 2 } }],
    },
    curse: {
        name: "Curse",
        description: "Before battle, Weakens 2 random enemies (Weaken 2).",
        evoDescription: "Before battle, Weakens 2 random enemies (Weaken 3).",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "weaken", target: "randomEnemy", count: 2, value: 2, evo: { value: 3 } }],
    },
    preyOnTheWeak: {
        name: "Prey on the Weak",
        description: "Attacks deal 40% more damage to a Weakened target.",
        trigger: "attackModifier",
        modifier: "vsWeakened",
        value: 0.4,
    },
    soulHarvest: {
        name: "Soul Harvest",
        description: "On a kill, heals 6% and gains 2 strength.",
        evoDescription: "On a kill, heals 6% and gains 3 strength.",
        trigger: "onKill",
        actions: [
            { effect: "heal", target: "self", base: "maxHp", value: 0.06 },
            { effect: "buff", target: "self", value: 2, evo: { value: 3 } },
        ],
    },
    boneColossus: {
        name: "Bone Colossus",
        ...summonText("boneColossus", "takes its place"),
        trigger: "firstAllyDeath",
        actions: [{ effect: "summon", target: "self", token: "boneColossus", at: "fallenSpot" }],
    },

    // ------------------------------------------------------------------ DRAGON
    scorchingScales: {
        name: "Scorching Scales",
        description: "When an attack hits it, Burns the attacker (Burn 1).",
        evoDescription: "When an attack hits it, Burns the attacker (Burn 2).",
        trigger: "onHit",
        actions: [{ effect: "status", status: "burn", target: "attacker", value: 1, evo: { value: 2 } }],
    },
    venomBreath: {
        name: "Venom Breath",
        description: "Attacks Poison the target (Poison 1).",
        evoDescription: "Attacks Poison the target (Poison 2).",
        trigger: "onAttack",
        actions: [{ effect: "status", status: "poison", target: "target", value: 1, evo: { value: 2 } }],
    },
    fireBreath: {
        name: "Fire Breath",
        description: "Attacks Burn the target (Burn 2).",
        evoDescription: "Attacks Burn the target (Burn 3).",
        trigger: "onAttack",
        actions: [{ effect: "status", status: "burn", target: "target", value: 2, evo: { value: 3 } }],
    },
    frostRoar: {
        name: "Frost Roar",
        description: "Before battle, Dazes a random enemy (Daze 1).",
        evoDescription: "Before battle, Dazes a random enemy (Daze 2).",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "daze", target: "randomEnemy", skipTokens: true, value: 1, evo: { value: 2 } }],
    },
    elementalAttunement: {
        name: "Elemental Attunement",
        description: "At the start of its turn, a random status on an enemy grows by 1.",
        evoDescription: "At the start of its turn, a random status on an enemy grows by 2.",
        trigger: "onTurn",
        actions: [{ effect: "intensify", target: "enemyAilment", value: 1, evo: { value: 2 } }],
    },
    shadowBreath: {
        name: "Shadow Breath",
        description: "Attacks Weaken the target (Weaken 2) and the units left and right of it (Weaken 1).",
        evoDescription: "Attacks Weaken the target (Weaken 3) and the units left and right of it (Weaken 1).",
        trigger: "onAttack",
        actions: [
            { effect: "status", status: "weaken", target: "target", value: 2, evo: { value: 3 } },
            { effect: "status", status: "weaken", target: "targetNeighbors", value: 1 },
        ],
    },
    ancientAura: {
        name: "Ancient Aura",
        description: "Before battle, every other ally gets 10% more strength (Ancient Auras add up to at most 30%).",
        evoDescription: "Before battle, every other ally gets 15% more strength (Ancient Auras add up to at most 30%).",
        trigger: "battleStart",
        actions: [{ effect: "strengthShare", target: "otherAllies", value: 0.1, max: 0.3, evo: { value: 0.15 } }],
    },
    whelpClutch: {
        name: "Whelp Clutch",
        ...summonText("dragonWhelp", "takes its place"),
        trigger: "firstAllyDeath",
        actions: [{ effect: "summon", target: "self", token: "dragonWhelp", at: "fallenSpot" }],
    },

    // ------------------------------------------------------------------ ELF
    briarSkin: {
        name: "Briar Skin",
        description: "Has Thorns 2.",
        evoDescription: "Has Thorns 3.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "thorns", target: "self", value: 2, evo: { value: 3 } }],
    },
    seedShot: {
        name: "Seed Shot",
        description: "On a kill, a Thornling (token, 6) grows in a free place.",
        evoDescription: "On a kill, an evolved Thornling (12) grows in a free place.",
        trigger: "onKill",
        actions: [{ effect: "summon", target: "self", token: "thornling", at: "free" }],
    },
    overgrowth: {
        name: "Overgrowth",
        description: "Before battle, 2 random frontline allies get Thorns 3.",
        evoDescription: "Before battle, 2 random frontline allies get Thorns 4.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "thorns", target: "randomFrontAllies", count: 2, value: 3, evo: { value: 4 } }],
    },
    brambleDance: {
        name: "Bramble Dance",
        description: "The first time it drops below 50% health, a Thornling (token, 6) grows in a free place.",
        evoDescription: "The first time it drops below 50% health, an evolved Thornling (12) grows in a free place.",
        trigger: "belowHalf",
        actions: [{ effect: "summon", target: "self", token: "thornling", at: "free" }],
    },
    healingLight: {
        name: "Healing Light",
        description: "At the start of its turn, heals the weakest ally for 15% of its max health.",
        evoDescription: "At the start of its turn, heals the weakest ally for 22% of its max health.",
        trigger: "onTurn",
        actions: [{ effect: "heal", target: "weakestAlly", base: "targetMaxHp", value: 0.15, evo: { value: 0.22 } }],
    },
    shadowStep: {
        name: "Shadow Step",
        description: "Attacks a random backline enemy, the frontline only once the backline has fallen. A Taunt still comes first.",
        evoDescription: "Attacks a random backline enemy, the frontline only once the backline has fallen. A Taunt still comes first. Before battle, strikes a random backline enemy for 30% strength.",
        trigger: "battleStart",
        triggerLabel: "Always",
        targeting: "backline",
        actions: [{ effect: "damage", target: "randomEnemyBack", base: "strength", value: 0.3, evolvedOnly: true }],
    },
    radiance: {
        name: "Radiance",
        description: "As long as it stands, every ally (itself too) heals 5% of its max health after its attack (Radiances add up to at most 20%).",
        evoDescription: "As long as it stands, every ally (itself too) heals 10% of its max health after its attack (Radiances add up to at most 20%).",
        trigger: "allyAttack",
        actions: [{ effect: "auraHeal", target: "attacker", value: 0.05, max: 0.2, evo: { value: 0.1 } }],
    },
    feyRing: {
        name: "Fey Ring",
        description: "Every time an ally falls (at most 3 times), a Thornling (token, 6) grows in its place.",
        evoDescription: "Every time an ally falls (at most 3 times), an evolved Thornling (12) grows in its place.",
        trigger: "allyDeath",
        limit: 3,
        actions: [{ effect: "summon", target: "self", token: "thornling", at: "fallenSpot" }],
    },

    // ------------------------------------------------------------------ DWARF
    grudge: {
        name: "Grudge",
        description: "When an attack hits it, strikes back for 15% strength.",
        trigger: "onHit",
        actions: [{ effect: "damage", target: "attacker", base: "strength", value: 0.15 }],
    },
    openingShot: {
        name: "Opening Shot",
        description: "Before battle, hits a random frontline enemy for 35% strength.",
        trigger: "battleStart",
        actions: [{ effect: "damage", target: "randomEnemyFront", base: "strength", value: 0.35 }],
    },
    runeOfSpite: {
        name: "Rune of Spite",
        description: "Before battle, 2 random frontline allies get Thorns 3.",
        evoDescription: "Before battle, 2 random frontline allies get Thorns 4.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "thorns", target: "randomFrontAllies", count: 2, value: 3, evo: { value: 4 } }],
    },
    lastBrawl: {
        name: "Last Brawl",
        description: "When it falls, Dazes the unit that killed it (Daze 2).",
        evoDescription: "When it falls, Dazes the unit that killed it (Daze 3).",
        trigger: "ownDeath",
        actions: [{ effect: "status", status: "daze", target: "killer", value: 2, evo: { value: 3 } }],
    },
    forgeWard: {
        name: "Forge Ward",
        description: "Before battle, gives a random ally a shield.",
        evoDescription: "Before battle, gives 2 random allies a shield.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "shield", target: "randomAllies", count: 1, value: 1, evo: { count: 2 } }],
    },
    undermine: {
        name: "Undermine",
        description: "Before battle, hits a random backline enemy for 40% strength and Dazes it (Daze 1).",
        trigger: "battleStart",
        actions: [
            { effect: "damage", target: "randomEnemyBack", base: "strength", value: 0.4 },
            { effect: "status", status: "daze", target: "previous", value: 1 },
        ],
    },
    stoneSpikes: {
        name: "Stone Spikes",
        description: "When an attack hits it, sends 15% of the damage back to the attacker.",
        trigger: "onHit",
        actions: [{ effect: "damage", target: "attacker", base: "damage", value: 0.15 }],
    },
    stoneGolem: {
        name: "Stone Golem",
        ...summonText("golem", "takes its place"),
        trigger: "firstAllyDeath",
        actions: [{ effect: "summon", target: "self", token: "golem", at: "fallenSpot" }],
    },

    // ------------------------------------------------------------------ HEROES
    // Values: normal; "hard" = the enemy hero on hard difficulty (a player's hero always uses normal).
    // Heroes count as evolved: the units they summon are evolved.
    archonWard: {
        name: "Holy Ward",
        description: "Before battle, shields itself and 2 random allies.",
        hardDescription: "Before battle, shields itself and 3 random allies.",
        trigger: "battleStart",
        actions: [
            { effect: "status", status: "shield", target: "self", value: 1 },
            { effect: "status", status: "shield", target: "randomAllies", count: 2, value: 1, hard: { count: 3 } },
        ],
    },
    inquisition: {
        name: "Inquisition",
        description: "After attacking, hits the units next to the target for 50% strength, then Burns the target and those units (Burn 1).",
        hardDescription: "After attacking, hits the units next to the target for 75% strength, then Burns the target and those units (Burn 2).",
        trigger: "onAttack",
        actions: [
            { effect: "damage", target: "targetNeighbors", base: "strength", value: 0.5, hard: { value: 0.75 } },
            { effect: "status", status: "burn", target: "targetAndNeighbors", value: 1, hard: { value: 2 } },
        ],
    },
    bloodTide: {
        name: "Blood Tide",
        description: "Every time an ally falls (not summoned), it and the 2 strongest other allies (not summoned) gain 3 strength.",
        hardDescription: "Every time an ally falls (not summoned), it and the 2 strongest other allies (not summoned) gain 5 strength.",
        trigger: "allyDeath",
        actions: [
            { effect: "buff", target: "self", value: 3, hard: { value: 5 } },
            { effect: "buff", target: "strongestAllies", count: 2, value: 3, hard: { value: 5 } },
        ],
    },
    apexPack: {
        name: "Apex Pack",
        description: "Before battle (after the other start skills), every other unit in its row gains 1 strength per other unit in the row; it gains 3 strength per other unit in its row.",
        hardDescription: "Before battle (after the other start skills), every other unit in its row gains 2 strength per other unit in the row; it gains 5 strength per other unit in its row.",
        trigger: "battleStart",
        phase: 2,
        actions: [
            { effect: "buff", target: "othersInOwnRow", base: "rowCount", value: 1, hard: { value: 2 } },
            { effect: "buff", target: "self", base: "rowCount", value: 3, hard: { value: 5 } },
        ],
    },
    hollowCurse: {
        name: "Hollow Curse",
        description: "Before battle (last of all start skills), Weakens 2 random enemies (Weaken 2).",
        hardDescription: "Before battle (last of all start skills), Weakens 2 random enemies (Weaken 3).",
        trigger: "battleStart",
        phase: 3,
        actions: [{ effect: "status", status: "weaken", target: "randomEnemy", count: 2, value: 2, hard: { value: 3 } }],
    },
    endlessLegion: {
        name: "Endless Legion",
        description: "The first 2 allies that fall (not summoned) return as an evolved Skeleton (minion, 12) in their place.",
        hardDescription: "The first 3 allies that fall (not summoned) return as an evolved Skeleton (minion, 12) in their place.",
        trigger: "allyDeath",
        limit: 2,
        hard: { limit: 3 },
        actions: [{ effect: "summon", target: "self", token: "skeleton", at: "fallenSpot" }],
    },
    prismaticBreath: {
        name: "Prismatic Breath",
        description: "Its attacks take turns: Burn 2, then Poison 2, then Weaken 2 on the target.",
        hardDescription: "Its attacks take turns: Burn 3, then Poison 3, then Weaken 3 on the target.",
        trigger: "onAttack",
        actions: [{ effect: "status", cycle: ["burn", "poison", "weaken"], target: "target", value: 2, hard: { value: 3 } }],
    },
    bloomSeed: {
        name: "Eternal Bloom",
        description: "Before battle (first of all start skills), an evolved Thornling (token, 12) appears in a free place.",
        trigger: "battleStart",
        phase: 1,
        actions: [{ effect: "summon", target: "self", token: "thornling", at: "free" }],
    },
    bloomRegrowth: {
        name: "Regrowth",
        description: "For every 25% health it loses, an evolved Thornling appears in a free place.",
        trigger: "quarterHpLost",
        actions: [{ effect: "summon", target: "self", token: "thornling", at: "free" }],
    },
    groveMending: {
        name: "Grove Mending",
        description: "After attacking, heals the weakest ally (lowest health %) for 10% of its health.",
        hardDescription: "After attacking, heals the weakest ally (lowest health %) for 15% of its health.",
        trigger: "onAttack",
        actions: [{ effect: "heal", target: "weakestAlly", base: "targetMaxHp", value: 0.1, hard: { value: 0.15 } }],
    },
    thornAura: {
        name: "Thorn Aura",
        description: "While it lives, its summoned units gain Thorns 2, once each (new ones too).",
        hardDescription: "While it lives, its summoned units gain Thorns 3, once each (new ones too).",
        trigger: "allySummoned",
        actions: [{ effect: "status", status: "thorns", target: "summonedAlly", once: true, value: 2, hard: { value: 3 } }],
    },
    unbreakable: {
        name: "Unbreakable",
        description: "Taunts. Before battle, shields itself and its neighbours and gives them Thorns 2.",
        hardDescription: "Taunts. Before battle, shields itself and its neighbours and gives them Thorns 3.",
        trigger: "battleStart",
        actions: [
            { effect: "status", status: "taunt", target: "self", value: 1 },
            { effect: "status", status: "shield", target: "selfAndNeighbors", value: 1 },
            { effect: "status", status: "thorns", target: "selfAndNeighbors", value: 2, hard: { value: 3 } },
        ],
    },
    stoneSkin: {
        name: "Stone Skin",
        description: "For every 25% health it loses, it shields itself.",
        trigger: "quarterHpLost",
        actions: [{ effect: "status", status: "shield", target: "self", value: 1 }],
    },

    // ------------------------------------------------------------------ SUMMONED UNITS
    ancestralBlessing: {
        name: "Ancestral Blessing",
        description: "When it falls, 2 random allies gain 3 strength.",
        evoDescription: "When it falls, 2 random allies gain 5 strength.",
        trigger: "ownDeath",
        actions: [{ effect: "buff", target: "randomAllies", count: 2, value: 3, evo: { value: 5 } }],
    },
    elementalSpark: {
        name: "Elemental Spark",
        description: "Attacks give the target a random status: Poison, Burn, Weaken or Daze 1.",
        evoDescription: "Attacks give the target a random status: Poison, Burn, Weaken or Daze 2.",
        trigger: "onAttack",
        actions: [{ effect: "randomAilment", target: "target", value: 1, evo: { value: 2 } }],
    },
    thornHide: {
        name: "Thorn Hide",
        description: "Has Thorns 2.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "thorns", target: "self", value: 2 }],
    },
    guard: {
        name: "Guard",
        description: "Taunts.",
        trigger: "battleStart",
        actions: [{ effect: "status", status: "taunt", target: "self", value: 1 }],
    },
}

// Character id -> skill(s). An array combines skills.
export const characterSkills = {
    // Human: area of effect, burn
    1: "cleave",
    2: "fireArrow",
    3: "fireball",
    4: "purifyingFlame",
    5: "exploit",
    6: "sweep",
    7: "whirlwind",
    8: "callMilitia",
    // Orc: rally, poison
    9: "warShout",
    10: "poisonArrow",
    11: "plagueBolt",
    12: "hexBrew",
    13: "finisher",
    14: "rallyTheHorde",
    15: "bloodlust",
    16: "ancestorSpirit",
    // Beast: the pack, venom
    17: "packHunter",
    18: "venomTalons",
    19: "packFury",
    20: "denMother",
    21: "venomPounce",
    22: "packLeader",
    23: "chestBeat",
    24: "callThePack",
    // Undead: rising again, weaken
    25: "boneReturn",
    26: "graveArrow",
    27: "raiseDead",
    28: "curse",
    29: "preyOnTheWeak",
    30: "soulHarvest",
    31: "wither",
    32: "boneColossus",
    // Dragon: elemental breath, rivalry
    33: "scorchingScales",
    34: "venomBreath",
    35: "fireBreath",
    36: "elementalAttunement",
    37: "shadowBreath",
    38: "ancientAura",
    39: "frostRoar",
    40: "whelpClutch",
    // Elf: thorn tokens, healing
    41: "briarSkin",
    42: "seedShot",
    43: "overgrowth",
    44: "healingLight",
    45: "shadowStep",
    46: "radiance",
    47: "brambleDance",
    48: "feyRing",
    // Dwarf: retaliation, daze
    49: "grudge",
    50: "openingShot",
    51: "runeOfSpite",
    52: "forgeWard",
    53: "undermine",
    54: "stoneSpikes",
    55: "lastBrawl",
    56: "stoneGolem",
    // Heroes (see src/data/heroes.js)
    101: ["archonWard", "inquisition"],
    102: "bloodTide",
    103: "apexPack",
    104: ["hollowCurse", "endlessLegion"],
    105: "prismaticBreath",
    106: ["bloomSeed", "bloomRegrowth", "groveMending", "thornAura"],
    107: ["unbreakable", "stoneSkin"],
}

// The skill ids of a character (always an array)
export function skillsOf(characterId) {
    const skills = characterSkills[characterId]
    return skills === undefined ? [] : [].concat(skills)
}
