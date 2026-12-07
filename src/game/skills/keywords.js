import { STATUSES } from "./statuses"
import { TOKENS, SKILLS } from "./skills"

// Terms in skill texts that deserve an explanation. They are highlighted in the text,
// and the detail screen explains each term that appears in a unit's skill.
// pattern: matches the word in its forms (shield/shields, burn/burns/burned, ...)

const statusTerm = (key, pattern) => {
    const status = STATUSES.find(s => s.key === key)
    return { key, label: status.label, tone: "status", pattern, description: status.description }
}

const KIND_TEXT = {
    minion: "Minion: attacks; strength equals its health",
    token: "Token: never attacks and doesn't count as a fighter",
}

const tokenTerm = (id, token) => ({
    key: `token-${id}`,
    label: token.name,
    tone: "token",
    // plural first, otherwise "Golem" would match before "Golems" gets a chance
    pattern: new RegExp(`\\b(?:${token.plural ?? `${token.name}s`}|${token.name})\\b`),
    description: `${KIND_TEXT[token.kind]}. ${token.value} health (${token.value * 2} when evolved). ` +
        `${token.race ? `Always ${token.race}.` : "Takes the race of its summoner."}` +
        `${token.skills ? ` Skill: ${token.skills.map(id => SKILLS[id].name).join(", ")}.` : ""}`,
})

export const KEYWORDS = [
    statusTerm("shield", /\bshields?\b/i),
    statusTerm("taunt", /\btaunts?\b/i),
    statusTerm("thorns", /\bthorns\b/i),
    statusTerm("poison", /\bpoison(?:s|ed)?\b/i),
    statusTerm("burn", /\bburn(?:s|ed)?\b/i),
    statusTerm("weaken", /\bweaken(?:s|ed)?\b/i),
    statusTerm("daze", /\bdaze(?:s|d)?\b/i),
    {
        key: "frontline",
        label: "Frontline",
        tone: "row",
        pattern: /\bfrontline\b/i,
        description: "The top row of an army. It has to be defeated before the backline can be attacked.",
    },
    {
        key: "backline",
        label: "Backline",
        tone: "row",
        pattern: /\bbackline\b/i,
        description: "The bottom row of an army. It is protected until the whole frontline has fallen.",
    },
    {
        key: "minion",
        label: "Minion",
        tone: "token",
        pattern: /\bminions?\b/i,
        description: "A summoned unit that attacks. It has one stat: its strength equals its health. Its death sets off nothing.",
    },
    {
        key: "summoned-token",
        label: "Token",
        tone: "token",
        pattern: /\btokens?\b/i,
        description: "A summoned unit that never attacks and doesn't count as a fighter: a side with only tokens left loses. Its death sets off nothing.",
    },
    ...Object.entries(TOKENS).map(([id, token]) => tokenTerm(id, token)),
]

const combined = new RegExp(KEYWORDS.map(k => `(${k.pattern.source})`).join("|"), "gi")

// Splits a text into plain parts and keyword parts: [{ text, keyword? }, ...]
export function splitKeywords(text) {
    const parts = []
    let last = 0
    for (const match of text.matchAll(combined)) {
        const keyword = KEYWORDS[match.slice(1).findIndex(group => group !== undefined)]
        if (match.index > last) parts.push({ text: text.slice(last, match.index) })
        parts.push({ text: match[0], keyword })
        last = match.index + match[0].length
    }
    if (last < text.length) parts.push({ text: text.slice(last) })
    return parts
}

// The distinct keywords that appear in one or more texts, in order of first appearance
export function keywordsIn(...texts) {
    const found = new Map()
    for (const text of texts.filter(Boolean)) {
        for (const part of splitKeywords(text)) {
            if (part.keyword) found.set(part.keyword.key, part.keyword)
        }
    }
    return [...found.values()]
}
