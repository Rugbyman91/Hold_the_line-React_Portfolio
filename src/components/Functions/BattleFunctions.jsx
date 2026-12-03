import { getCharacterById, getEvoCharacterById, factions } from '../../Data/Characters/characterManager'
import { TEAM_SIZE, ROW_SIZE } from '../../game/constants'

export async function battleMechanics(
    playerTeam,
    enemyTeam,
    setPlayerTeam,
    setEnemyTeam,
    animateAttack,
    animateHit,
    battleBoardRef,
    battleSpeed,
    isCancelled
) {
    let indexPlayer = 0;
    let indexEnemy = 0;

    while (true) {
        indexPlayer = await attack(
            playerTeam,
            enemyTeam,
            indexPlayer,
            setEnemyTeam,
            animateAttack,
            animateHit,
            "team",
            battleBoardRef,
            battleSpeed
        );

        if (!enemyTeam.some(character => character !== null)) {
            return "win";
        }

        await pauseBattle(battleSpeed)
        if (isCancelled()) { return "cancelled" }

        indexEnemy = await attack(
            enemyTeam,
            playerTeam,
            indexEnemy,
            setPlayerTeam,
            animateAttack,
            animateHit,
            "enemy",
            battleBoardRef,
            battleSpeed
        );

        if (!playerTeam.some(character => character !== null)) {
            return "lose";
        }

        await pauseBattle(battleSpeed)
        if (isCancelled()) { return "cancelled" }
    }
}

async function attack(
    attackerTeam,
    defenderTeam,
    attackerIndex,
    setDefenderTeam,
    animateAttack,
    animateHit,
    attackerSource,
    battleBoardRef,
    battleSpeed
) {
    const actualAttackerIndex = selectAttacker(
        attackerTeam,
        attackerIndex
    );

    if (actualAttackerIndex === null) {
        return 0;
    }

    const defenderIndex = selectDefender(defenderTeam);

    if (defenderIndex === null) {
        return 0;
    }

    await animateAttack(
        actualAttackerIndex,
        defenderIndex,
        attackerSource,
        battleBoardRef,
        battleSpeed
    );

    await animateHit(
        defenderIndex,
        attackerSource,
        battleBoardRef,
        battleSpeed
    );

    const attacker = attackerTeam[actualAttackerIndex];
    const defender = defenderTeam[defenderIndex];

    defender.hp -= attacker.strength;

    if (defender.hp <= 0) {
        defenderTeam[defenderIndex] = null;
    }

    setDefenderTeam([...defenderTeam]);

    return actualAttackerIndex + 1;
}

export function selectAttacker(team, startIndex) {

    // Zoek van huidige positie tot einde
    for (let i = startIndex; i < TEAM_SIZE; i++) {
        if (team[i] !== null) {
            return i;
        }
    }

    // Einde bereikt → opnieuw beginnen
    for (let i = 0; i < startIndex; i++) {
        if (team[i] !== null) {
            return i;
        }
    }

    return null;
}

export function selectDefender(team) {

    // Eerst kijken naar de frontrow
    const livingFrontrow = team
        .slice(0, ROW_SIZE)
        .map((character, index) => {
            if (character !== null) {
                return index;
            }

            return null;
        })
        .filter(index => index !== null);

    // Als er frontrow characters zijn, kies daaruit
    if (livingFrontrow.length > 0) {
        const randomIndex = Math.floor(
            Math.random() * livingFrontrow.length
        );

        return livingFrontrow[randomIndex];
    }

    // Frontrow is volledig dood → backrow
    const livingBackrow = team
        .slice(ROW_SIZE, TEAM_SIZE)
        .map((character, index) => {
            if (character !== null) {
                return index + ROW_SIZE;
            }

            return null;
        })
        .filter(index => index !== null);

    // Niemand meer
    if (livingBackrow.length === 0) {
        return null;
    }

    const randomIndex = Math.floor(
        Math.random() * livingBackrow.length
    );

    return livingBackrow[randomIndex];
}

async function pauseBattle(battleSpeed) {
    const speed = battleSpeed.current;
    const sleep = ms => new Promise(r => setTimeout(r, ms))
    await sleep(1000 * speed)
}

export function createEnemyTeam(wave) {
    const enemyTeam = Array(TEAM_SIZE).fill(null);

    wave.enemies.forEach(enemy => {
        enemyTeam[enemy.position] = enemy.evolved
            ? getEvoCharacterById(enemy.character)
            : getCharacterById(enemy.character);
    });

    return enemyTeam;
}

export function getEnemyFaction(selectedFactions) {

    const availableFactions = factions.filter(
        faction => !selectedFactions.includes(faction)
    );

    const randomIndex = Math.floor(
        Math.random() * availableFactions.length
    );

    return availableFactions[randomIndex];
}

export function createBattleTeam(team) {
    return team.map(character =>
        character === null
            ? null
            : { ...character }
    )
}