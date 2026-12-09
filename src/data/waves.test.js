import { describe, it, expect } from "vitest"
import { getWave, waveBlueprints, waveReward, waveGold, blueprintKey, BLUEPRINT_KEYS, factionFactor, factionFactorFor } from "./waves"
import { factions } from "./characters"
import { heroDefinitions } from "./heroes"
import { FINAL_WAVE, STARTING_GOLD } from "../game/constants"

describe("blueprintKey", () => {
    it("uses the he variant as soon as human or elf is played", () => {
        expect(blueprintKey("normal", ["orc"])).toBe("normal_std")
        expect(blueprintKey("hard", ["orc", "elf"])).toBe("hard_he")
        expect(blueprintKey("normal", ["human"])).toBe("normal_he")
        expect(blueprintKey("test", ["orc"])).toBe("normal_std") // test = the normal waves
        expect(BLUEPRINT_KEYS.sort()).toEqual(["hard_he", "hard_std", "normal_he", "normal_std"])
    })
})

describe("getWave", () => {
    it("builds wave 1 with the faction correction", () => {
        const wave = getWave(1, "human", "normal_std")
        const f = factionFactorFor(1, "human", "normal_std")
        const [, , , hp, strength] = waveBlueprints.normal_std.waves[0].units[0]

        expect(wave).toMatchObject({ id: 1, gold: 6 })
        expect(wave.team[0]).toMatchObject({
            id: 1, class: "knight", evolved: false, blueprint: true,
            hp: Math.round(hp * f), strength: Math.round(strength * f),
        })
        expect(wave.team.slice(1)).toEqual(Array(7).fill(null))
    })

    it("uses the faction block of the wave, and the set's wave 20 factor", () => {
        const [, className, , hp] = waveBlueprints.normal_std.waves[10].units[0] // wave 11, block 2
        expect(getWave(11, "beast", "normal_std").team[0]).toMatchObject({ class: className, hp: Math.round(hp * factionFactorFor(11, "beast", "normal_std")) })
        expect(factionFactorFor(11, "beast", "normal_std")).toBeCloseTo(factionFactor[2].beast
            * waveBlueprints.normal_std.scale * (waveBlueprints.normal_std.factionScale.beast ?? 1))

        const paladin = waveBlueprints.hard_he.waves[19].units[0]
        expect(getWave(20, "dwarf", "hard_he").team[0].hp)
            .toBe(Math.round(paladin[3] * factionFactorFor(20, "dwarf", "hard_he")))
        const set = waveBlueprints.hard_he
        expect(factionFactorFor(20, "dwarf", "hard_he")).toBeCloseTo(set.wave20Factor.dwarf
            * set.wave20Scale * set.scale * (set.factionScale.dwarf ?? 1))
    })

    it("puts the enemy faction's hero in wave 20, with hard values only on hard", () => {
        const normal = getWave(20, "undead", "normal_std").team[1]
        const hard = getWave(20, "undead", "hard_std").team[1]

        expect(normal).toMatchObject({ id: 104, hero: true, race: "undead" })
        expect(normal.hard).toBeUndefined()
        expect(hard).toMatchObject({ id: 104, hard: true })
    })

    it("with 2 factions: the front row is the first, the back row the second (each its own correction)", () => {
        const wave = getWave(11, ["orc", "undead"], "hard_std")
        const blueprint = waveBlueprints.hard_std.waves[10].units
        blueprint.forEach(([slot, , , hp]) => {
            const unit = wave.team[(slot[0] === "F" ? 0 : 4) + Number(slot[1])]
            const faction = slot[0] === "F" ? "orc" : "undead"
            expect(unit.race).toBe(faction)
            expect(unit.hp).toBe(Math.round(hp * factionFactorFor(11, faction, "hard_std")))
        })
    })

    it("hard wave 20 has the hero of both factions", () => {
        for (const key of ["hard_std", "hard_he"]) {
            const heroes = getWave(20, ["dragon", "elf"], key).team.filter(u => u?.hero)
            expect(heroes.map(h => h.race)).toEqual(["dragon", "elf"])
            expect(heroes.every(h => h.hard)).toBe(true)
        }
    })

    it("returns null for a wave that does not exist", () => {
        expect(getWave(FINAL_WAVE + 1, "human")).toBeNull()
    })

    it("throws for an unknown faction", () => {
        expect(() => getWave(1, "gnome")).toThrow()
    })

    it.each(BLUEPRINT_KEYS)(`defines all ${FINAL_WAVE} waves in %s`, key => {
        expect(waveBlueprints[key].waves.map(w => w.id))
            .toEqual(Array.from({ length: FINAL_WAVE }, (_, i) => i + 1))
    })

    // Guards the link between the classes in the waves and the character data
    it.each(factions)("resolves every enemy to the right race and class for %s", faction => {
        for (const key of BLUEPRINT_KEYS) {
            for (const blueprint of waveBlueprints[key].waves) {
                const { team } = getWave(blueprint.id, faction, key)
                for (const [slot, className, evolved] of blueprint.units) {
                    const index = (slot[0] === "F" ? 0 : 4) + Number(slot[1])
                    const expected = className === "hero"
                        ? { race: faction, hero: true, id: heroDefinitions.find(h => h.race === faction).id }
                        : { race: faction, class: className, evolved: evolved === 1 }
                    expect(team[index], `${key} wave ${blueprint.id} ${slot}`).toMatchObject(expected)
                }
            }
        }
    })
})

describe("gold", () => {
    it("starts with the gold of wave 1 and adds up to 233 by wave 20 in every set", () => {
        for (const key of BLUEPRINT_KEYS) {
            expect(STARTING_GOLD).toBe(waveGold(key)[0])
            expect(waveGold(key).reduce((sum, gold) => sum + gold, 0)).toBe(233)
        }
    })

    it("pays out the next wave's gold for a win, nothing after the last wave", () => {
        expect(waveReward(1)).toBe(waveGold()[1])
        expect(waveReward(19, "hard_he")).toBe(18)
        expect(waveReward(FINAL_WAVE)).toBe(0)
    })
})
