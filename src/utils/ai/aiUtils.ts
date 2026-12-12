import { GameState, getHouseguestById, Houseguest, nonEvictedHouseguestsSplit } from "../../model";
import { normalCdf, pbincdf } from "../poissonbinomial";
import { pJurorVotesForHero } from "./aiApi";

// returns the probability that the hero wins the f2 between hero and villain
export function pHeroWinsTheFinale(
    gameState: GameState,
    hgs: { hero: Houseguest; villain: Houseguest },
    jury: Houseguest[]
): number {
    const hero = hgs.hero;
    const villain = hgs.villain;
    const p: number[] = [];

    for (let i = 0; i < jury.length; i++) {
        const juror = jury[i];
        if (juror.id === hero.id || juror.id === villain.id) continue;
        p.push(pJurorVotesForHero(gameState, juror, hero, villain));
    }

    const n = p.length;
    if (n === 0) return 0.5;

    // Exact Poisson-Binomial FFT for small juries (fast & exact for actual Finale)
    if (n <= 25) {
        const cdf = pbincdf(p);
        return cdf[Math.ceil(n / 2) - 1];
    }

    // Fast O(N) Normal Approximation for huge casts (e.g. 324 houseguests)
    let mean = 0;
    let variance = 0;
    for (let i = 0; i < n; i++) {
        const pj = p[i];
        mean += pj;
        variance += pj * (1 - pj);
    }

    // Soften Z-score by scaling variance by `n` (accounts for house-wide mood swings / finale speech)
    // Without `* n`, 300 jurors shrink standard error by sqrt(300) = 17x, forcing 0% and 100%!
    const needed = Math.floor(n / 2) + 1;
    const correlatedVariance = variance * (n / 9); // Treats 300 jurors as having ~9 independent "voting blocs"
    if (correlatedVariance < 1e-9) return mean >= needed ? 1 : 0;

    const z = (needed - 0.5 - mean) / Math.sqrt(correlatedVariance);
    return 1 - normalCdf(z);
}

export function buildBaseThreatMap(splitIndex: number | null | undefined, gameState: GameState): Map<number, number> {
    const threatMap = new Map<number, number>();
    const alivePlayers = nonEvictedHouseguestsSplit(splitIndex, gameState);
    const otherAliveCount = alivePlayers.length - 1;

    for (let i = 0; i < alivePlayers.length; i++) {
        const hero = alivePlayers[i];
        const hTraits = hero.traits;

        const compWins = hero.hoh.hohWins + hero.pov.povWins;
        const compStatWeight = Math.min(0.4 + compWins * 0.15, 1.0);
        const compStats = (hero.stats.physical + hero.stats.mental + hero.stats.stamina) * 0.75 * compStatWeight;
        const compThreat = compStats + Math.min(18, compWins * 4.5);

        // Count strong friends in a single loop without allocating a new array
        let strongFriends = 0;
        for (let j = 0; j < alivePlayers.length; j++) {
            if (i !== j && alivePlayers[j].relationshipWith(gameState, hero) >= 30) {
                strongFriends++;
            }
        }

        const friendRatio = otherAliveCount > 0 ? strongFriends / otherAliveCount : 0;
        const socialThreat = friendRatio * 18;

        const schemerProfile = Math.max(0, (hTraits[4] * 0.4) + (-hTraits[2] * 0.4) + (-hTraits[5] * 0.2));
        const isSociallyActive = friendRatio >= 0.25 || compWins >= 1;
        const untouchableBonus = (gameState.week >= 4 && hero.nominations === 0 && isSociallyActive) ? 6 : 0;
        const strategicThreat = schemerProfile * 14 + untouchableBonus;

        const baseThreat = compThreat + socialThreat + strategicThreat;
        threatMap.set(hero.id, baseThreat);
    }

    return threatMap;
}

export function computeVoterAlliancePlan(
    gameState: GameState,
    voter: Houseguest,
    eligibleTargetIds?: Set<number>
): { bestTargetId: number | null; bonus: number } {
    const allianceTargets = gameState.memory.allianceTargets;
    if (allianceTargets.length === 0) return { bestTargetId: null, bonus: 0 };

    const vId = voter.id;
    const obedience = Math.max(0.25, 0.75 + voter.traits[1] * 0.45);
    const bonusByTarget = new Map<number, number>();

    for (const at of allianceTargets) {
        if (at.targetId === vId) continue;
        if (eligibleTargetIds && !eligibleTargetIds.has(at.targetId)) continue;

        const al = gameState.alliances.find(a => a.id === at.allianceId && a.isActive);
        if (!al || !al.members.includes(vId)) continue;

        const targetObj = getHouseguestById(gameState, at.targetId);
        if (!targetObj || targetObj.isEvicted) continue;

        const relWithTarget = voter.relationshipWith(gameState, targetObj);
        const rawBonus = (at.strength ?? 0) * 11 * obedience;
        const netBonus = Math.max(0, rawBonus - Math.max(0, relWithTarget) * 0.45);

        const stacked = Math.min(45, (bonusByTarget.get(at.targetId) ?? 0) + netBonus);
        bonusByTarget.set(at.targetId, stacked);
    }

    if (bonusByTarget.size === 0) return { bestTargetId: null, bonus: 0 };

    let bestTargetId: number | null = null;
    let bestCombined = -Infinity;

    bonusByTarget.forEach((bonus, candidateId) => {
        const candidateObj = getHouseguestById(gameState, candidateId);
        const relScore = -voter.relationshipWith(gameState, candidateObj) * 0.75;
        const combined = relScore + bonus;

        if (combined > bestCombined) {
            bestCombined = combined;
            bestTargetId = candidateId;
        }
    });

    return {
        bestTargetId,
        bonus: bestTargetId !== null ? (bonusByTarget.get(bestTargetId) ?? 0) : 0,
    };
}