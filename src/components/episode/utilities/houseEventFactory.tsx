import {
    GameState,
    Houseguest,
    randomPlayer,
    nonEvictedHouseguestsSplit,
    excludeHouseguests,
    nonEvictedHouseguests,
} from "../../../model";
import React from "react";
import { getArchetypeClass, isRomanceArchetype } from "../../playerPortrait/archetypes";
import { buildIntruderEntryScene, getRomanceStrength, isWellDefined, linear_transform, pickRandom, randomInt, StatsMap, updateRelationship, updateRomance, weightedAvg } from "../../../utils";
import { HOUSE_EVENTS, HOUSE_STRATEGY_EVENTS, HouseEvent, HouseEventConfig } from "./houseEvents";
import { defaultGenderAttraction, SHOWMANCE_FORM_THRESHOLD, showmanceAttractionMatches } from "../../../utils/alliances";
import { HouseEventsSceneOptions } from "../scenes/houseEventsScene";
import _, { shuffle } from "lodash";
import { voteTargetScore } from "../../../utils/ai/aiApi";
import { updateEventPopularity } from "../../../utils/popularity";
import { createAllianceCoordEvent, createAlliancePairEvent, createLobbyingEvents, createWhisperEvent } from "./strategyEventFactory";
import { buildBaseThreatMap, computeVoterAlliancePlan } from "../../../utils/ai/aiUtils";
import { generateHouseConfessional } from "./confessionalEventFactory";
import { getPersonalityClass } from "../../playerPortrait/personalities";

let currentCategory: string | null = null;

interface TimeOfDayBlock {
    time: string;
    events: HouseEvent[];
}

// im gonna like. change back to jsx eventually
export function boldText(text: string): React.ReactNode {
    const parts = text.split(/(\*\*.*?\*\*)/g);

    return parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            const content = part.slice(2, -2);
            return <strong key={index}>{content}</strong>;
        }
        return part;
    });
}

function houseEventCount(aliveCount: number, houseVolatility = 0): number {
    if (aliveCount <= 2) return 3;

    const base = 5 * Math.sqrt(aliveCount) - 1;
    const jitter = Math.floor(Math.random() * 5) - 1;
    const dramaBonus = houseVolatility > 0.6 ? 2 : 0;

    return Math.max(5, Math.round(base + jitter + dramaBonus));
}

export function generateHouseEvents(
    splitIndex: number | null | undefined,
    gameState: GameState,
    povWinners: Houseguest[],
    hohWinners: Houseguest[],
    nominees: Houseguest[],
    options: HouseEventsSceneOptions
): TimeOfDayBlock[] {
    const PHASE_TIMES: Record<string, string[]> = {
        preHoH: ["sunrise", "morning", "afternoon", "evening", "night"],
        preNomination: ["sunrise", "morning", "afternoon"],
        preVetoComp: ["evening", "night"],
        preVetoCeremony: ["sunrise", "morning", "afternoon", "evening", "night"],
        preEviction: ["morning", "afternoon", "evening", "night"],
    };
    const timeOfDay = PHASE_TIMES[options.phase ?? ""] ?? ["sunrise", "morning", "afternoon", "evening", "night"];

    const blocks: TimeOfDayBlock[] = [];
    const house = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(hg => !hg.isHidden);
    const castSize = house.length;

    let moodSum = 0, moodCount = 0;
    if (castSize <= 100) {
        for (let i = 0; i < castSize; i++) {
            for (let j = 0; j < castSize; j++) {
                if (i === j) continue;
                const rel = house[i].relationshipWith(gameState, house[j]);
                if (rel !== null) {
                    moodSum += rel;
                    moodCount++;
                }
            }
        }
    } else {
        const sampleTarget = 2000;
        for (let s = 0; s < sampleTarget; s++) {
            const i = Math.floor(Math.random() * castSize);
            let j = Math.floor(Math.random() * (castSize - 1));
            if (j >= i) j++;

            const rel = house[i].relationshipWith(gameState, house[j]);
            if (rel !== null) {
                moodSum += rel;
                moodCount++;
            }
        }
    }
    const houseMood = moodCount > 0 ? (moodSum / moodCount) / 100 : 0;
    const maxNeu = 0.30;
    const minNeu = 0.05;

    const neuProb = maxNeu - Math.abs(houseMood) * (maxNeu - minNeu);
    const remaining = 1 - neuProb;

    const posProb = remaining * (0.5 + houseMood * 0.3);
    const negProb = remaining - posProb;

    const daytimeSlots = ["morning", "afternoon", "evening"];
    const specialSlot = pickRandom(daytimeSlots);

    const totalMax = houseEventCount(house.length, negProb);
    const perSlotBase = Math.floor(totalMax / 5);
    let remainder = totalMax % 5;

    type Bucket = "pos" | "neg" | "neu";

    for (const time of timeOfDay) {
        const slotEvents: HouseEvent[] = [];
        let slotMax = perSlotBase + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;

        if (time === specialSlot) {
            if (options.phase === "preVetoCeremony") slotEvents.push(...generatePreVetoEvents(gameState, splitIndex, povWinners, hohWinners, nominees));
            if (options.phase === "preEviction") slotEvents.push(...generatePreEvictionEvents(gameState, splitIndex, hohWinners, nominees, specialSlot));
            slotEvents.push(...generateIntruderEvents(gameState, splitIndex));
            slotMax += slotEvents.length;
        }

        const queues: Record<Bucket, Array<{ item: typeof HOUSE_EVENTS[number]; category: string; key: number }>> = {
            pos: [],
            neg: [],
            neu: [],
        };

        for (const item of HOUSE_EVENTS) {
            if (item.timeOfDay && !item.timeOfDay.includes(time)) continue;

            const rawWeight = getEventWeight(options, item, time);
            if (rawWeight <= 0) continue;

            const cat = item.category;
            const isPos = item.type === "positive" || (!item.type && cat === "bonding");
            const isNeg = item.type === "negative" || (!item.type && ["drama", "rivalry", "sabotage"].includes(cat));
            const bucket: Bucket = isPos ? "pos" : isNeg ? "neg" : "neu";

            queues[bucket].push({
                item,
                category: cat,
                key: -Math.log(Math.random()) / rawWeight,
            });
        }

        queues.pos.sort((a, b) => b.key - a.key);
        queues.neg.sort((a, b) => b.key - a.key);
        queues.neu.sort((a, b) => b.key - a.key);
        const bucketProbs: Record<Bucket, number> = {
            pos: posProb,
            neg: negProb,
            neu: neuProb,
        };

        while (slotEvents.length < slotMax) {
            const availableBuckets = (["pos", "neg", "neu"] as Bucket[]).filter(
                b => queues[b].length > 0 && bucketProbs[b] > 0
            );
            if (availableBuckets.length === 0) break;

            const totalProb = availableBuckets.reduce((sum, b) => sum + bucketProbs[b], 0);
            let roll = Math.random() * totalProb;
            let chosenBucket = availableBuckets[availableBuckets.length - 1];

            for (const b of availableBuckets) {
                roll -= bucketProbs[b];
                if (roll <= 0) {
                    chosenBucket = b;
                    break;
                }
            }

            while (queues[chosenBucket].length > 0) {
                const candidate = queues[chosenBucket].pop()!;

                currentCategory = candidate.category;
                const event = candidate.item.run(splitIndex, gameState);
                currentCategory = null;

                if (event) {
                    slotEvents.push(event);
                    if (event.confessional) {
                        const confessional = generateHouseConfessional(gameState, options, event.confessional);
                        if (confessional) {
                            slotEvents.push(confessional);
                            slotMax++;
                        }
                    }
                    break;
                }
            }
        }

        if (slotEvents.length > 0) blocks.push({ time, events: slotEvents });
    }
    return blocks;
}

export function generateIntruderEvents(
    gameState: GameState,
    splitIndex: number | null | undefined,
): HouseEvent[] {
    const enteringIds = nonEvictedHouseguests(gameState)
        .filter(c => c.intruder?.isIntruder && c.isHidden && c.intruder.introWeek === gameState.episode)
        .map(c => c.id);

    if (enteringIds.length === 0) return [];

    const enteredHgs: Houseguest[] = [];

    for (const id of enteringIds) {
        const hg = gameState.houseguests.find(h => h.id === id);
        if (hg) {
            hg.isHidden = false;
            enteredHgs.push(hg);
        }
    }

    const scene = buildIntruderEntryScene(gameState, enteredHgs);
    return scene;
}

export function generatePreVetoEvents(
    gameState: GameState,
    splitIndex: number | null | undefined,
    povWinners: Houseguest[],
    hohWinners: Houseguest[],
    nominees: Houseguest[],
): HouseEvent[] {
    let events: HouseEvent[] = [];

    const preVetoPool: any[] = [];
    const gameMemory = gameState.memory;
    const houseguests = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(hg => !hg.isHidden);
    if (povWinners.length && nominees.length && houseguests.length > 3) {
        const pushTarget = randomPlayer(nominees);
        const pov = randomPlayer(povWinners);

        const restrictedIds = new Set<number>([
            ...hohWinners
                .filter(record => record.hoh.nominated.some(nom => nom.id === pushTarget.id))
                .map(record => record.id),
            ...nominees.map(n => n.id),
            pov.id
        ]);
        const swingPool = houseguests.filter(guest => !restrictedIds.has(guest.id));
        if (swingPool.length) {
            const swing = randomPlayer(swingPool);
            const povIsHoH = hohWinners.some(hoh => hoh.id === pov.id)
            const charisma = swing.stats.charisma;
            const baseChance = (povIsHoH ? 0.3 : 0.03) + (charisma - 5) * (povIsHoH ? 0.06 : 0.02);
            const persuaded = Math.random() < baseChance;
            const sN = swing.preferredName(gameState);
            const vN = pov.preferredName(gameState);
            const tN = pushTarget.preferredName(gameState);
            preVetoPool.push(() => {
                if (!gameMemory.lobbyingLog[pov.id]) gameMemory.lobbyingLog[pov.id] = {};
                gameMemory.lobbyingLog[pov.id][pushTarget.id] = { target: pushTarget, direction: 'veto_save', persuaded };
                const consolidateEvents = HOUSE_STRATEGY_EVENTS.consolidateVeto;
                persuaded && applyRelationship(gameState, pov, swing, 10, 0.5);
                return {
                    category: 'strategy',
                    portraits: [pov, swing],
                    locations: ["Living Room", "Kitchen", "Backyard", "Bedroom"],
                    text: <>{pickRandom(consolidateEvents)(sN, vN, tN)} Whether it worked will have to wait for the ceremony.</>,
                };
            });
        }
    }

    const max = randomInt(7, 9);
    const shuffledPool = shuffle(preVetoPool);
    const poolCount = Math.min(shuffledPool.length, Math.floor(max / 2));
    for (let i = 0; i < poolCount; i++) {
        const evt = shuffledPool[i]();
        if (evt) events.push(evt);
    }
    return events;
}

export function generatePreEvictionEvents(
    gameState: GameState,
    splitIndex: number | null | undefined,
    hohWinners: Houseguest[],
    nominees: Houseguest[],
    timeOfDay: string
) {
    let events: HouseEvent[] = [];

    const committedAgainst = new Map<number, Set<number>>();
    const preEvictionPool: any[] = [];
    const gameMemory = gameState.memory;
    const houseguests = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(hg => !hg.isHidden);

    const hgMap = new Map(houseguests.map(hg => [hg.id, hg]));
    const nomineeIds = new Set(nominees.map(n => n.id));

    if (nominees.length) {
        const nom = randomPlayer(nominees);
        const nN = nom.preferredName(gameState);
        const charisma = nom.stats.charisma;
        const popSwing = charisma >= 7 ? 2 : charisma <= 3 ? -2 : 1;
        preEvictionPool.push(() => {
            const standWinEvents = HOUSE_STRATEGY_EVENTS.standWin;
            const standLoseEvents = HOUSE_STRATEGY_EVENTS.standLose;
            applyEventPopularity(nom, popSwing);
            return {
                category: popSwing > 0 ? 'spotlight' : 'drama',
                portraits: [nom],
                locations: ["Living Room"],
                text: popSwing > 0
                    ? pickRandom(standWinEvents)(nN)
                    : pickRandom(standLoseEvents)(nN),
            };
        });

        // likely targets
        const baseThreatMap = buildBaseThreatMap(splitIndex, gameState);
        const topTargetCache = new Map<number, number | null>();
        for (const al of gameState.alliances) {
            if (!al.isActive) continue;
            const members = al.members.map(id => hgMap.get(id)).filter(isWellDefined);
            if (members.length < 2) continue;

            for (const member of members) {
                if (nomineeIds.has(member.id)) continue;

                let likelyTargetId = topTargetCache.get(member.id);
                if (likelyTargetId === undefined) {
                    const alliancePlan = computeVoterAlliancePlan(gameState, member, nomineeIds);
                    let bestId: number | null = null;
                    let bestScore = -Infinity;
                    for (const n of nominees) {
                        const score = voteTargetScore(splitIndex, gameState, member, n, 'eviction', baseThreatMap.get(n.id), alliancePlan);
                        if (score > bestScore) {
                            bestScore = score;
                            bestId = n.id;
                        }
                    }
                    likelyTargetId = bestId;
                    topTargetCache.set(member.id, likelyTargetId);
                }

                if (likelyTargetId != null) {
                    if (!committedAgainst.has(member.id)) committedAgainst.set(member.id, new Set());
                    committedAgainst.get(member.id)!.add(likelyTargetId);
                }
            }
        }

        preEvictionPool.push(...createLobbyingEvents(gameState, houseguests, hohWinners, nominees, committedAgainst));
        preEvictionPool.push(...createWhisperEvent(gameState, houseguests, hohWinners, nominees));
        preEvictionPool.push(...createAlliancePairEvent(gameState, houseguests, hohWinners, nominees));
        events.push(...createAllianceCoordEvent(splitIndex, gameState, houseguests, nominees));
    }

    if (hohWinners && houseguests.length > 3) {
        const swingPool = excludeHouseguests(houseguests, hohWinners || []).filter(c => !nomineeIds.has(c.id));
        const swing = swingPool.length ? randomPlayer(swingPool) : null;
        if (swing && nominees.length) {
            const hoh = randomPlayer(hohWinners);
            const hN = hoh.preferredName(gameState);
            const sN = swing.preferredName(gameState);
            const pushTarget = randomPlayer(nominees);
            const tN = pushTarget.preferredName(gameState);
            preEvictionPool.push(() => {
                if (!gameMemory.lobbyingLog[swing.id]) gameMemory.lobbyingLog[swing.id] = {};
                gameMemory.lobbyingLog[swing.id][pushTarget.id] = { direction: 'evict', persuaded: true };
                const consolidateEvents = HOUSE_STRATEGY_EVENTS.consolidateEviction;
                applyRelationship(gameState, hoh, swing, 10, 0.5);
                return {
                    category: 'strategy',
                    portraits: [hoh, swing],
                    locations: ["HoH Room"],
                    text: `${pickRandom(consolidateEvents)(hN, sN, tN)} It came straight from the Head of Household, which is the part that matters.`,
                };
            });
        }
    }

    const max = randomInt(7, 9);
    const shuffledPool = shuffle(preEvictionPool).filter(isWellDefined);
    const poolCount = Math.min(shuffledPool.length, Math.floor(max / 2));
    for (let i = 0; i < poolCount; i++) {
        const evt = shuffledPool[i]();
        if (evt) events.push(evt);
    }

    return events;
}

function getEventWeight(
    options: HouseEventsSceneOptions,
    event: HouseEventConfig,
    currentTime: string
): number {
    if (event.tags?.includes("preVetoComp")) {
        return options.phase === "preVetoComp" ? 10 : 0;
    }

    let weight = 1;
    if (event.tags?.includes("secretTwin")) weight *= 5;
    if (event.tags?.includes("HoH")) weight *= 3;
    if (event.timeOfDay?.includes("morning") && currentTime === "morning") weight *= 5;

    return weight;
}

function personalityWeightForCategory(persCls: string | null, category: string): number {
    if (!persCls || persCls === "Neutral") return 1;

    if (persCls === "Chaotic") {
        return 0.7 + Math.random() * 0.75;
    }

    return PERSONALITY_CLASS_EVENT_WEIGHTS[persCls]?.[category] ?? 1;
}

function traitWeightForCategory(category: string, stats: StatsMap, traits: number[]) {
    const [
        warmth,
        loyalty,
        authenticity,
        cooperation,
        composure,
        ego,
        trust,
        intensity,
    ] = traits;

    const normalizeStat = (val: number) => -1 + ((val - 1) * 2) / 9;
    const physical = normalizeStat(stats.physical);
    const mental = normalizeStat(stats.mental);
    const stamina = normalizeStat(stats.stamina);
    const charisma = normalizeStat(stats.charisma);
    const luck = normalizeStat(stats.luck);
    const temper = normalizeStat(stats.temper);

    let weight = 0;

    switch (category) {
        case "bonding":
            weight = weightedAvg([
                [charisma, 0.9],
                [loyalty, 0.7],
                [trust, 0.6],
                [authenticity, 0.5],
                [warmth, 0.3],
            ]);
            break;

        case "communal":
            weight = weightedAvg([
                [cooperation, 0.8],
                [charisma, 0.7],
                [temper, 0.5],
                [warmth, 0.4],
                [ego, -0.4],
            ]);
            break;

        case "confessional": {
            const baseFrequencyBoost = 0.35;
            const personalityInfluence = weightedAvg([
                [charisma, 0.7],
                [ego, 0.6],
                [intensity, 0.5],
                [temper, -0.4],
            ]);
            weight = baseFrequencyBoost + (personalityInfluence * 0.65);
            break;
        }

        case "drama":
            weight = weightedAvg([
                [intensity, 0.8],
                [temper, -0.8],
                [ego, 0.6],
                [composure, -0.6],
            ]);
            break;

        case "exercise":
            weight = weightedAvg([
                [physical, 1.0],
                [intensity, 0.7],
                [stamina, 0.5],
                [composure, 0.2],
            ]);
            break;

        case "rivalry":
            weight = weightedAvg([
                [intensity, 0.8],
                [mental, 0.7],
                [physical, 0.6],
                [ego, 0.5],
                [cooperation, -0.4],
            ]);
            break;

        case "romance":
            weight = weightedAvg([
                [charisma, 1.0],
                [warmth, 0.7],
                [authenticity, 0.5],
                [intensity, 0.4],
            ]);
            break;

        case "sabotage":
            weight = weightedAvg([
                [mental, 0.8],
                [ego, 0.7],
                [loyalty, -0.6],
                [intensity, 0.5],
                [trust, -0.4],
            ]);
            break;

        case "spotlight":
            weight = weightedAvg([
                [ego, 1.0],
                [intensity, 0.8],
                [composure, -0.3],
            ]);
            break;

        case "showmance":
            weight = weightedAvg([
                [charisma, 0.9],
                [ego, 0.7],
                [authenticity, -0.6],
                [stamina, 0.5],
                [warmth, 0.3],
            ]);
            break;

        default:
            weight = 0;
            break;
    }
    const CURVE_BASE = 2.5;
    return Math.pow(CURVE_BASE, Math.max(-1, Math.min(1, weight)));
}

function totalWeightFuncForCategory(category: string | null) {
    if (!category) return null;

    const archClassWeights = ARCHETYPE_CLASS_EVENT_WEIGHTS as Record<string, Record<string, number>>;
    const persClassWeights = PERSONALITY_CLASS_EVENT_WEIGHTS as Record<string, Record<string, number>>;

    const hasAny =
        Object.values(archClassWeights).some(m => isWellDefined(m[category])) ||
        Object.values(persClassWeights).some(m => isWellDefined(m[category])) ||
        true;

    if (!hasAny) return null;
    return (c: Houseguest) => {
        const { archetype, personality, stats, traits } = c;

        const archCls = getArchetypeClass(archetype);
        const aCW = archCls ? (archClassWeights[archCls]?.[category] ?? 1) : 1;
        if (aCW <= 0) return 0;

        const persCls = getPersonalityClass(personality);
        const pCW = personalityWeightForCategory(persCls, category);
        if (pCW <= 0) return 0;

        const tW = traitWeightForCategory(category, stats, traits);
        return aCW * pCW * tW;
    };
}

function resolveWeightFunc(weightFunc?: (p: Houseguest) => number) {
    return weightFunc || totalWeightFuncForCategory(currentCategory);
}

// this is actually just fucking wack
function randomPlayerWeighted<T>(players: T[], weightFunc: (p: T) => number): T {
    const weights = players.map(x => Math.max(0, weightFunc(x)));
    const total = weights.reduce((s, w) => s + w, 0);
    if (total <= 0) {
        return players[Math.floor(Math.random() * players.length)];
    }
    let r = Math.random() * total;
    for (let i = 0; i < players.length; i++) { r -= weights[i]; if (r <= 0) return players[i]; }
    return players[players.length - 1];
}

function randomPlayersWeighted(
    players: Houseguest[],
    amount: number,
    weightFunc: (p: Houseguest) => number
): Houseguest[] {
    const pool = [...players];
    const chosen: Houseguest[] = [];

    for (let i = 0; i < amount && pool.length > 0; i++) {
        const picked = randomPlayerWeighted(pool, weightFunc);
        chosen.push(picked);
        const idx = pool.indexOf(picked);
        if (idx !== -1) pool.splice(idx, 1);
    }

    return chosen;
}

function getValidHouseguests(
    splitIndex: number | null | undefined,
    gameState: GameState,
    filter?: (p: Houseguest) => boolean
): Houseguest[] {
    const validHgs = nonEvictedHouseguestsSplit(splitIndex, gameState);
    if (!filter) return validHgs.filter(c => !c.isHidden);
    return validHgs.filter(c => !c.isHidden && filter(c));
}

export function validSolo(
    splitIndex: number | null | undefined,
    gameState: GameState,
    filter?: (p: Houseguest) => boolean,
    weightFunc?: (p: Houseguest) => number
): Houseguest | null {
    const pool = getValidHouseguests(splitIndex, gameState, filter);
    if (!pool.length) return null;
    const wf = resolveWeightFunc(weightFunc);
    return wf ? randomPlayerWeighted(pool, wf) : randomPlayer(pool);
}

export function validVillain(splitIndex: number | null | undefined, gameState: GameState, filter?: (p: Houseguest) => boolean) {
    const pool = getValidHouseguests(splitIndex, gameState, filter);
    if (!pool.length) return null;
    return randomPlayerWeighted(pool, c => {
        const traits = c.traits;
        const composure = traits[4], intensity = traits[7], ego = traits[5], warmth = traits[0], cooperation = traits[3];
        const weight = ((composure * 0.9) + (intensity * 0.8) + (ego * 0.8) + (-warmth * 0.7) + (-cooperation * 0.6)) / 3.8;
        return linear_transform(weight, -1, 1, 0.01, 2);
    });
}

export function validTarget(splitIndex: number | null | undefined, gameState: GameState, target: Houseguest) {
    const pool = getValidHouseguests(splitIndex, gameState, c => c.id !== target.id);
    if (!pool.length) return null;
    const withRel = pool.filter(c => gameState.relationships[c.id]?.[target.id] !== undefined);
    return withRel.length ? randomPlayer(withRel) : randomPlayer(pool);
}

export function validFrameTarget(splitIndex: number | null | undefined, gameState: GameState, target: Houseguest) {
    const pool = getValidHouseguests(splitIndex, gameState, c => c.id !== target.id);
    if (!pool.length) return null;
    return randomPlayerWeighted(pool, c => {
        const rel = target.relationshipWith(gameState, c);
        return Math.max(5, 60 - rel);
    });
}

export function validPair(splitIndex: number | null | undefined, gameState: GameState, filter?: (p: Houseguest) => boolean, weightFunc?: (p: Houseguest) => number): Houseguest[] | null {
    const pool = getValidHouseguests(splitIndex, gameState, filter);
    if (pool.length < 2) return null;
    const wf = resolveWeightFunc(weightFunc);
    if (!wf) return shuffle(pool).slice(0, 2);
    return randomPlayersWeighted(pool, 2, wf);
}

export function validRelationshipPair(splitIndex: number | null | undefined, gameState: GameState, wantPos?: boolean, wantNeg?: boolean): Houseguest[] | null {
    const pool = getValidHouseguests(splitIndex, gameState);
    const n = pool.length;
    if (n < 2) return null;

    const maxAttempts = n * 2;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const i = Math.floor(Math.random() * n);
        let j = Math.floor(Math.random() * n);
        while (i === j) {
            j = Math.floor(Math.random() * n);
        }

        const h1 = pool[i];
        const h2 = pool[j];
        const s = (h1.relationshipWith(gameState, h2) + h2.relationshipWith(gameState, h1)) / 2;

        const matchesPos = wantPos && s > 0;
        const matchesNeg = wantNeg && s < 0;
        const noFilters = !wantPos && !wantNeg;

        if (matchesPos || matchesNeg || noFilters) return [h1, h2];
    }
    return validPair(splitIndex, gameState);
}

export function validAttractedPair(splitIndex: number | null | undefined, gameState: GameState): [Houseguest, Houseguest] | null {
    const takenIds = new Set<number>();
    for (const al of gameState.alliances || []) {
        if (al.isActive && al.isShowmance) {
            al.members.forEach(id => takenIds.add(id));
        }
    }

    const candidates = getValidHouseguests(splitIndex, gameState)
        .filter(hg => !takenIds.has(hg.id) && !hg.disableShowmances && hg.age >= 13)
        .map(hg => ({
            hg,
            attracted: hg.attractedTo || defaultGenderAttraction(hg.gender)
        }));

    if (candidates.length < 2) return null;

    const pairs: [Houseguest, Houseguest][] = [];
    for (let i = 0; i < candidates.length; i++) {
        for (let j = i + 1; j < candidates.length; j++) {
            const a = candidates[i], b = candidates[j];
            if (showmanceAttractionMatches(a.hg, b.hg, a.attracted, b.attracted)) {
                pairs.push([a.hg, b.hg]);
            }
        }
    }

    return pairs.length ? randomPlayerWeighted(pairs, ([a, b]) => {
        const avgRomance = getRomanceStrength(gameState, a, b);
        const nearFormation = avgRomance >= SHOWMANCE_FORM_THRESHOLD ? 2 : 0;
        return 1 + (isRomanceArchetype(a) ? 2 : 0) + (isRomanceArchetype(b) ? 2 : 0) + Math.min(avgRomance, 6) + nearFormation;
    }) : null;
}

export function validShowmancePair(splitIndex: number | null | undefined, gameState: GameState): Houseguest[] | null {
    const alive = getValidHouseguests(splitIndex, gameState);
    const aliveMap = new Map(alive.map(c => [c.id, c]));

    const activePairs = (gameState.alliances || [])
        .filter(al => al.isActive && al.isShowmance && al.members.length >= 2 && al.members.every(id => aliveMap.has(id)));
    if (!activePairs.length) return null;

    const al = randomPlayerWeighted(activePairs, pair => {
        const a = aliveMap.get(pair.members[0])!;
        const b = aliveMap.get(pair.members[1])!;
        const avgRomance = getRomanceStrength(gameState, a, b);
        return 1 + (isRomanceArchetype(a) ? 2 : 0) + (isRomanceArchetype(b) ? 2 : 0) + Math.min(avgRomance, 6);
    });
    const a = aliveMap.get(al.members[0]);
    const b = aliveMap.get(al.members[1]);
    return (a && b) ? [a, b] : null;
}

export function validTrio(splitIndex: number | null | undefined, gameState: GameState, filter?: (p: Houseguest) => boolean, weightFunc?: (p: Houseguest) => number): Houseguest[] | null {
    const pool = getValidHouseguests(splitIndex, gameState, filter);
    if (pool.length < 3) return null;
    const wf = resolveWeightFunc(weightFunc);
    if (!wf) return shuffle(pool).slice(0, 3);
    return randomPlayersWeighted(pool, 3, wf);
}

export function validGroup(
    splitIndex: number | null | undefined,
    gameState: GameState,
    amount: number,
    filter?: (p: Houseguest) => boolean,
    weightFunc?: (p: Houseguest) => number
): Houseguest[] | null {
    const pool = getValidHouseguests(splitIndex, gameState, filter);
    if (pool.length < amount) return null;
    const size = Math.min(pool.length, amount);
    const wf = resolveWeightFunc(weightFunc);
    if (!wf) return shuffle(pool).slice(0, size);
    return randomPlayersWeighted(pool, size, wf);
}

export function applyRelationship(gameState: GameState, a: Houseguest, b: Houseguest, delta: number, echo = 0.5) {
    updateRelationship(gameState, a.id, b.id, delta);
    const ratio = delta * echo;
    if (ratio !== 0) updateRelationship(gameState, b.id, a.id, ratio);
}

export function applyGroupRelationship(gameState: GameState, houseguests: Houseguest[], amount: number) {
    const length = houseguests.length;
    for (let i = 0; i < length; i++) {
        const hgI = houseguests[i];
        for (let j = i + 1; j < length; j++)
            applyRelationship(gameState, hgI, houseguests[j], amount);
    }
}

export function applyHouseRelationship(splitIndex: number | null | undefined, gameState: GameState, hero: Houseguest, amount: number): void {
    const house = getValidHouseguests(splitIndex, gameState);
    for (const villain of house) if (villain.id !== hero.id) applyRelationship(gameState, hero, villain, amount);
}

export function applyRomance(gameState: GameState, a: Houseguest, b: Houseguest, delta: number, echo = 0.5) {
    updateRomance(gameState, a.id, b.id, delta);
    const ratio = delta * echo;
    if (ratio !== 0) updateRomance(gameState, b.id, a.id, ratio);
}

export function applyEventPopularity(hero: Houseguest, amount: number) {
    updateEventPopularity(hero, amount > 0 ? amount + 3 : amount - 3);
}

const ARCHETYPE_CLASS_EVENT_WEIGHTS: Record<string, Record<string, number>> = {
    "Comp Beasts": { spotlight: 1.15, rivalry: 1.1, exercise: 1.20 },
    "Strategists": { confessional: 1.15, sabotage: 1.15, rivalry: 0.85 },
    "Social Butterflies": { bonding: 1.3 },
    "Floaters": { bonding: 1.25, drama: 0.75, spotlight: 0.85, exercise: 0.85, rivalry: 0.85, confessional: 0.75 },
    "Showmances": { romance: 1.35, showmance: 1.3, bonding: 1.15, confessional: 1.05 },
    "Villains": { drama: 1.3, sabotage: 1.2, confessional: 1.2, rivalry: 1.25, communal: 0.85 },
    "Production Pets": { spotlight: 1.3, confessional: 1.25, rivalry: 1.15, sabotage: 0.85 },
    "Jesters": { confessional: 1.2, bonding: 1.2, spotlight: 1.15, sabotage: 1.15, communal: 0.85 },
    "Superfans": { confessional: 1.15, bonding: 1.15, spotlight: 0.85, exercise: 0.75 },
    "Homemakers": { communal: 1.3, bonding: 1.1, confessional: 0.9, exercise: 0.75, sabotage: 0.75, spotlight: 0.85, rivalry: 0.75 },
    "Underdogs": { spotlight: 1.15, confessional: 1.1, exercise: 1.10, rivalry: 1.15 },
    "Outcasts": { rivalry: 1.25, drama: 1.2, bonding: 0.75, spotlight: 0.85, romance: 0.75, confessional: 0.85 },
    "Confessionalists": { confessional: 1.35, spotlight: 1.15, drama: 1.15 },
};

const PERSONALITY_CLASS_EVENT_WEIGHTS: Record<string, Record<string, number>> = {
    "Lawful": {
        communal: 1.2,
        bonding: 1.15,
        sabotage: 0.8,
        drama: 0.85,
        rivalry: 0.9,
    },
    "Neutral": {},
};