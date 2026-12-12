import { GameState, getHouseguestById, Houseguest, PlayerProfile } from "../model";
import { cast$ } from "../subjects/subjects";
import { areShowmanced, showmanceAttractionMatches } from "./alliances";
import { randomInt } from "./utilities";

export type RelationshipRole = "none" | "queen" | "pawn" | "shield";

export interface Relationships {
    locked?: boolean;
    role?: RelationshipRole;
    strength?: number;
    romance?: number;
    romanceAffinity?: number;
    baseAffinity?: number;
    momentum?: number;
}

const ROMANCE_TRAIT_WEIGHTS = [0.34, 0.04, 0.04, 0.08, 0.14, -0.16, 0.04, 0.34];
const ROMANCE_TRAIT_WEIGHT_SUM = ROMANCE_TRAIT_WEIGHTS.reduce((s, w) => s + Math.abs(w), 0);

const ROMANCE_RELATIONSHIP_ECHO = 0.4;
const SHOWMANCE_RELATIONSHIP_ECHO = 0.65;

export function noiseScale(traits: number[]) {
    const d4 = traits[4];
    const d7 = traits[7];
    return 0.5 + (1 - d4) * 0.6 + (d7 + 1) * 0.25;
}

function romanceAffinityFromCompatVec(compatVec: number[]) {
    if (!compatVec) return 0;
    const raw = compatVec.reduce((s, v, d) => s + v * ROMANCE_TRAIT_WEIGHTS[d], 0);
    return Math.max(-1, Math.min(1, raw / ROMANCE_TRAIT_WEIGHT_SUM));
}

export function firstImpressions(gameState: GameState) {
    const hgs = gameState.houseguests;
    const initialSource = cast$.value.options?.relationships ?? firstImpressionsMap(hgs);
    for (let i = 0; i < hgs.length; i++) {
        if (!gameState.relationships[i]) {
            gameState.relationships[i] = {};
        }
        for (let j = 0; j < hgs.length; j++) {
            if (i === j) continue;
            const relationship = initialSource[i]?.[j];
            if (relationship) {
                gameState.relationships[i][j] = {
                    ...relationship
                };
            }
        }
    }
}

export function firstImpressionsMap(hgs: PlayerProfile[]): Record<number, Record<number, Relationships>> {
    const relationships: Record<number, Record<number, Relationships>> = {};
    const expand = (val: number, power = 0.75) => Math.sign(val) * Math.pow(Math.abs(val), power);
    const bellNoise = (spread: number) => (((Math.random() + Math.random()) / 2) - 0.5) * spread;

    const CLASH_TRAITS = new Set([5, 7]);

    hgs.forEach((a, aIdx) => {
        if (!relationships[aIdx]) relationships[aIdx] = {};

        hgs.forEach((b, bIdx) => {
            if (aIdx === bIdx) return;

            const rawCompatVec = a.traits.map((ta, d) => ta * b.traits[d]);

            const friendshipCompatVec = rawCompatVec.map((prod, d) => {
                if (CLASH_TRAITS.has(d)) {
                    return a.traits[d] > 0 && b.traits[d] > 0 ? -prod : prod * 0.5;
                }
                return prod;
            });

            const simScore = friendshipCompatVec.length > 0
                ? friendshipCompatVec.reduce((s, v) => s + v, 0) / friendshipCompatVec.length
                : 0;

            const aOpenness = (a.traits[0] + a.traits[6]) * 0.12;
            const bCharm = (b.traits[0] * 0.12) + ((b.stats.charisma - 5.5) / 25);

            const rawBase = Math.max(-1, Math.min(1, simScore * 0.75 + aOpenness + bCharm));
            const baseAffinity = expand(rawBase);

            const strength = Math.round(Math.max(-100, Math.min(100, baseAffinity * 60 + bellNoise(28))));

            const canRomance = showmanceAttractionMatches(
                { ...a, id: aIdx } as Houseguest,
                { ...b, id: bIdx } as Houseguest
            );
            const romanceAffinity = canRomance ? expand(romanceAffinityFromCompatVec(rawCompatVec)) : 0;
            const romance = canRomance
                ? Math.round(Math.max(0, Math.min(45, romanceAffinity * 35 + bellNoise(14))))
                : 0;

            relationships[aIdx][bIdx] = {
                strength,
                momentum: 0,
                baseAffinity,
                romanceAffinity,
                romance,
                role: "none",
            };
        });
    });
    return relationships;
}


export function clearAllRelationships(relationship: Record<number, Record<number, Relationships>>, hgs: number) {
    const relationships: Record<number, Record<number, Relationships>> = relationship;
    for (let i = 0; i < hgs; i++) {
        for (let j = 0; j < hgs; j++) {
            if (i === j || !relationships[i]) continue;
            const rel = relationships[i]?.[j];
            rel.strength = 0;
            rel.romance = 0;
        }
    }
    return relationships;
}

export function decayAllRelationships(relationship: Record<number, Record<number, Relationships>>, hgs: number) {
    const relationships: Record<number, Record<number, Relationships>> = relationship;
    for (let i = 0; i < hgs; i++) {
        for (let j = 0; j < hgs; j++) {
            if (i === j || !relationships[i]) continue;
            const rel = relationships[i]?.[j];
            if (rel.strength && !rel.locked) rel.strength *= 0.93;
        }
    }
    return relationships;
}

export function randomizeAllRelationships(
    relationship: Record<number, Record<number, Relationships>>,
    hgs: number
): Record<number, Record<number, Relationships>> {
    const nextRelationships: Record<number, Record<number, Relationships>> = {};

    for (let i = 0; i < hgs; i++) {
        nextRelationships[i] = {};
        for (let j = 0; j < hgs; j++) {
            if (i === j) continue;

            const existing = relationship?.[i]?.[j];
            const strength = randomInt(-100, 100);
            const romance = randomInt(0, 100);

            nextRelationships[i][j] = {
                momentum: 0,
                ...existing,
                strength,
                romance,
            };
        }
    }

    return nextRelationships;
}

export function getRelationshipStrength(gameState: GameState, a: Houseguest, b: Houseguest) {
    return (a.relationshipWith(gameState, b) + b.relationshipWith(gameState, a)) / 2;
}

export function getRomanceStrength(gameState: GameState, a: Houseguest, b: Houseguest) {
    return (a.romanceWith(gameState, b) + b.romanceWith(gameState, a)) / 2;
}

export function updateRelationship(gameState: GameState, from: number, to: number, delta: number) {
    if (from === to || delta === 0) return;

    const existing = gameState.relationships[from]?.[to];
    if (existing?.locked) return;

    const fromHg = getHouseguestById(gameState, from);
    if (!fromHg) return;

    const momentum = existing?.momentum ?? 0;
    const strength = existing?.strength ?? 0;

    const norm = (val: number) => (val + 1) / 2;
    const warmth = norm(fromHg.traits[0]);
    const ego = norm(fromHg.traits[5]);
    const trust = norm(fromHg.traits[6]);

    let effective: number;
    if (delta < 0) {
        const grudgeMultiplier = 0.95 + ((1 - trust) * 0.3) + (ego * 0.2);
        effective = delta * grudgeMultiplier;
    } else {
        const bondMultiplier = 0.9 + (warmth * 0.15) + (trust * 0.15);
        const resistance = Math.max(0.35, 1 - (Math.max(0, strength) / 150));
        effective = delta * bondMultiplier * resistance;
    }

    if (Math.abs(effective) < 18 && Math.abs(momentum) >= 3 && Math.sign(effective) !== Math.sign(momentum)) {
        effective *= 0.6;
    }

    effective = Math.round(effective);
    if (effective === 0) return;

    const nextStrength = Math.max(-100, Math.min(100, strength + effective));
    const actualDelta = nextStrength - strength;

    const fromRels = (gameState.relationships[from] ??= {});
    const rel = (fromRels[to] ??= { strength: 0, momentum: 0 });
    rel.strength = nextStrength;
    rel.momentum = Math.max(-30, Math.min(30, (momentum * 0.65) + (effective * 0.5)));

    const epDelta = (gameState.memory.episodeRelDelta[from] ??= {});
    epDelta[to] = (epDelta[to] ?? 0) + actualDelta;
}

export function updateRomance(gameState: GameState, from: number, to: number, delta: number) {
    const existing = gameState.relationships[from]?.[to];
    if (existing?.locked) return;

    const romance = existing.romance ?? 0;

    const fromRels = (gameState.relationships[from] ??= {});
    const rel = (fromRels[to] ??= { strength: 0, momentum: 0 });
    rel.romance = Math.max(0, Math.min(100, romance + delta));

    const echo = areShowmanced(gameState, from, to)
        ? SHOWMANCE_RELATIONSHIP_ECHO
        : ROMANCE_RELATIONSHIP_ECHO;
    updateRelationship(gameState, from, to, delta * echo);
}
