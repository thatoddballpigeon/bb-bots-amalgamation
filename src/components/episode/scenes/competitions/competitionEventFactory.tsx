import React from "react";
import { GameState, Houseguest } from "../../../../model";
import { randomInt, StatsMap } from "../../../../utils";
import { getArchetypeClass } from "../../../playerPortrait/archetypes";
import { CompetitionSceneOptions } from "../competitionScene";
import { Competition } from "../../utilities/competitions";
import { defaultFormat, otevFormat, stayOrFoldFormat, wheelOfFirstImpressionsFormat } from "./formats";

type FormatHandler = (
    minigame: Competition,
    competitors: Houseguest[],
    gameState: GameState,
    options: CompetitionSceneOptions
) => [JSX.Element[], Houseguest[]];

export interface CompetitionResult {
    competitor: Houseguest;
    outcome: CompetitionResultOutcome;
}
interface CompetitionResultOutcome {
    score: number;
    isLuckyBreak: boolean;
    isUnluckyBreak: boolean;
}

export interface CompetitionResultOptions {
    goal?: number;
}

const formatHandlers: Record<string, FormatHandler> = {
    otev: otevFormat,
    stayOrFold: stayOrFoldFormat,
    wheelOfFirstImpressions: wheelOfFirstImpressionsFormat,
};

export function generateCompetitionResults(
    minigame: Competition,
    competitors: Houseguest[],
    gameState: GameState,
    options: CompetitionSceneOptions
): [JSX.Element[], Houseguest[]] {
    const handler = formatHandlers[minigame.format ?? ""] ?? defaultFormat;
    return handler(minigame, competitors, gameState, options);
}

export function applyCompetitorBuffs(
    rawResults: CompetitionResult[],
    challenge: Competition,
    consume = true
): CompetitionResult[] {
    const weights = challenge.stats as Partial<Record<string, number>>;
    const total = Object.values(weights).reduce((s: number, w) => s + Math.max(0, w ?? 0), 0);
    if (total <= 0) return rawResults;

    return rawResults.map(r => {
        const buffs = r.competitor.buffs.stats;
        if (!buffs?.length) return r;

        let netPct = 0;
        const kept: typeof buffs = [];

        for (const b of buffs) {
            const rel = !b.stat ? 1 : Math.max(0, weights[b.stat] ?? 0) / total;
            if (rel > 0 && b.amount) {
                netPct += b.amount * rel;
                if (!consume) kept.push(b);
            } else if (b.amount) {
                kept.push(b);
            }
        }

        if (consume) r.competitor.buffs.stats = kept;
        if (!netPct) return r;

        const mult = Math.max(-0.75, Math.min(1.5, netPct / 100));
        const s = challenge.scoreType === "speed"
            ? r.outcome.score * (1 - mult)
            : challenge.scoreType === "stayOrFold"
                ? r.outcome.score + (50 - r.outcome.score) * mult
                : r.outcome.score * (1 + mult);

        return { ...r, score: clampChallengeScore(Math.round(s), challenge) };
    });
}

function clampChallengeScore(s: number, ch: Competition) {
    switch (ch.scoreType) {
        case 'speed': return Math.max(50, Math.min(590, s));
        case 'duration': return Math.max(75, Math.min(8400, s));
        case 'score': return Math.max(0, Math.min(ch.scoreMax || 20, s));
        default: return Math.max(0, s);
    }
}

export function generateCompetitionOutcome(
    player: Houseguest,
    minigame: Competition,
    options?: CompetitionResultOptions
): CompetitionResultOutcome {
    let weightedSum = 0;
    let totalWeight = 0;
    let maxWeight = 0;
    let hasArchetypeAdvantage = false;
    const statsConfig = minigame.stats as Partial<Record<keyof StatsMap, number>>;
    const archClass = getArchetypeClass(player.archetype);

    // PLACE ANY ARCHETYPE BONUS HERE
    const statMods: Partial<Record<keyof StatsMap, number>> = {};
    if (archClass === 'Comp Beasts') {
        statMods.physical = 0.55;
        statMods.stamina = 0.55;
    } else if (archClass === 'Strategists') {
        statMods.mental = 0.55;
    }
    // archetype bonus end
    for (const [key, rawWeight] of Object.entries(statsConfig)) {
        if (key === 'luck') continue;

        const weight = rawWeight ?? 0;
        if (weight <= 0) continue;
        const statKey = key as keyof StatsMap;
        const rawVal = player.stats[statKey] ?? 0;
        const val = Math.min(10.5, rawVal + (statMods[statKey] ?? 0));

        weightedSum += val * weight;
        totalWeight += weight;

        if (weight > maxWeight) {
            maxWeight = weight;
        }
    }

    let baseStat = totalWeight > 0 ? weightedSum / totalWeight : 5.5;

    const physicalWeight = statsConfig.physical ?? 0;
    const staminaWeight = statsConfig.stamina ?? 0;
    const mentalWeight = statsConfig.mental ?? 0;

    if (maxWeight > 0) {
        if ((physicalWeight === maxWeight || staminaWeight === maxWeight) && archClass === 'Comp Beasts') {
            hasArchetypeAdvantage = true;
        }
        if (mentalWeight === maxWeight && archClass === 'Strategists') {
            hasArchetypeAdvantage = true;
        }
    }
    if (hasArchetypeAdvantage) baseStat = Math.min(10.5, baseStat + 0.45);

    const luck = player.stats.luck ?? 5.5;
    const luckWeight = Math.max(0, statsConfig.luck ?? 0.75);

    const luckDelta = luck - 5.5;
    const critChance = luckDelta > 0
        ? Math.min(0.65, luckDelta * 0.08 * luckWeight)
        : 0;
    const fumbleChance = luckDelta < 0
        ? Math.min(0.65, Math.abs(luckDelta) * 0.08 * luckWeight)
        : 0;

    const roll = Math.random();
    const isLuckyBreak = roll < critChance;
    const isUnluckyBreak = !isLuckyBreak && roll < critChance + fumbleChance;

    const finalStat = isLuckyBreak
        ? baseStat * 1.25
        : isUnluckyBreak
            ? baseStat * 0.8
            : baseStat;

    const difficultyNoiseMap: Record<string, number> = {
        extreme: 0.35,
        hard: 0.25,
        moderate: 0.18,
        easy: 0.10,
    };
    let noiseFactor = difficultyNoiseMap[minigame.difficulty as keyof typeof difficultyNoiseMap] ?? 0.10;

    if (hasArchetypeAdvantage) noiseFactor *= 0.82;

    let score: number = 0;
    switch (minigame.scoreType) {
        case 'speed': {
            const safeStat = Math.max(0.5, finalStat);
            const baseTime = 50 + 270 / Math.pow(safeStat, 0.95);
            const noise = Math.round(baseTime * noiseFactor);
            const result = Math.round(baseTime) + randomInt(-noise, noise);
            score = Math.max(50, Math.min(590, result));
            break;
        }
        case 'duration': {
            // higher!!
            const preCritBase = baseStat * 400;
            const baseDuration = Math.round(finalStat * 400);
            const noise = Math.round(preCritBase * noiseFactor);
            const result = baseDuration + randomInt(-noise, noise);
            score = Math.max(75, Math.min(8400, result));
            break;
        }
        case 'score': {
            const max = minigame.scoreMax ?? 20;
            if (max <= 0) {
                score = 0;
                break;
            }

            const base = (max * 0.75) + (max * 0.10);
            const preCritBase = (baseStat / 10) * base;
            const baseScore = Math.round((finalStat / 10) * base);
            const noise = Math.max(1, Math.round(preCritBase * noiseFactor));
            const result = baseScore + randomInt(-noise, noise);
            score = Math.max(0, Math.min(max, result));
            break;
        }
        case 'stayOrFold': {
            const target = options?.goal ?? 50;

            const skillAccuracy = Math.max(0.05, 1.0 - baseStat * 0.085);
            const effectiveErrorPct = skillAccuracy * (1 + noiseFactor);
            const scaledTarget = Math.pow(target, 0.75);
            const maxOffset = Math.max(1, Math.round(scaledTarget * effectiveErrorPct));

            const roll1 = randomInt(-maxOffset, maxOffset);
            const roll2 = randomInt(-maxOffset, maxOffset);

            let finalOffset = isLuckyBreak
                ? (Math.abs(roll1) < Math.abs(roll2) ? roll1 : roll2)
                : isUnluckyBreak
                    ? (Math.abs(roll1) > Math.abs(roll2) ? roll1 : roll2)
                    : roll1;

            if (!isUnluckyBreak && luckDelta > 0 && Math.random() < luckDelta * 0.015 * luckWeight) {
                finalOffset = 0;
            }

            score = Math.max(1, target + finalOffset);
            break;
        }
        default: {
            score = Math.random() < 0.5 ? 1 : 0;
            break;
        }
    }
    return { score, isLuckyBreak, isUnluckyBreak }
}

export function generateCompetitionOutcomes(
    players: Houseguest[],
    minigame: Competition,
    options?: CompetitionResultOptions
): CompetitionResult[] {
    return players.map(player => ({
        competitor: player,
        outcome: generateCompetitionOutcome(player, minigame, options),
    }));
}

export function formatResult(score: number, minigame: Competition) {
    switch (minigame.scoreType) {
        case "speed":
        case "duration": {
            if (score >= 3600) {
                const h = Math.floor(score / 3600);
                const m = Math.floor((score % 3600) / 60);
                const s = score % 60;
                return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
            }
            const m = Math.floor(score / 60);
            const sRaw = score % 60;
            const s = Number.isInteger(sRaw)
                ? String(sRaw).padStart(2, '0')
                : sRaw.toFixed(1).padStart(4, '0');
            return `${String(m).padStart(2, '0')}:${s}`;
        }
        case "score": {
            const max = minigame.scoreMax || 20;
            const pfx = minigame.scorePrefix || '';
            const scoreStr = pfx ? Math.round(score).toLocaleString('en-US') : Math.round(score);
            const maxStr = pfx ? Math.round(max).toLocaleString('en-US') : Math.round(max);
            return `${pfx}${scoreStr} / ${pfx}${maxStr}`;
        }
        case 'stayOrFold': {
            const pfx = score === -1 ? "FOLD" : "STAY:";
            const scoreStr = pfx ? Math.round(score).toLocaleString('en-US') : "";
            return `${pfx} ${scoreStr}`;
        }
        case 'coin':
            return score === 1 ? 'Right' : 'Wrong';
        default:
            return `#${score}`;
    }
}

