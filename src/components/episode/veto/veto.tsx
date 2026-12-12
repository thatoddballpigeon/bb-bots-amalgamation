import { Houseguest, GameState, excludeHouseguests, getHouseguestById, nonEvictedHouseguestsSplit, calculatePopularity, nonEvictedHouseguests, calculateThreatScore } from "../../../model";
import { HouseguestsWithLogic } from "../../../utils/ai/aiApi";
import { applyEventPopularity } from "../utilities/houseEventFactory";
import { generateVetoReason } from "../../../utils/ai/generateExcuse";
import { listNames } from "../../../utils/listStrings";
import { areShowmanced, isAllied } from "../../../utils/alliances";
import { getRelationshipStrength, randomInt } from "../../../utils";

export interface Veto {
    name: string;
    emoji: string;
    execute: (
        hero: Houseguest,
        nominees: Houseguest[],
        gameState: GameState,
        HoH: number,
        optionals: VetoOptionals,
        config: VetoConfig
    ) => HouseguestsWithLogic;
}

// I SHOULD. combine these. maybe
interface VetoOptionals {
    immunePlayers?: Houseguest[];
    splitIndex?: number;
}

interface VetoConfig {
    maxSaves?: number;
    forceUse?: boolean;
    vetoName?: string;
}

export const GoldenVeto: Veto = {
    name: "Golden Power of Veto",
    emoji: "",
    execute: applyVeto,
};

export const DiamondVeto: Veto = {
    name: "Diamond Power of Veto",
    emoji: "💎",
    execute: applyDiamondVeto,
};

export const SpotlightVeto: Veto = {
    name: "Spotlight Power of Veto",
    emoji: "🔦",
    execute: applyVeto,
};

export const BoomerangVeto: Veto = {
    name: "Boomerang Power of Veto",
    emoji: "🪃",
    execute: applyVeto,
};

// i think a lot of time was spent on this LMFAO
function applyVeto(
    hero: Houseguest,
    nominees: Houseguest[],
    gameState: GameState,
    HoH: number,
    optionals: VetoOptionals,
    config: VetoConfig = {}
): HouseguestsWithLogic {
    const { maxSaves = 1, forceUse = false, vetoName = "Power of Veto" } = config;
    const winner = getHouseguestById(gameState, hero.id);
    const hoh = getHouseguestById(gameState, HoH);

    const [warmth, loyalty, authenticity, cooperation, composure, ego, trust, intensity] = winner.traits;
    const scheming = Math.max(
        Math.sqrt(Math.max(0, -trust) * Math.max(0, -cooperation)),
        (winner.stats.mental - 5) / 5
    );

    const alive = nonEvictedHouseguests(gameState);
    const aliveCount = alive.length;
    const endgameUrgency = Math.max(0, (10 - aliveCount) * 5);
    const baseSelfScore = 45 + endgameUrgency;

    const houseStanding = (target: Houseguest, excludeId: number) => {
        const voters = alive.filter(c => c.id !== hoh.id && c.id !== winner.id && c.id !== excludeId);
        if (!voters.length) return 0;
        return voters.reduce((sum, v) => sum + getRelationshipStrength(gameState, v, target), 0) / voters.length;
    };

    const candidates = nominees.map((nom) => {
        const hg = getHouseguestById(gameState, nom.id);
        const isSelf = hg.id === winner.id;

        let score: number;
        if (isSelf) {
            score = baseSelfScore + (ego * 15) - (loyalty * 10) - (trust * 8);
        } else {
            const rel = winner.relationshipWith(gameState, hg);
            const rom = winner.romanceWith?.(gameState, hg) ?? 0;
            score = rel;

            const isShowmance = areShowmanced(gameState, hg.id, winner.id);
            const isSecretTwin = winner.secretTwin?.twinPartner === hg.id;
            const isAllianceMate = isAllied(gameState, hg, winner);
            const isCloseBond = isShowmance || isSecretTwin || rom >= 30 || rel >= 40 || (isAllianceMate && rel >= 20);

            const bondHonor = (Math.max(0, loyalty) + Math.max(0, authenticity) + Math.max(0, cooperation)) / 3;
            if (bondHonor > 0 && score > 20) {
                score += bondHonor * 22;
            }

            if (isCloseBond) {
                score += 20 + (isSecretTwin ? 30 : 0) + (isShowmance ? 15 : 0);
            }

            const winnerOnBlock = nominees.some(n => n.id === winner.id);

            if (winnerOnBlock && isCloseBond && aliveCount >= 5) {
                const heart =
                    Math.max(0, warmth) * 0.35 +
                    Math.max(0, loyalty) * 0.35 +
                    Math.max(0, trust) * 0.25 +
                    Math.max(0, -ego) * 0.25;

                const impulse = Math.sqrt(Math.max(0, -composure) * Math.max(0, intensity));

                const devotion = Math.max(heart, impulse * 0.9);
                if (devotion >= 0.45) {
                    score += devotion * 32 + randomInt(0, 15);
                }

                const safetyGap = houseStanding(winner, hg.id) - houseStanding(hg, winner.id);
                if (scheming > 0.2 && safetyGap > 15) {
                    score += Math.min(35, safetyGap * 0.7) * scheming;
                }
            }
        }

        const log = gameState.memory.lobbyingLog[winner.id]?.[hg.id];
        if (log?.direction === "veto_save" && log.persuaded) {
            score += 50;
        }

        // alert(`${score}, ${isSelf}`)
        return { nom: hg, score, isSelf };
    });
    candidates.sort((a, b) => b.score - a.score);

    const hohRel = winner.relationshipWith(gameState, hoh);
    const winnerOnBlock = nominees.some(n => n.id === winner.id);

    let replacementFear = 0;
    if (!winnerOnBlock && hohRel < -20) {
        const awareness = Math.max(0, (winner.stats.mental - 4) / 6);
        replacementFear = Math.abs(hohRel + 20) * 0.35 * awareness;
    }

    const chaosDrive = (scheming * 12) + (Math.max(0, intensity) * 6) - (Math.max(0, cooperation) * 8);

    const rawThreshold = 32 + (hohRel * 0.2) + replacementFear - chaosDrive;
    const saveThreshold = Math.max(15, Math.min(75, rawThreshold));

    const qualified = candidates.filter((c) => c.isSelf || c.score > saveThreshold);

    const savedList: Houseguest[] = [];

    if (forceUse || qualified.length > 0) {
        const pool = forceUse || vetoName === "Boomerang Power of Veto" ? candidates : qualified;
        savedList.push(...pool.slice(0, maxSaves).map((c) => c.nom));
    }

    if (savedList.length > 0) {
        savedList.forEach((saved) => applyEventPopularity(saved, 2));

        const formattedNames = savedList.map((s) =>
            s.id === winner.id ? "myself" : s.preferredName(gameState)
        );
        const reason =
            savedList.length === 1
                ? generateVetoReason(gameState, winner, savedList[0], hoh, "use")
                : `I will use the ${vetoName} to save ${listNames(formattedNames)}.`;

        return { decisions: savedList, reason };
    } else {
        const topCandidate = candidates[0].nom;
        return {
            decisions: [],
            reason: generateVetoReason(gameState, winner, topCandidate, hoh, "discard"),
        };
    }
}

function applyDiamondVeto(
    hero: Houseguest,
    nominees: Houseguest[],
    gameState: GameState,
    HoH: number,
    optionals: VetoOptionals
): HouseguestsWithLogic {
    const winner = getHouseguestById(gameState, hero.id);
    const hoh = getHouseguestById(gameState, HoH);

    const isWinnerNominated = nominees.some((nom) => nom.id === winner.id);
    if (isWinnerNominated) {
        return applyVeto(hero, nominees, gameState, HoH, optionals, {
            maxSaves: 1,
            vetoName: "Diamond Veto",
        });
    }

    const immune = optionals.immunePlayers || [];
    const options = nonEvictedHouseguestsSplit(optionals.splitIndex, gameState);
    const eligiblePool = excludeHouseguests(options, [winner, hoh, ...immune]);

    const rankedTargets = eligiblePool
        .map((hg) => ({
            hg: getHouseguestById(gameState, hg.id),
            rel: winner.relationshipWith(gameState, hg),
        }))
        .sort((a, b) => a.rel - b.rel);

    const idealTargets = rankedTargets.slice(0, nominees.length);
    const idealIds = new Set(idealTargets.map((t) => t.hg.id));
    const currentNomIds = new Set(nominees.map((n) => n.id));

    const alreadyIdeal =
        idealIds.size === currentNomIds.size &&
        [...currentNomIds].every((id) => idealIds.has(id));

    if (alreadyIdeal) {
        return {
            decisions: [],
            reason: "These are my ideal nominations.",
        };
    }

    const nonTargetNoms = nominees.filter((nom) => !idealIds.has(nom.id));
    const savePool = nonTargetNoms.length > 0 ? nonTargetNoms : nominees;

    return applyVeto(hero, savePool, gameState, HoH, optionals, {
        maxSaves: 1,
        forceUse: true,
        vetoName: "Diamond Veto",
    });
}