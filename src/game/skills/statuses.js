// Battle statuses: shown as markers on the cards, and explained in the glossary.
// path = a 24x24 SVG icon.
export const STATUSES = [
    {
        key: "shield",
        label: "Shield",
        description: "Blocks the next hit completely. Every shield blocks one hit.",
        path: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z",
    },
    {
        key: "poison",
        label: "Poison",
        description: "Loses that much health at the start of each of its turns, then the poison drops by 1. Shields don't help.",
        path: "M12 3c3 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-6.5 6-11z",
    },
    {
        key: "stun",
        label: "Stunned",
        description: "Skips its next attack.",
        path: "M12 2l2.6 6.6L21 9.3l-5 4.4 1.6 6.8L12 17l-5.6 3.5L8 13.7 3 9.3l6.4-.7z",
    },
    {
        key: "taunt",
        label: "Taunt",
        description: "While it stands in the frontline, every enemy attack must target it.",
        path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
    },
    {
        key: "flying",
        label: "Flying",
        description: "Attacks the enemy backline, even while the frontline still stands.",
        path: "M3 14c4-1 7-4 9-9 1 4 4 7 9 8-4 2-7 3-9 7-2-3-5-5-9-6z",
    },
    {
        key: "berserk",
        label: "Berserk",
        description: "Attacks one extra time every turn, for every stack.",
        path: "M13 2L4 14h7l-1 8 9-12h-7z",
    },
    {
        key: "revive",
        label: "Undying",
        description: "Comes back to life once, with part of its health.",
        path: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 4h2v3h3v2h-3v3h-2v-3H8v-2h3z",
    },
]

// Statuses whose number matters (shown on the marker when it's more than 1)
export const STACKING_STATUSES = ["shield", "poison", "berserk"]
