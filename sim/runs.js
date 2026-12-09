// Run simulation: how often does a player win a complete run (all 20 waves)?
// Uses the game's own data, shop, waves and battle engine (imported, never copied).
//
// Every run is a normal game with all the randomness of the game:
//   - factions: half of the runs 1 faction, half 2 (random); the enemy factions are drawn like in the
//     game (getEnemyFactions: 1 faction the player doesn't play, 2 on hard, for the whole run);
//   - 2 enemy factions (hard): one per row, which one stands in front is drawn anew every wave
//     (rowOrder). The player doesn't know it beforehand: it shops and places against both orders,
//     the real battle gets a fresh draw;
//   - waves: the blueprint set of those factions (blueprintKey: "he" with human or elf, else "std");
//   - gold: the starting gold, then the next wave's gold for every win (waves.js); no interest;
//   - shop: offers from rollShopOptions (the player's factions, the tiers unlocked at that wave,
//     characters it has copies of more likely),
//     the first reroll of a round is free, then 1 gold; bought offers are gone until the next roll;
//   - team 8 + bench 5; 3 base copies merge into an evolved one; selling pays sellValue;
//   - evolution reward: every merge offers 3 free base units (rollEvolutionReward: one tier higher,
//     hero ingredients after a tier 4 merge) or the gold; a free unit can merge again;
//   - no hero yet; a lost battle ends the run (the game has no extra lives).
//
// The player model (an "expert" that knows the waves):
//   - buying/selling: a priority list, like an experienced player (see shopRound):
//       1. a third copy (it evolves);
//       2. a second copy of a character whose evolved form would fight (stronger than the
//          weakest unit in the line-up);
//       3. an empty place in the line-up: the strongest unit it can buy;
//       4. an upgrade: clearly stronger than the weakest unit in the line-up;
//       5. a first copy of a character whose evolved form would fight (start a set), if the
//          bench has room and gold is left over.
//     It sells what is worth least to make room or to afford priorities 1, 2 and 4.
//     When nothing is worth buying, it rerolls (the first one free, then a limited number).
//     Strength of a unit = √(hp × strength); the 8 strongest fight.
//   - evolution reward: the offer it would most like to buy (same priority list, price ignored);
//     the gold only if it wants none of them.
//   - line-up: chooses the places with real battles against the next wave
//     (a few rules of thumb, then swaps that win more often).
//
// Every run plays all 20 waves as if every battle were won, and measures the winrate of each wave
// with fresh battles (N_CHECK). The chance to win that run comes from those 20 winrates, with the
// revive (one extra life: the first lost wave is fought again, see runOdds). That is less noisy
// than counting won runs, and also gives the wave where runs end.
// One real battle per wave is played too: "won" = at most one of them lost (the revive: a lost
// wave is fought once more with the same line-up).
// Not modelled: the revive's extra gold and new market before the retry (so the chance is a bit low).
// A faction's result = the mean over all runs it is in (alone or with another faction).
// The runs are split over parallel processes (--serial: one process).
//
// Run:   npm run sim:runs                         2000 runs, normal difficulty
//        npm run sim:runs -- --runs=500           another number of runs
//        npm run sim:runs -- --factions=1         only runs with 1 faction (or --factions=2, =1,2)
//        npm run sim:runs -- --difficulty=hard    the hard waves (2 enemy factions), in sim/results/runs/hard/
//        npm run sim:runs -- --quick              fewer battles per estimate (a rough first look)
//        npm run sim:runs -- --enemies=elf,beast  only these enemy factions (to check their factionScale)
//        npm run sim:runs -- --seed=123 --out=map
// Output: a report in the terminal + CSV files (";" separated) in sim/results/runs[/map]/.

import { execFile } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir, cpus } from "node:os"
import { join } from "node:path"
import { buildRoster, factions } from "../src/data/characters"
import { getWave, waveGold, blueprintKey } from "../src/data/waves"
import { rollShopOptions, rollEvolutionReward, ownedIds } from "../src/game/shop"
import { getEnemyFactions, rowOrder } from "../src/game/battle"
import { getTier } from "../src/game/rules"
import { TEAM_SIZE, ROW_SIZE, BENCH_SIZE, REROLL_COST, FINAL_WAVE, EVOLUTION_REWARD_GOLD, enemyFactionCount } from "../src/game/constants"
import { seed, fight, mean, pad, lpad, writeCsv as writeCsvTo, progress, runOdds } from "./lib"

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
const args = process.argv.slice(2)
const flag = name => args.includes(`--${name}`)
const option = name => args.find(a => a.startsWith(`--${name}=`))?.split("=")[1]

const QUICK = flag("quick")
const RUNS = Number(option("runs") ?? (QUICK ? 300 : 2000)) // runs in total
const N_PLACE = QUICK ? 12 : 24 // battles per candidate line-up
const N_CHECK = QUICK ? 30 : 60 // fresh battles for the winrate of the chosen line-up
const SWAPS = QUICK ? 8 : 16 // swap attempts per wave after the rules of thumb
const N_SHOP = QUICK ? 10 : 16 // battles per purchase the player compares in the shop
const SEED = Number(option("seed") ?? 20261209)
const DIFFICULTY = option("difficulty") ?? "normal"
const ENEMIES = option("enemies")?.split(",") // only these enemy factions (default: all)
if (ENEMIES?.some(e => !factions.includes(e))) throw new Error(`Unknown enemy faction in --enemies=${ENEMIES}`)
const AMOUNTS = (option("factions") ?? "1,2").split(",").map(Number) // factions per run, drawn evenly
const WORKERS = Number(option("workers") ?? Math.min(16, cpus().length))
// hard (and test) get their own folder by default, so the normal results stay
const OUT_DIR = `sim/results/runs${option("out") ? `/${option("out")}` : DIFFICULTY !== "normal" ? `/${DIFFICULTY}` : ""}`
const WAVES = Array.from({ length: FINAL_WAVE }, (_, i) => i + 1)
const writeCsv = (name, header, rows) => writeCsvTo(OUT_DIR, name, header, rows)

// Player model settings (can be changed on the command line, e.g. --margin=0.2)
//   margin:   an upgrade (4) or a new set (5) must be this much stronger than the weakest unit
//   reserve:  gold that must be left after starting a new set (5)
//   rerolls:  paid rerolls per shop round at most
const PLAYER_PARAMS = {
    margin: Number(option("margin") ?? 0.3),
    reserve: Number(option("reserve") ?? 3),
    rerolls: Number(option("rerolls") ?? 12),
}

// ---------------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------------
const { baseCharacters, evolutionCharacters } = buildRoster()
const base = Object.fromEntries(baseCharacters.map(c => [c.id, c]))
const evolved = Object.fromEntries(evolutionCharacters.map(c => [c.id, c]))
const statsOf = u => (u.evolved ? evolved[u.id] : base[u.id])
const worth = c => Math.sqrt(c.hp * c.strength)
const SLOTS = TEAM_SIZE + BENCH_SIZE

// ---------------------------------------------------------------------------
// Buying and selling
// ---------------------------------------------------------------------------
// Buying a character: 3 loose copies merge into an evolved one (team + bench)
function withBought(units, character) {
    const next = [...units, { id: character.id, evolved: false }]
    const copies = next.filter(u => u.id === character.id && !u.evolved)
    if (copies.length < 3) return next
    const merged = next.filter(u => !copies.slice(0, 3).includes(u))
    return [...merged, { id: character.id, evolved: true }]
}

// The line-up the units would form: the 8 strongest
function lineUpOf(units) {
    const sorted = [...units].sort((a, b) => worth(statsOf(b)) - worth(statsOf(a)))
    const fielded = sorted.slice(0, TEAM_SIZE)
    const weakest = fielded.length < TEAM_SIZE ? 0 : worth(statsOf(fielded[fielded.length - 1]))
    return { fielded, weakest }
}

const lineUpWorth = units => lineUpOf(units).fielded.reduce((sum, u) => sum + worth(statsOf(u)), 0)

const looseCopies = (units, id) => units.filter(u => u.id === id && !u.evolved).length

// What the offer is worth to the player: a priority (lower = first) and a score, or null
function wish(units, gold, c, params) {
    const { fielded, weakest } = lineUpOf(units)
    const copies = looseCopies(units, c.id)
    const evo = worth(evolved[c.id])
    const own = worth(c)
    const benchFree = SLOTS - units.length

    const full = fielded.length >= TEAM_SIZE // units in the line-up are only sold when it is full
    if (copies === 2) return { priority: 1, score: evo, sellUpTo: full ? 3 : 2 }
    if (copies === 1 && evo > weakest) return { priority: 2, score: evo, sellUpTo: 1 }
    if (fielded.length < TEAM_SIZE) return { priority: 3, score: own + (copies ? 1000 : 0), sellUpTo: 0 }
    if (own > weakest * (1 + params.margin)) return { priority: 4, score: own - weakest, sellUpTo: 2 }
    if (copies === 0 && evo > weakest * (1 + params.margin) && benchFree >= 2 && gold - c.price >= params.reserve) {
        return { priority: 5, score: evo, sellUpTo: 0 }
    }
    return null
}

// How willing the player is to sell a unit (lower = sold first):
//   0: not in the line-up and of no use (a single copy whose evolved form wouldn't fight, or an
//      evolved unit that doesn't fight), 1: a single copy of a set, 2: a pair, 3: in the line-up
function sellRank(units, unit, fielded, weakest) {
    if (fielded.includes(unit)) return 3
    if (unit.evolved) return 0
    const copies = looseCopies(units, unit.id)
    if (copies >= 2) return 2
    return worth(evolved[unit.id]) > weakest ? 1 : 0
}

// Sell units (cheapest rank first, weakest first) until there is room and gold for the character.
// Never a copy of that character. Returns the new units and gold, or null if it can't be done.
function makeRoom(units, gold, c, sellUpTo) {
    let next = [...units]
    while (next.length >= SLOTS || gold < c.price) {
        const { fielded, weakest } = lineUpOf(next)
        const candidates = next
            .filter(u => !(u.id === c.id && !u.evolved))
            .map(u => ({ u, rank: sellRank(next, u, fielded, weakest), w: worth(statsOf(u)) }))
            .filter(x => x.rank <= sellUpTo)
            .sort((a, b) => a.rank - b.rank || a.w - b.w)
        if (!candidates.length) return null
        gold += statsOf(candidates[0].u).sellValue
        next = next.filter(u => u !== candidates[0].u)
    }
    return { units: next, gold }
}

// Adds a bought (or rewarded) character to the state; a merge brings the evolution reward:
// the option the player wants most (wish with the price ignored), or the gold if it wants none.
// The reward always fits: a merge frees 2 places.
function gain(state, character, playerFactions, params) {
    const merges = looseCopies(state.units, character.id) === 2
    state.units = withBought(state.units, character)
    if (!merges) return

    const options = rollEvolutionReward(character, playerFactions, baseCharacters)
        .map(c => ({ c, w: wish(state.units, Infinity, c, params) }))
        .filter(o => o.w)
    if (!options.length) {
        state.gold += EVOLUTION_REWARD_GOLD
        state.rewardGold += 1
        return
    }
    const best = options.reduce((a, b) => (b.w.priority < a.w.priority || (b.w.priority === a.w.priority && b.w.score > a.w.score) ? b : a))
    state.rewardUnits += 1
    gain(state, best.c, playerFactions, params)
}

// Winrate of units against the wave with the best rule-of-thumb line-up (a quick check in the shop)
function quickRate(units, enemy, seeds) {
    const characters = lineUpOf(units).fielded.map(statsOf)
    if (!characters.length) return 0
    return Math.max(...ruleOfThumbBoards(characters).map(board => winrate(board, enemy, seeds)))
}

// One shop round.
// While the line-up has empty places, the player checks with a few battles against the next
// wave which purchase helps most: one to fill a place (3), or a copy for a set (1, 2).
function shopRound(state, playerFactions, wave, params, enemy, nextSeed) {
    const seeds = Array.from({ length: N_SHOP }, nextSeed)
    const after = option => withBought(option.room.units, option.c)
    const better = (a, b) => !b || a.w.priority < b.w.priority || (a.w.priority === b.w.priority && a.w.score > b.w.score)
    const tier = getTier(wave, DIFFICULTY)
    const pool = baseCharacters.filter(c => playerFactions.includes(c.race) && c.tier <= tier)
    const owned = () => ownedIds(state.units, [])
    let offers = rollShopOptions(playerFactions, tier, baseCharacters, owned())
    let freeReroll = true, paidRerolls = 0

    for (let guard = 0; guard < 300; guard++) {
        const buyable = offers.map((c, index) => ({ c, index })).filter(o => o.c)
        let best = null
        const fills = [], sets = []
        for (const { c, index } of buyable) {
            const w = wish(state.units, state.gold, c, params)
            if (!w) continue
            const room = makeRoom(state.units, state.gold, c, w.sellUpTo)
            if (!room) continue
            // selling from the line-up only for a stronger line-up
            if (room.units.length < state.units.length && lineUpWorth(withBought(room.units, c)) <= lineUpWorth(state.units)) continue
            const option = { c, index, w, room }
            if (w.priority === 3) fills.push(option)
            else if (w.priority <= 2) sets.push(option)
            if (better(option, best)) best = option
        }
        if (fills.length) {
            // the fill that wins most often (then the strongest), against the best set purchase
            const seen = new Map()
            for (const option of fills) {
                if (!seen.has(option.c.id)) seen.set(option.c.id, quickRate(after(option), enemy, seeds))
                option.rate = seen.get(option.c.id)
            }
            const fill = fills.reduce((a, b) => (b.rate > a.rate || (b.rate === a.rate && b.w.score > a.w.score) ? b : a))
            const set = sets.reduce((a, b) => (better(b, a) ? b : a), null)
            best = set && quickRate(after(set), enemy, seeds) > fill.rate ? set : fill
            seed(nextSeed())
        }

        if (best) {
            if (process.env.TRACE && wave === Number(process.env.TRACE)) console.log(`w${wave} buy ${best.c.name} p${best.w.priority} gold ${state.gold} sold [${state.units.filter(u => !best.room.units.includes(u)).map(u => statsOf(u).name)}] -> ${withBought(best.room.units, best.c).map(u => statsOf(u).name)}`)
            state.units = best.room.units
            state.gold = best.room.gold - best.c.price
            gain(state, best.c, playerFactions, params)
            offers[best.index] = null
            continue
        }

        // Nothing worth buying: reroll (the first one is free), as long as a purchase stays possible
        const cost = freeReroll ? 0 : REROLL_COST
        const cheapest = Math.min(...pool.map(c => c.price))
        if (!freeReroll && (paidRerolls >= params.rerolls || state.gold - cost < cheapest)) break
        state.gold -= cost
        if (freeReroll) freeReroll = false; else paidRerolls++
        state.rerolls += 1
        offers = rollShopOptions(playerFactions, tier, baseCharacters, owned())
    }
}

// ---------------------------------------------------------------------------
// Line-up: which 8 units fight and where, chosen with battles against the wave
// ---------------------------------------------------------------------------
const TANKS = ["knight", "paladin", "monk"]

// The first frontCount characters in the front row, the rest in the back row
function boardFrom(ordered, frontCount) {
    const board = Array(TEAM_SIZE).fill(null)
    ordered.forEach((c, i) => { board[i < frontCount ? i : ROW_SIZE + (i - frontCount)] = c })
    return board
}

function ruleOfThumbBoards(characters) {
    const byHp = [...characters].sort((a, b) => b.hp - a.hp)
    const boards = []
    const minFront = Math.max(1, characters.length - ROW_SIZE)
    for (let front = minFront; front <= Math.min(ROW_SIZE, characters.length); front++) {
        boards.push(boardFrom(byHp, front))
    }
    const tanks = byHp.filter(c => TANKS.includes(c.class))
    const others = byHp.filter(c => !TANKS.includes(c.class))
    boards.push(boardFrom([...tanks, ...others], Math.min(ROW_SIZE, Math.max(minFront, tanks.length))))
    return boards
}

// Winrate of a board against the wave, with the same dice for every board (seeds).
// enemy: the wave's board, or a list of boards (the possible row orders), used in turn.
function winrate(board, enemy, seeds) {
    const boards = Array.isArray(enemy[0]) ? enemy : [enemy]
    let score = 0
    seeds.forEach((s, k) => {
        seed(s)
        score += fight(board, boards[k % boards.length].map(u => (u ? { ...u } : null)), { aStarts: true }).score
    })
    return score / seeds.length
}

function chooseLineUp(units, enemy, nextSeed) {
    const characters = units.map(statsOf).sort((a, b) => worth(b) - worth(a)).slice(0, TEAM_SIZE)
    if (!characters.length) return { board: Array(TEAM_SIZE).fill(null), estimate: 0 }

    const seeds = Array.from({ length: N_PLACE }, nextSeed)
    let best = null
    for (const board of ruleOfThumbBoards(characters)) {
        const rate = winrate(board, enemy, seeds)
        if (!best || rate > best.rate) best = { board, rate }
    }
    // Swaps (also with empty places) that win more often
    for (let k = 0; k < SWAPS && best.rate < 1; k++) {
        const a = Math.floor(nextSeed() / 2 ** 32 * TEAM_SIZE)
        const b = Math.floor(nextSeed() / 2 ** 32 * TEAM_SIZE)
        if (a === b || (!best.board[a] && !best.board[b])) continue
        const board = [...best.board]
        ;[board[a], board[b]] = [board[b], board[a]]
        if (!board.slice(0, ROW_SIZE).some(Boolean)) continue // the front row can't be empty
        const rate = winrate(board, enemy, seeds)
        if (rate > best.rate) best = { board, rate }
    }
    return best
}

// ---------------------------------------------------------------------------
// One run
// ---------------------------------------------------------------------------
// The factions of a run: AMOUNTS in turn (run 0: the first amount, ...), the factions themselves at random
function drawFactions(run) {
    const amount = AMOUNTS[run % AMOUNTS.length]
    const left = [...factions]
    const picked = []
    while (picked.length < amount) picked.push(left.splice(Math.floor(Math.random() * left.length), 1)[0])
    return picked.sort((a, b) => factions.indexOf(a) - factions.indexOf(b))
}

function playRun(run, params = PLAYER_PARAMS) {
    // own stream of seeds for this run, so a run doesn't depend on the ones before it
    let stream = Math.imul((SEED + run) >>> 0, 2654435761) >>> 0
    const nextSeed = () => { stream = (Math.imul(stream ^ (stream >>> 16), 0x45d9f3b) + 0x9E3779B9) >>> 0; return stream }
    seed(nextSeed())
    const playerFactions = drawFactions(run)
    const enemyFactions = ENEMIES
        ? getEnemyFactions([...playerFactions, ...factions.filter(f => !ENEMIES.includes(f))], enemyFactionCount(DIFFICULTY))
        : getEnemyFactions(playerFactions, enemyFactionCount(DIFFICULTY))
    const key = blueprintKey(DIFFICULTY, playerFactions)
    // the possible waves: 1 enemy faction = 1 board; 2 = both row orders
    const orders = enemyFactions.length > 1 ? [enemyFactions, [...enemyFactions].reverse()] : [enemyFactions]
    const gold = waveGold(key)

    const state = { units: [], gold: gold[0], rerolls: 0, rewardUnits: 0, rewardGold: 0 }
    const waves = []
    let alive = true
    let reviveUsed = false

    for (const wave of WAVES) {
        seed(nextSeed())
        const boards = orders.map(order => getWave(wave, order, key).team)
        const enemy = boards.length > 1 ? boards : boards[0]
        shopRound(state, playerFactions, wave, params, enemy, nextSeed)
        const { board } = chooseLineUp(state.units, enemy, nextSeed)
        const p = winrate(board, enemy, Array.from({ length: N_CHECK }, nextSeed))
        seed(nextSeed())
        const rows = rowOrder(enemyFactions) // the real battle: a fresh draw of who stands in front
        let won = fight(board, getWave(wave, rows, key).team, { aStarts: true }).score === 1
        if (!won && !reviveUsed) {
            reviveUsed = true
            won = fight(board, getWave(wave, rowOrder(enemyFactions), key).team, { aStarts: true }).score === 1
        }
        if (!won) alive = false

        const fielded = board.filter(Boolean)
        waves.push({
            wave, p, won, gold: state.gold,
            units: state.units.length,
            fielded: fielded.length,
            evolved: fielded.filter(u => u.evolved).length,
            worth: fielded.reduce((sum, u) => sum + worth(u), 0),
            board: board.map(u => (u ? `${u.evolved ? "*" : ""}${u.name}` : "-")).join("|"),
        })
        state.gold += gold[wave] ?? 0 // the gold of the next wave (as if this one was won)
    }

    const { chance } = runOdds(waves.map(w => w.p))
    return {
        run, factions: playerFactions, enemies: enemyFactions, enemy: enemyFactions.join("+"), variant: key,
        waves, chance, won: alive, rerolls: state.rerolls, rewardUnits: state.rewardUnits, rewardGold: state.rewardGold,
    }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
const pp = v => `${(v * 100).toFixed(1)}`
// The aim per difficulty: runs won on average, and the margin per faction
// (factions may be clearly stronger or weaker): normal 75-95%, hard 45-65%
const AIMS = { normal: 0.85, hard: 0.55 }
const TARGET = AIMS[DIFFICULTY] ?? AIMS.normal
const MARGIN = 0.1
const label = runs => runs.factions.join("+")

function report(runs) {
    console.log(`\n=== ${runs.length} runs (${AMOUNTS.join(" or ")} factions, ${enemyFactionCount(DIFFICULTY)} enemy faction(s), enemy and shop at random), difficulty ${DIFFICULTY} ===`)
    const chance = list => mean(list.map(x => x.chance))
    const won = list => `${list.filter(x => x.won).length}/${list.length}`
    const of = faction => runs.filter(x => x.factions.includes(faction))
    const verdict = v => (v > TARGET + MARGIN ? "  too strong" : v < TARGET - MARGIN ? "  too weak" : "")

    console.log(`\nChance to win a run (%) per faction, mean over every run it is in (aim: ±${Math.round(TARGET * 100)} on average, ${Math.round((TARGET - MARGIN) * 100)}-${Math.round((TARGET + MARGIN) * 100)} per faction)`)
    console.log(`  ${pad("", 8)}${lpad("all", 7)}${lpad("alone", 7)}${lpad("duo", 7)}${lpad("runs", 6)}${lpad("won", 10)}`)
    for (const faction of factions) {
        const all = of(faction)
        const alone = all.filter(x => x.factions.length === 1)
        const duo = all.filter(x => x.factions.length === 2)
        console.log(`  ${pad(faction, 8)}${lpad(pp(chance(all)), 7)}${lpad(alone.length ? pp(chance(alone)) : "-", 7)}${lpad(duo.length ? pp(chance(duo)) : "-", 7)}${lpad(all.length, 6)}${lpad(won(all), 10)}${verdict(chance(all))}`)
    }
    console.log(`  ${pad("all runs", 8)}${lpad(pp(chance(runs)), 7)}${lpad("", 20)}${lpad(won(runs), 10)}`)

    console.log(`\nAgainst each enemy faction (%): mean over the runs that met it`)
    console.log(`  ${factions.filter(e => runs.some(x => x.enemies.includes(e))).map(e => `${e} ${pp(chance(runs.filter(x => x.enemies.includes(e))))}`).join(", ")}`)
    console.log(`  Blueprint sets: ${[...new Set(runs.map(x => x.variant))].sort().map(v => `${v} ${pp(chance(runs.filter(x => x.variant === v)))}`).join(", ")}`)

    const duos = [...new Set(runs.filter(x => x.factions.length === 2).map(label))]
    if (duos.length) {
        const ranked = duos.map(d => ({ d, list: runs.filter(x => label(x) === d) })).sort((a, b) => chance(b.list) - chance(a.list))
        console.log(`\nDuos (%), best to worst: ${ranked.map(({ d, list }) => `${d} ${pp(chance(list))}`).join(", ")}`)
    }

    // Per faction: the winrate per wave (mean over its runs) and where runs end
    console.log(`\nWinrate per wave (%), mean over the runs of the faction; the weakest wave is marked`)
    console.log(`  ${pad("", 8)}${WAVES.map(w => lpad(`w${w}`, 5)).join("")}`)
    for (const faction of factions) {
        const perWave = WAVES.map(w => mean(of(faction).map(x => x.waves[w - 1].p)))
        const worst = perWave.indexOf(Math.min(...perWave))
        console.log(`  ${pad(faction, 8)}${perWave.map((p, i) => lpad(`${Math.round(p * 100)}${i === worst ? "!" : ""}`, 5)).join("")}`)
    }

    console.log(`\nWhere runs end (% of runs that end on that wave, from the winrates with the revive; 'end' = the whole run won)`)
    console.log(`  ${pad("", 8)}${WAVES.map(w => lpad(`w${w}`, 5)).join("")}${lpad("end", 6)}`)
    for (const faction of factions) {
        const list = of(faction)
        const odds = list.map(x => runOdds(x.waves.map(v => v.p)).ends)
        const ends = WAVES.map(w => mean(odds.map(e => e[w - 1])))
        console.log(`  ${pad(faction, 8)}${ends.map(e => lpad(Math.round(e * 100), 5)).join("")}${lpad(pp(chance(list)), 6)}`)
    }

    console.log(`\nTeam per faction (mean over its runs): fielded units / of which evolved, at waves 5, 10, 15, 20`)
    for (const faction of factions) {
        const list = of(faction)
        const at = w => `${mean(list.map(x => x.waves[w - 1].fielded)).toFixed(1)}/${mean(list.map(x => x.waves[w - 1].evolved)).toFixed(1)}`
        console.log(`  ${pad(faction, 8)} ${[5, 10, 15, 20].map(w => `w${w} ${at(w)}`).join("   ")}   rerolls/run ${mean(list.map(x => x.rerolls)).toFixed(0)}   rewards/run: unit ${mean(list.map(x => x.rewardUnits)).toFixed(1)}, gold ${mean(list.map(x => x.rewardGold)).toFixed(1)}`)
    }

    writeCsv("runs", ["run", "factions", "enemy", "blueprints", "chance", "won", "rerolls", "reward_units", "reward_gold"],
        runs.map(x => [x.run, label(x), x.enemy, x.variant, x.chance, x.won ? 1 : 0, x.rerolls, x.rewardUnits, x.rewardGold]))
    // "player" = the factions joined with "+" (read by lineups.js)
    writeCsv("waves", ["player", "enemy", "run", "wave", "winrate", "won", "gold_left", "units", "fielded", "evolved", "worth", "board"],
        runs.flatMap(x => x.waves.map(w =>
            [label(x), x.enemy, x.run, w.wave, w.p, w.won ? 1 : 0, w.gold, w.units, w.fielded, w.evolved, w.worth, w.board])))
}

// ---------------------------------------------------------------------------
// Main. The runs are split over parallel processes (--serial: all in this process);
// a worker (--emit=file --part=i) plays every WORKERS-th run and only writes its results.
// ---------------------------------------------------------------------------
const EMIT = option("emit")
const runsOfPart = part => Array.from({ length: RUNS }, (_, run) => run).filter(run => run % WORKERS === part)

if (EMIT) {
    writeFileSync(EMIT, JSON.stringify(runsOfPart(Number(option("part"))).map(run => playRun(run))))
} else {
    console.log(`Run simulation, difficulty ${DIFFICULTY}${QUICK ? " (quick)" : ""}, seed ${SEED}${ENEMIES ? `, enemies only ${ENEMIES.join(", ")}` : ""}`)
    console.log(`Player: ${AMOUNTS.join(" or ")} random factions, base + evolved only (no hero), with the evolution reward. ${RUNS} runs; ${N_PLACE} battles per line-up, ${N_CHECK} for the winrate per wave`)
    console.log(`Player model: ${JSON.stringify(PLAYER_PARAMS)}`)
    const started = Date.now()
    let runs

    if (flag("serial")) {
        runs = Array.from({ length: RUNS }, (_, run) => { progress("Runs", run + 1, RUNS); return playRun(run) })
    } else {
        const dir = mkdtempSync(join(tmpdir(), "runs-"))
        let finished = 0
        const parts = await Promise.all(Array.from({ length: WORKERS }, (_, part) => new Promise((resolve, reject) => {
            const out = join(dir, `${part}.json`)
            execFile(process.execPath, [process.argv[1], ...args, `--part=${part}`, `--emit=${out}`], { maxBuffer: 1 << 26 }, error => {
                if (error) return reject(error)
                process.stderr.write(`\r${++finished}/${WORKERS} parts done   `)
                resolve(JSON.parse(readFileSync(out, "utf8")))
            })
        })))
        process.stderr.write("\n")
        rmSync(dir, { recursive: true, force: true })
        runs = parts.flat().sort((a, b) => a.run - b.run)
    }

    report(runs)
    console.log(`\n(${((Date.now() - started) / 1000).toFixed(0)} s) CSV files in ${OUT_DIR}/`)
}
