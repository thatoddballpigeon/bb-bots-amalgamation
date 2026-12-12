import { Houseguest, GameState, getHouseguestById, calculateThreatScore, nonEvictedHouseguestsSplit, nonEvictedHouseguests } from "../../model";
import { getStrongestAlliance } from "../alliances";
import { noiseScale, updateRelationship } from "../relationshipMap";
import { allianceEvents } from "../../components/episode/utilities/allianceEventFactory";
import { generateNominationReason } from "./generateExcuse";
import { buildBaseThreatMap, computeVoterAlliancePlan } from "./aiUtils";

export interface HouseguestsWithLogic {
    decisions: Houseguest[];
    reason: string;
}

export function pJurorVotesForHero(gameState: GameState, juror: Houseguest, hero: Houseguest, villain: Houseguest): number {
    const r1 = juror.relationshipWith(gameState, hero);
    const r2 = juror.relationshipWith(gameState, villain);
    return 1 / (1 + Math.exp(-(r1 - r2) / 50));
}

function getConvictionBonus(gameState: GameState, voter: Houseguest, target: Houseguest, context: string) {
    const c = gameState.convictions[voter.id]?.[target.id];
    if (!c) return 0;
    return context === 'nomination' ? c.strength * 20 : c.strength * 15;
}

function convictionOverridesAlliance(gameState: GameState, voter: Houseguest, target: Houseguest) {
    const c = gameState.convictions[voter.id]?.[target.id];
    return c && c.strength >= 30;
}

/*
function cleanSlateGap(gameState: GameState, a: number, b: number) {
    const map = gameState;
    if (!map) return null;
    const pk = [a, b].sort((x, y) => x - y).join('-');
    const e = map[pk];
    if (e === null) return null;
    return gameState.episode - e;
}
*/

// just. completely ported from Hasbeen Villa
// d0 warmth, d1 loyalty, d2 authenticity, d3 cooperation
// d4 composure, d5 ego, d6 trust, d7 intensity
export function archetypeNominationMod(
    splitIndex: number | null | undefined,
    gameState: GameState,
    voter: Houseguest,
    candidate: Houseguest,
    episodeDelta: number,
    aliveCount: number,
    baseThreat?: number
) {
    const candid = getHouseguestById(gameState, candidate.id);
    const t = voter.traits;
    const ct = candid.traits;
    const houseguests = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(
        c => c.id !== voter.id && c.id !== candid.id
    );

    const standingNorm = houseguests.length
        ? houseguests.reduce((s, c) => s + c.relationshipWith(gameState, candid), 0) / (houseguests.length * 100)
        : 0;
    const outwardRelNorm = houseguests.length
        ? houseguests.reduce((s, c) => s + candid.relationshipWith(gameState, c), 0) / (houseguests.length * 100)
        : 0;

    let mod = 0;

    const combo = (a: number, b: number) => Math.sqrt(Math.max(0, a) * Math.max(0, b));

    const volatility = combo(-t[4], t[7]);
    mod += -(episodeDelta / 100) * volatility * 0.7;

    const scheming = combo(-t[6], -t[3]);
    if (scheming > 0.05) {
        const juryCurve = Math.min(1, Math.max(0.15, (12 - aliveCount) / 8));
        mod += standingNorm * scheming * 26 * juryCurve;
    }

    const realness = Math.max(0, t[2]);
    if (realness > 0.1) {
        const fakeness = Math.max(0, -ct[2]);
        mod += fakeness * realness * 22;
    }

    const conforming = combo(t[3], t[1]);
    if (conforming > 0.1) mod += -standingNorm * conforming * 24;

    const empathy = combo(t[0], t[4]);
    if (empathy > 0.05) {
        const nomSympathy = Math.min(3, candid.nominations) * 6;

        const isUnderdog = standingNorm < 0 && outwardRelNorm > -0.2;
        const underdogSympathy = isUnderdog ? Math.abs(standingNorm) * 14 : 0;

        const endgameDampen = Math.min(1, Math.max(0.35, (aliveCount - 3) / 9));
        mod -= Math.max(nomSympathy, underdogSympathy) * empathy * endgameDampen;
    }


    const narcissism = Math.max(0, t[5]);
    if (narcissism > 0.05) {
        const charismaNorm = (candid.stats.charisma - 5) / 5;
        const candidateSpotlight = charismaNorm + Math.max(0, ct[5]) * 0.5 + Math.max(0, ct[7]) * 0.5;
        mod += candidateSpotlight * narcissism * 18;
    }

    const dramaSeeking = Math.max(0, t[7]);
    if (dramaSeeking > 0.2) {
        const candidatePassivity = Math.max(0, -ct[7]) * 0.6 + Math.max(0, -ct[5]) * 0.4;
        mod += candidatePassivity * dramaSeeking * 16;
    }

    if (aliveCount <= 12) {
        const gameSense = Math.max(
            combo(-t[6], -t[3]),
            (voter.stats.mental - 5) / 5
        );
        if (gameSense > 0.05) {
            const perceivedThreat = calculateThreatScore(gameState, candid, voter, baseThreat);

            const stageScale = Math.min(1, Math.max(0.2, (13 - aliveCount) / 8));
            mod += (perceivedThreat / 100) * gameSense * 32 * stageScale;
        }
    }

    return mod;
}

export function pickNominationTargets(
    splitIndex: number | null | undefined,
    gameState: GameState,
    hero: Houseguest,
    excluded: Set<number>,
    max: number,
    baseThreatMap: Map<number, number>
) {
    const houseguests = nonEvictedHouseguestsSplit(splitIndex, gameState);
    const nonEvictedCount = houseguests.filter(hg => !hg.isHidden).length;
    const candidates = houseguests.filter(c => !excluded.has(c.id));

    const baseAlliancePlan = computeVoterAlliancePlan(gameState, hero);

    const topTargets = candidates
        .map(c => ({
            contestant: c,
            score: voteTargetScore(splitIndex, gameState, hero, c, "nomination", baseThreatMap.get(c.id), baseAlliancePlan),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, max);

    const gameMemory = gameState.memory;
    const episode = gameState.episode;

    return topTargets.map(({ contestant: c, score }) => {
        const relationship = hero.relationshipWith(gameState, c);
        const episodeDelta = gameMemory.episodeRelDelta[hero.id]?.[c.id] ?? 0;
        const cvEntry = gameState.convictions[hero.id]?.[c.id];

        const dramaContrib = Math.max(0, -episodeDelta * 1.2);
        const relContrib = Math.max(0, -relationship * 0.55);

        const compWins = c.hoh.hohWins + c.pov.povWins;
        const totalStats = c.stats.physical + c.stats.mental + c.stats.stamina;
        const isThreatBased = compWins >= 1 || totalStats >= 25 || nonEvictedCount <= 5;

        let reason = "STRATEGIC";
        if (gameState.relationships[hero.id]?.[c.id]?.role === "pawn" && relationship >= 0) {
            reason = "PAWN";
        } else if (cvEntry && cvEntry.episodesHeld >= 1) {
            reason = "CONVICTION";
        } else if (relationship <= -60) {
            reason = "FEUD";
        } else if (episodeDelta <= -15 || (dramaContrib > relContrib && episodeDelta <= -10)) {
            reason = "DISRUPTIVE";
        } else if (relationship <= -40 && episode > 0) {
            reason = "TENSION";
        } else if (isThreatBased && nonEvictedCount > 5) {
            reason = "THREAT";
        } else if (c.nominations >= 2) {
            reason = "RECURRING_TARGET";
        } else if (relationship <= -10 && episode > 0) {
            reason = "GUT";
        }

        return { contestant: c, score, reason };
    });
}

export function pickVetoReplacement(
    splitIndex: number | null | undefined,
    gameState: GameState,
    saved: Houseguest,
    ineligible: Set<number>,
    fallbackNominator: number,
    baseThreatMap: Map<number, number>,
    count: number = 1
) {
    const _ineligible = new Set<number>([...ineligible]);
    const _scope = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(c => !c.isHidden);
    if (_scope) {
        gameState.houseguests.forEach(c => { if (c.isHidden || !_scope.some(s => s.id === c.id)) _ineligible.add(c.id); });
    }
    let replacementNoms: Houseguest[] | null = null;
    let replaceQuote: string | null = null;
    let mvpChainExhausted = false;
    let mvpChainPicker = null;

    const numToPick = Math.max(1, count);

    // Who actually named the replacement, for penalty/defection attribution downstream. The MVP
    // chain (backup shortlist or, once exhausted, the MVP winner picking fresh) is a secret pick
    // by the MVP, never the HoH -- distinct from mvpChainExhausted falling through to
    // fallbackNominator itself (e.g. Diamond Veto's IP), which IS attributable to that namer.
    let mvpNamer = null;
    if (!replacementNoms) {
        const nominator =
            mvpChainExhausted && mvpChainPicker
                ? mvpChainPicker
                : getHouseguestById(gameState, fallbackNominator);
        if (mvpChainExhausted && mvpChainPicker) mvpNamer = true;

        const eligible = gameState.houseguests.filter((c) => !c.isHidden && !_ineligible.has(c.id));

        if (nominator == null) {
            const byPop = eligible
                .slice()
                .sort((a, b) => a.popularity.popularity - b.popularity.popularity);
            const chosenList = byPop.slice(0, numToPick);
            if (chosenList.length > 0) {
                replacementNoms = chosenList;
                replaceQuote = "";
            }
        } else {
            const pickResults = pickNominationTargets(
                splitIndex,
                gameState,
                nominator,
                _ineligible,
                numToPick,
                baseThreatMap
            );

            const chosenList: Houseguest[] = pickResults
                .map((r) => r.contestant)
                .filter((c): c is Houseguest => Boolean(c));

            if (chosenList.length < numToPick) {
                const pickedIds = new Set(chosenList.map((c) => c.id));
                for (const candidate of eligible) {
                    if (chosenList.length >= numToPick) break;
                    if (!pickedIds.has(candidate.id)) {
                        chosenList.push(candidate);
                        pickedIds.add(candidate.id);
                    }
                }
            }

            if (chosenList.length > 0) {
                replacementNoms = chosenList;
                const quotes = chosenList.map((target, idx) =>
                    generateNominationReason(gameState, nominator, target, pickResults[idx]?.reason).quote
                );
                replaceQuote = quotes.filter(Boolean).join(" ");
            }
        }
    }

    return { replacementNoms, replaceQuote };
}

export function voteTargetScore(
    splitIndex: number | null | undefined,
    gameState: GameState,
    voter: Houseguest,
    target: Houseguest,
    context: string,
    baseThreat: number = 0,
    alliancePlan?: { bestTargetId: number | null; bonus: number }
) {
    const vId = voter.id;
    const tId = target.id;
    const v = getHouseguestById(gameState, vId);
    const t = getHouseguestById(gameState, tId);
    if (!v || !t) return 0;

    const [
        ,
        loyalty,
        ,
        ,
        composure,
        ego,
        ,
        intensity,
    ] = voter.traits;
    const aliveCount = gameState.remainingPlayers;
    const dirRel = voter.relationshipWith(gameState, target);

    const isTwinTarget = voter.secretTwin.isTwin && voter.secretTwin.twinPartner === tId;
    const strongestAlliance = isTwinTarget ? null : getStrongestAlliance(gameState, voter, target);
    const allied = strongestAlliance !== null;
    const allianceStrength = strongestAlliance?.strength ?? 5;

    const loyaltyMult = loyalty >= 0
        ? 1 + loyalty * 0.35
        : Math.max(0.15, 1 + loyalty * 0.75);
    const egoBackstab = context === 'nomination' && allied && ego > 0.3 && baseThreat >= 40
        ? 35 * ego
        : 0;

    const allianceWeight = context === 'nomination'
        ? -(55 + allianceStrength * 6) * loyaltyMult + egoBackstab
        : -(20 + allianceStrength * 2) * loyaltyMult;

    const allianceMod = isTwinTarget
        ? -500
        : (allied && !convictionOverridesAlliance(gameState, voter, target) ? allianceWeight : 0);

    const noiseScl = noiseScale(voter.traits);
    const erraticFactor = Math.max(0, -loyalty) * 0.06 + Math.max(0, -composure) * 0.06;
    const spikeChance = 0.06 + erraticFactor;
    const spikeDir = Math.random() < 0.5 ? 1 : -1;
    const impulseSpike = Math.random() < spikeChance
        ? spikeDir * (18 + Math.random() * 15) * noiseScl
        : 0;
    const noise = (Math.random() - 0.5) * 20 * noiseScl + impulseSpike;

    const voterToTargetRel = gameState.relationships[vId]?.[tId];
    let pawnQueenMod = 0;

    if (voterToTargetRel?.role === "queen") {
        pawnQueenMod = context === "veto_save" ? 300 : -400;
    } else if (context === "nomination" || context === "eviction") {
        const queenEntry = Object.entries(gameState.relationships[vId] ?? {})
            .find(([, rel]) => rel.role === "queen");

        if (queenEntry) {
            const queenId = Number(queenEntry[0]);
            const queen = getHouseguestById(gameState, queenId);
            if (queen && !queen.isEvicted) {
                const queenRelToTarget = queen.relationshipWith(gameState, target);
                const queenConviction = getConvictionBonus(gameState, queen, target, context);
                pawnQueenMod = (-queenRelToTarget * 0.5) + (queenConviction * 0.65);
            }
        }
    }

    if (voterToTargetRel?.role === "pawn") {
        if (context === "nomination") {
            const hasBackdoorTarget = nonEvictedHouseguestsSplit(splitIndex, gameState)
                .some((hg) => hg.id !== vId && hg.id !== tId && v.relationshipWith(gameState, hg) <= -30);
            pawnQueenMod = Math.abs(allianceMod) + (hasBackdoorTarget ? 20 : -25);
        } else if (context === "veto_save") {
            pawnQueenMod = -45;
        } else if (context === "eviction") {
            pawnQueenMod = aliveCount > 5 ? -55 : +40;
        }
    }

    if (context === 'veto_save') return -dirRel * 0.75 + allianceMod + pawnQueenMod + noise;

    const gameMemory = gameState.memory;
    const phaseFactor = Math.max(0.5, Math.min(1.4, 0.5 + (12 - aliveCount) * 0.09));
    const epDelta = gameMemory.episodeRelDelta[vId]?.[tId] ?? 0;

    const conviction = getConvictionBonus(gameState, voter, target, context === 'nomination' ? 'nomination' : 'eviction');
    const recencyWeight = context === 'nomination' ? 1.2 : 0.8;
    const recencyMult = 1 - composure * 0.4;
    const recency = -epDelta * recencyWeight * recencyMult;

    const threatMult = 1 + composure * 0.3;
    const threat = calculateThreatScore(gameState, target, voter, baseThreat) * phaseFactor * threatMult;
    const archMod = archetypeNominationMod(splitIndex, gameState, voter, target, epDelta, aliveCount, baseThreat);

    const isFloater = Math.abs(dirRel) < 15 && Math.abs(epDelta) < 5;
    const chaosMod =
        (isFloater && intensity > 0 ? 15 * intensity : 0) +
        (context === 'eviction' && allied && intensity > 0.3 ? 18 * intensity : 0);

    const isGoatTarget = dirRel <= -35 && baseThreat < 30;
    const egoMod =
        (threat * Math.max(0, ego) * 0.35) +
        (context === 'eviction' && isGoatTarget && ego > 0 ? -20 * ego : 0);

    let contextMod = 0;
    if (context === 'nomination') {
        const neverTargeted = !t.nominee.nominatedBy.some(n => n?.nominatorId === vId);
        const isRealThreat = baseThreat >= 35 || (t.hoh.hohWins + t.pov.povWins) >= 1;
        contextMod = (neverTargeted && isRealThreat) ? 20 : 0;
    } else if (context === 'eviction') {
        const lobbyEntry = gameMemory.lobbyingLog[vId]?.[tId];
        const swayFactor = 1 + Math.max(0, -loyalty) * 0.5;
        const lobby = lobbyEntry && lobbyEntry.persuaded ? (lobbyEntry.direction === 'evict' ? 30 : -30) * swayFactor : 0;

        const plan = alliancePlan ?? computeVoterAlliancePlan(gameState, v);
        const allianceCoordMod = plan.bestTargetId === tId ? plan.bonus : 0;

        contextMod = lobby + allianceCoordMod;
    }

    // Just buried the hatchet: strong reluctance to turn on a reconciliation partner right away, fading
    // over ~2 episodes. Softer for votes than for the HoH's own nominations.
    let reconMod = 0;
    if (context === 'nomination' || context === 'eviction') {
        const g = null;
        if (g != null && g >= 0 && g <= 2) reconMod = -(30 - g * 10) * (context === 'nomination' ? 10 : 5);
    }

    return -dirRel * 0.75 + conviction + allianceMod + recency + threat + archMod + contextMod + noise + reconMod + chaosMod + egoMod;
}

export function applyNominationMemory(
    gameState: GameState,
    nominees: Houseguest[],
    isReplacement: boolean = false
) {
    const aliveAtNom = nonEvictedHouseguests(gameState).filter(c => !c.isHidden);

    for (const nom of nominees) {
        const latestNom = nom.nominee.nominatedBy[nom.nominee.nominatedBy.length - 1];
        const nominatorId = latestNom?.nominatorId;

        nom.nominee.isNominated = true;
        nom.nominations++;

        if (nominatorId != null) {
            const nominator = getHouseguestById(gameState, nominatorId);
            if (!nominator) continue;

            const relRecord = gameState.relationships[nominator.id]?.[nom.id];
            const isPawn = relRecord?.role === "pawn" && nom.relationshipWith(gameState, nominator) >= 15;

            const basePenalty = isReplacement ? -35 : -30;
            const nomComposure = nom.traits[4] ?? 0;
            const nomHit = isPawn ? -8 : Math.round(basePenalty + nomComposure * 8);
            const hohHit = isPawn ? -3 : -10;

            updateRelationship(gameState, nom.id, nominator.id, nomHit);
            updateRelationship(gameState, nominator.id, nom.id, hohHit);

            const eligibleToNom = aliveAtNom.filter(c => c.id !== nominatorId && !c.hoh.isHoH);

            for (const al of gameState.alliances) {
                if (!al.isActive) continue;
                const memberSet = new Set<number>(al.members);
                if (!memberSet.has(nom.id) || !memberSet.has(nominatorId)) continue;

                const outsidersAvail = eligibleToNom.filter(c => !memberSet.has(c.id)).length;
                const outsidersNommed = nominees.filter(n => !memberSet.has(n.id)).length;
                const forcedNomination = eligibleToNom.length > 0
                    && outsidersAvail < nominees.length
                    && outsidersNommed >= Math.min(outsidersAvail, nominees.length);

                if (!(forcedNomination || isPawn)) {
                    al.members = al.members.filter(id => id !== nominatorId);
                    if (al.members.length < 2) {
                        al.isActive = false;
                    }
                    allianceEvents.push({ type: 'member_removed', alliance: al, removed: nominatorId });
                }
            }
        }
    }
}
