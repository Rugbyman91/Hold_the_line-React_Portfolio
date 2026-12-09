import { describe, it, expect, vi, afterEach } from "vitest"
import {
    runBattle,
    createBattle,
    battleSnapshot,
    startBattle,
    takeTurn,
    battleOutcome,
    hasLivingUnits,
    createEnemyTeam,
    getEnemyFactions,
    rowOrder,
    hordeName,
} from "./battle"
import { getWave } from "../data/waves"
import { factions, getCharacterById } from "../data/characters"
import { createEmptyTeam } from "./rules"

afterEach(() => {
    vi.restoreAllMocks()
})

// Units without an id have no skills: plain attacks only
const unit = (hp, strength) => ({ name: "unit", hp, strength })

function teamWith(units) {
    const team = createEmptyTeam()
    Object.entries(units).forEach(([index, u]) => { team[index] = u })
    return team
}

function run(team, enemy, isCancelled = () => false) {
    const animate = vi.fn().mockResolvedValue()
    const onUpdate = vi.fn()
    const result = runBattle({
        teams: { team, enemy },
        animate,
        onUpdate,
        pause: () => Promise.resolve(),
        isCancelled,
    })
    const attacks = () => animate.mock.calls.flatMap(([events]) => events).filter(e => e.type === "attack")
    return { result, animate, onUpdate, attacks }
}

describe("runBattle", () => {
    it("player attacks first and wins", async () => {
        const { result, onUpdate, attacks } = run(teamWith({ 0: unit(100, 50) }), teamWith({ 0: unit(60, 10) }))

        expect(await result).toBe("win")
        expect(attacks()[0]).toMatchObject({ unit: { side: "team", index: 0 }, target: { side: "enemy", index: 0 } })
        expect(attacks()[1]).toMatchObject({ unit: { side: "enemy", index: 0 } })
        // enemy hit back once: 100 - 10
        expect(onUpdate.mock.lastCall[0].team[0].hp).toBe(90)
        expect(onUpdate.mock.lastCall[0].enemy[0]).toBeNull()
    })

    it("player loses when its team is wiped out", async () => {
        const { result } = run(teamWith({ 0: unit(10, 1) }), teamWith({ 0: unit(100, 50) }))
        expect(await result).toBe("lose")
    })

    it("attacks left to right, frontline before backline, then starts over", async () => {
        const { result, attacks } = run(
            teamWith({ 1: unit(100, 1), 4: unit(100, 1) }),
            teamWith({ 0: unit(5, 1) }),
        )
        await result

        const playerAttackers = attacks().filter(a => a.unit.side === "team").map(a => a.unit.index)
        expect(playerAttackers).toEqual([1, 4, 1, 4, 1])
    })

    it("only hits the backline once the frontline is gone", async () => {
        const { result, attacks } = run(
            teamWith({ 0: unit(500, 10) }),
            teamWith({ 1: unit(25, 1), 5: unit(25, 1) }),
        )
        await result

        const targets = attacks().filter(a => a.unit.side === "team").map(a => a.target.index)
        expect(targets).toEqual([1, 1, 1, 5, 5, 5])
    })

    it("stops when the battle is cancelled", async () => {
        const { result, onUpdate } = run(teamWith({ 0: unit(100, 1) }), teamWith({ 0: unit(100, 1) }), () => true)

        expect(await result).toBe("cancelled")
        expect(onUpdate).not.toHaveBeenCalled()
    })

    it("never changes the teams it was given", async () => {
        const team = teamWith({ 0: unit(100, 50) })
        const enemy = teamWith({ 0: unit(60, 10) })
        Object.freeze(team[0]); Object.freeze(enemy[0])

        await run(team, enemy).result
        expect(team[0].hp).toBe(100)
        expect(enemy[0].hp).toBe(60)
    })
})

describe("createBattle / battleSnapshot", () => {
    it("turns slots into rows and columns and back", () => {
        const battle = createBattle({ team: teamWith({ 2: unit(10, 1), 6: unit(20, 2) }), enemy: teamWith({ 0: unit(5, 1) }) })

        expect(battle.teams[0].map(u => [u.row, u.col])).toEqual([["front", 2], ["back", 2]])
        const snapshot = battleSnapshot(battle)
        expect(snapshot.team[2]).toMatchObject({ hp: 10, maxHp: 10 })
        expect(snapshot.team[6]).toMatchObject({ hp: 20 })
        expect(snapshot.enemy[0]).toMatchObject({ hp: 5 })
    })

    it("counts both sides falling at once as a win: no enemies, no danger", () => {
        const battle = createBattle({ team: teamWith({ 0: unit(10, 1) }), enemy: teamWith({ 0: unit(5, 1) }) })
        battle.teams[0][0].hp = 0
        battle.teams[1][0].hp = 0

        expect(battleOutcome(battle)).toBe("win")
    })

    it("leaves dead units out of the snapshot", () => {
        const battle = createBattle({ team: teamWith({ 0: unit(10, 1) }), enemy: teamWith({ 0: unit(5, 1) }) })
        battle.teams[1][0].hp = 0

        expect(battleSnapshot(battle).enemy[0]).toBeNull()
        expect(battleOutcome(battle)).toBe("win")
    })

    it("gives real characters their skills", () => {
        // Orc knight (id 9, Brute): War Shout gives the allies left and right of it 3 strength
        const battle = createBattle({
            team: teamWith({ 0: unit(10, 1), 1: getCharacterById(9), 2: unit(10, 1) }),
            enemy: teamWith({ 0: unit(5, 1) }),
        })
        const events = startBattle(battle)

        expect(events.filter(e => e.type === "buff").map(e => [e.unit.index, e.amount])).toEqual([[0, 3], [2, 3]])
    })

    it("switches every skill off on request (balance simulation)", () => {
        const battle = createBattle({
            team: teamWith({ 0: unit(10, 1), 1: getCharacterById(9), 2: unit(10, 1) }),
            enemy: teamWith({ 0: unit(5, 1) }),
        }, { skills: false })
        expect(startBattle(battle)).toEqual([])
    })

    it("a turn of a team without units does nothing", () => {
        const battle = createBattle({ team: createEmptyTeam(), enemy: teamWith({ 0: unit(5, 1) }) })
        expect(takeTurn(battle, 0)).toEqual([])
        expect(battleOutcome(battle)).toBe("lose")
    })
})

describe("hasLivingUnits", () => {
    it("is false for an empty team only", () => {
        expect(hasLivingUnits(createEmptyTeam())).toBe(false)
        expect(hasLivingUnits(teamWith({ 7: unit(1, 1) }))).toBe(true)
    })
})

describe("createEnemyTeam", () => {
    it("places the wave's enemies on their positions", () => {
        const team = createEnemyTeam(getWave(1, "human"))

        expect(team[0]).toMatchObject({ id: 1, class: "knight", evolved: false, blueprint: true })
        expect(team.slice(1)).toEqual(Array(7).fill(null))
    })

    it("uses evolved characters where the wave asks for it", () => {
        const team = createEnemyTeam(getWave(5, "orc"))

        expect(team[0]).toMatchObject({ race: "orc", evolved: true })
        expect(team[4]).toMatchObject({ race: "orc", evolved: false })
    })

    it("returns copies, so a battle never changes the wave", () => {
        const wave = getWave(1, "human")
        createEnemyTeam(wave)[0].hp = 1
        expect(wave.team[0].hp).toBeGreaterThan(1)
    })
})

describe("getEnemyFactions", () => {
    it("never picks one of the player's factions", () => {
        const playerFactions = ["human", "elf", "dwarf"]
        for (let i = 0; i < 50; i++) {
            const [enemy] = getEnemyFactions(playerFactions)
            expect(factions).toContain(enemy)
            expect(playerFactions).not.toContain(enemy)
        }
    })

    it("picks the only remaining faction", () => {
        expect(getEnemyFactions(factions.filter(f => f !== "dragon"))).toEqual(["dragon"])
    })

    it("picks 2 different factions for hard, also when the player has 5", () => {
        const playerFactions = ["human", "elf", "dwarf", "orc", "beast"]
        for (let i = 0; i < 20; i++) {
            const enemies = getEnemyFactions(playerFactions, 2)
            expect([...enemies].sort()).toEqual(["dragon", "undead"])
        }
    })

    it("draws which faction stands in front, and names the horde", () => {
        const orders = new Set(Array.from({ length: 40 }, () => rowOrder(["orc", "undead"]).join(">")))
        expect([...orders].sort()).toEqual(["orc>undead", "undead>orc"])
        expect(rowOrder(["orc"])).toEqual(["orc", "orc"])
        expect(hordeName(["orc", "undead"])).toBe("orc & undead horde")
    })
})
