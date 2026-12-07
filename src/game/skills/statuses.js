// Battle statuses: shown as markers on the cards, and explained in the glossary and detail screen.
// path = a 24x24 SVG icon. All of them stack (taunt is simply on or off).
export const STATUSES = [
    {
        key: "shield",
        label: "Shield",
        description: "Blocks the next hit completely, from an attack or a skill. Poison goes past it.",
        path: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z",
    },
    {
        key: "taunt",
        label: "Taunt",
        description: "Enemies must attack it first (a backline taunt only counts once the frontline has fallen). Heals 5% when an attack hits it.",
        path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
    },
    {
        key: "thorns",
        label: "Thorns",
        description: "When an attack hits it and it survives, the attacker takes that much damage.",
        path: "M12 2l2 6 6-2-4 5 5 3-6 1 1 7-4-5-4 5 1-7-6-1 5-3-4-5 6 2z",
    },
    {
        key: "poison",
        label: "Poison",
        description: "At the start of each of its turns, loses 5% of its max health per stack (at least 1), then one stack wears off. Shields don't help.",
        path: "M12 3c3 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-6.5 6-11z",
    },
    {
        key: "burn",
        label: "Burn",
        description: "Every time it attacks, it first loses 5% of its max health per stack (at least 1), then one stack wears off.",
        path: "M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z",
    },
    {
        key: "weaken",
        label: "Weaken",
        description: "Hits 10% softer per stack, for the rest of the battle. Summoned units lose 10% of their health per stack instead.",
        path: "M11 3h2v11l3.5-3.5 1.4 1.4L12 17.8l-5.9-5.9 1.4-1.4L11 14zM5 19h14v2H5z",
    },
    {
        key: "daze",
        label: "Daze",
        description: "Its next attack does half damage. Every attack uses up one stack.",
        path: "M12 4a8 8 0 1 0 8 8h-2a6 6 0 1 1-6-6 4 4 0 1 1-4 4h2a2 2 0 1 0 2-2V4z",
    },
]

// Statuses whose number matters (shown on the marker when it's more than 1)
export const STACKING_STATUSES = ["shield", "thorns", "poison", "burn", "weaken", "daze"]
