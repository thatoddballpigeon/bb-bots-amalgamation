import { excludeHouseguests, GameState, getHouseguestById, Houseguest, randomPlayer } from "../../../model";
import { applyRelationship } from "./houseEventFactory";
import { HOUSE_STRATEGY_EVENTS, HouseEvent } from "./houseEvents";
import { isWellDefined, updateRelationship, pickRandom } from "../../../utils";
import { voteTargetScore } from "../../../utils/ai/aiApi";
import { allianceEvents } from "./allianceEventFactory";
import { checkAllianceFormation } from "../../../utils/alliances";
import { buildBaseThreatMap, computeVoterAlliancePlan } from "../../../utils/ai/aiUtils";

export function createLobbyingEvents(
    gameState: GameState,
    houseguests: Houseguest[],
    hohWinners: Houseguest[],
    nominees: Houseguest[],
    committedAgainst: Map<number, Set<number>>
) {
    if (!nominees) return [];
    const gameMemory = gameState.memory;
    const pool: any[] = [];
    const nomineeIds = new Set(nominees.map(n => n.id));
    const eligibleVoters = excludeHouseguests(houseguests, hohWinners)
        .filter(c => !nomineeIds.has(c.id));

    if (eligibleVoters.length > 0) {
        nominees.forEach((nom) => {
            const nominee = getHouseguestById(gameState, nom.id);
            if (!nominee) return;

            const swingVoters = eligibleVoters.filter(v => {
                const rel = nominee.relationshipWith(gameState, v);
                return rel > -40 && rel < 60;
            });
            const voter = randomPlayer(swingVoters.length > 0 ? swingVoters : eligibleVoters);

            const nN = nominee.preferredName(gameState);
            const vN = voter.preferredName(gameState);
            const charisma = nominee.stats.charisma ?? 5;
            const baseChance = 0.35 + (charisma - 5) * 0.06;

            const voterIsCommitted = committedAgainst.get(voter.id)?.has(nominee.id) ?? false;
            const persuaded = voterIsCommitted ? false : Math.random() < baseChance;

            pool.push(() => {
                if (!gameMemory.lobbyingLog[voter.id]) gameMemory.lobbyingLog[voter.id] = {};
                gameMemory.lobbyingLog[voter.id][nominee.id] = { direction: 'protect', persuaded };
                applyRelationship(gameState, nominee, voter, 1, 0.3);

                const lobbyEvents = HOUSE_STRATEGY_EVENTS.lobby;
                const result = voterIsCommitted
                    ? `${vN} hears them out. The answer is already no.`
                    : persuaded
                        ? `${vN} is quiet for a second. Then: "I hear you." That is all. It is enough.`
                        : `${vN} listens the whole way through. At the end they just say "yeah" and change the subject.`;

                return {
                    category: 'strategy',
                    portraits: [nom, voter],
                    locations: ["Living Room", "Bedroom", "Kitchen", "Storage Room", "Backyard"],
                    text: `${pickRandom(lobbyEvents)(nN, vN)} ${result}`,
                };
            });
        });
    }
    return pool;
}

export function createWhisperEvent(
    gameState: GameState,
    houseguests: Houseguest[],
    hohWinners: Houseguest[],
    nominees: Houseguest[]
) {
    if (!nominees.length) return [];
    const pool: any[] = [];

    const excludedIds = new Set<number>([
        ...hohWinners.map(h => h.id),
        ...nominees.map(n => n.id),
    ]);

    const eligibleVoters = houseguests.filter(hg => !excludedIds.has(hg.id));
    if (eligibleVoters.length < 2) return [];

    const schemer = randomPlayer(eligibleVoters);
    const recipient = randomPlayer(eligibleVoters.filter(hg => hg.id !== schemer.id));
    const target = randomPlayer(nominees);

    const sN = schemer.preferredName(gameState);
    const rN = recipient.preferredName(gameState);
    const tN = target.preferredName(gameState);

    pool.push(() => {
        const gameMemory = gameState.memory;
        if (!gameMemory.whispers[schemer.id]) gameMemory.whispers[schemer.id] = [];
        gameMemory.whispers[schemer.id].push({ recipient: recipient.id, about: target.id, valence: -1 });

        const whisperEvents = HOUSE_STRATEGY_EVENTS.whisper;
        updateRelationship(gameState, recipient.id, target.id, -10);
        return {
            category: 'sabotage',
            portraits: [schemer, recipient, target],
            locations: ["Living Room", "Bedroom", "Kitchen", "Storage Room", "Backyard"],
            text: `${pickRandom(whisperEvents)(sN, rN, tN)} ${rN} and ${tN} will feel it.`,
        };
    });
    return pool;
}

export function createAllianceCoordEvent(
    splitIndex: number | null | undefined,
    gameState: GameState,
    houseguests: Houseguest[],
    nominees: Houseguest[]
) {
    const gameMemory = gameState.memory;
    const hgMap = new Map(houseguests.map(hg => [hg.id, hg]));
    const nomineeIds = new Set(nominees.map(n => n.id));

    const events: HouseEvent[] = [];
    const activeAlliances = (gameState.alliances || [])
        .filter(al => al.isActive && al.members.length >= 2)
        .sort((a, b) => b.strength - a.strength);

    if (!activeAlliances.length) return events;
    if (!gameMemory.allianceTargets) gameMemory.allianceTargets = [];

    const baseThreatMap = buildBaseThreatMap(splitIndex, gameState);
    const committedElsewhere = new Set<number>();

    activeAlliances.forEach((al, idx) => {
        const allAliveMembers = al.members.map(id => hgMap.get(id)).filter(isWellDefined);
        const nominated = allAliveMembers.filter(m => nomineeIds.has(m.id));
        const voterMembers = allAliveMembers.filter(m => !nomineeIds.has(m.id) && !m.hoh.isHoH);
        const hasNomineeInAlliance = nominated.length > 0;

        if (voterMembers.length < 2) return;

        const memberVotes = voterMembers.map(member => {
            if (committedElsewhere.has(member.id)) {
                return { member, likelyTarget: null, topScore: 0, forcedFence: true };
            }

            let bestNom: Houseguest | null = null;
            let bestScore = -Infinity;
            for (const nom of nominees) {
                const alliancePlan = computeVoterAlliancePlan(gameState, member, nomineeIds);
                const score = voteTargetScore(splitIndex, gameState, member, nom, 'eviction', baseThreatMap.get(nom.id), alliancePlan);
                if (score > bestScore) {
                    bestScore = score;
                    bestNom = nom;
                }
            }
            return { member, likelyTarget: bestNom, topScore: bestScore };
        });

        const tally = new Map<number, number>();
        for (const mv of memberVotes) {
            if (!mv.likelyTarget) continue;
            tally.set(mv.likelyTarget.id, (tally.get(mv.likelyTarget.id) || 0) + 1);
        }
        if (!tally.size) return;

        let targetId: number | null = null;
        let maxVotes = -1;
        tally.forEach((count, id) => {
            if (count > maxVotes) {
                maxVotes = count;
                targetId = id;
            }
        });

        const target = targetId != null ? hgMap.get(targetId) : undefined;
        if (!target) return;

        gameMemory.allianceTargets.push({ allianceId: al.id, targetId: target.id, strength: al.strength });

        const allCommitted = memberVotes.filter(mv => mv.likelyTarget?.id === target.id);
        const fence = voterMembers.length - allCommitted.length;
        if (allCommitted.length < 2) return;

        allCommitted.forEach(mv => committedElsewhere.add(mv.member.id));
        const campaigner = allCommitted.sort((a, b) => b.topScore - a.topScore)[0].member;
        const tN = target.preferredName(gameState);
        const cN = campaigner.preferredName(gameState);
        const alN = al.name;
        const nomineeInAllianceNote = hasNomineeInAlliance
            ? ` (${nominated.map(m => `<strong>${m.preferredName(gameState)}</strong>`).join(', ')} ${nominated.length === 1 ? 'is' : 'are'} nominated)`
            : '';

        let villaNarrative, eventDetail;
        if (fence === 0) {
            villaNarrative = hasNomineeInAlliance
                ? `${cN} rallies ${alN} around ${tN}, even with one of their own nominated.`
                : `${cN} brings up ${tN} and nobody pushes back. ${alN} doesn't need a second conversation.`;
            eventDetail = `Target: <strong>${tN}</strong>. <strong>${cN}</strong> campaigned and everyone is on board${nomineeInAllianceNote}.`;
        } else if (allCommitted.length > fence) {
            villaNarrative = hasNomineeInAlliance
                ? `${cN} is campaigning against ${tN} within ${alN}, but not everyone is there with an ally nominated.`
                : `${cN} is campaigning against ${tN} within ${alN}. Most are with them, a couple are still weighing it.`;
            eventDetail = `Target: <strong>${tN}</strong>. <strong>${cN}</strong> campaigned hard. ${allCommitted.length} of ${voterMembers.length} voters aligned${nomineeInAllianceNote}.`;
        } else {
            villaNarrative = hasNomineeInAlliance
                ? `${cN} wants ${tN} out but ${alN} is divided, partly because one of their own is also nominated.`
                : `${cN} wants ${tN} out and is making the case inside ${alN}. The alliance is not fully there yet.`;
            eventDetail = `Target: <strong>${tN}</strong>. <strong>${cN}</strong> campaigned but the alliance is split (${allCommitted.length}/${voterMembers.length})${nomineeInAllianceNote}.`;
        }

        const committed = allCommitted.map(mv => mv.member);
        if (idx === 0) {
            events.push({
                category: "strategy",
                portraits: [...voterMembers],
                locations: ["Bedroom"],
                text: `${villaNarrative}`,
            });
        }
        const fenced = voterMembers.filter(m => !committed.some(c => c.id === m.id));
        allianceEvents.push({ type: 'coord', alliance: al, target, campaigner, committed, fenced, nominated });
    });
    return events;
}

export function createAlliancePairEvent(
    gameState: GameState,
    houseguests: Houseguest[],
    nominees: Houseguest[],
    hohWinners: Houseguest[]
) {
    const gameMemory = gameState.memory;
    const pool: any[] = [];

    const hgMap = new Map(houseguests.map(hg => [hg.id, hg]));
    const hohIds = new Set((hohWinners || []).map(h => h.id));

    const eligibleAlliances: Houseguest[][] = [];
    for (const al of gameState.alliances) {
        if (!al.isActive) continue;
        const votersInAlliance = al.members
            .map(id => hgMap.get(id))
            .filter((hg): hg is Houseguest => isWellDefined(hg) && !hohIds.has(hg.id));

        if (votersInAlliance.length >= 2) eligibleAlliances.push(votersInAlliance);
    }

    if (eligibleAlliances.length > 0) {
        const chosenGroup = pickRandom(eligibleAlliances);
        const idxA = Math.floor(Math.random() * chosenGroup.length);
        let idxB = Math.floor(Math.random() * (chosenGroup.length - 1));
        if (idxB >= idxA) idxB++;

        const pa = chosenGroup[idxA];
        const pb = chosenGroup[idxB];

        const targetPool = nominees.filter(n => n.id !== pa.id && n.id !== pb.id);
        if (targetPool.length > 0) {
            const aN = pa.preferredName(gameState);
            const bN = pb.preferredName(gameState);
            const agreedTarget = randomPlayer(targetPool);
            const tN = agreedTarget.preferredName(gameState);

            pool.push(() => {
                gameMemory.alignmentChecks.push({ aId: pa.id, bId: pb.id, targetId: agreedTarget.id });
                if (!gameMemory.lobbyingLog[pa.id]) gameMemory.lobbyingLog[pa.id] = {};
                if (!gameMemory.lobbyingLog[pb.id]) gameMemory.lobbyingLog[pb.id] = {};
                gameMemory.lobbyingLog[pa.id][agreedTarget.id] = { direction: 'evict', persuaded: true };
                gameMemory.lobbyingLog[pb.id][agreedTarget.id] = { direction: 'evict', persuaded: true };

                const alignEvents = HOUSE_STRATEGY_EVENTS.align;
                applyRelationship(gameState, pa, pb, 10, 1);
                checkAllianceFormation(gameState, pa, pb);

                return {
                    category: 'bonding',
                    portraits: [pa, pb],
                    locations: ["Living Room", "Bedroom", "Kitchen", "Storage Room", "Backyard"],
                    text: `${pickRandom(alignEvents)(aN, bN, tN)} Neither is surprised.`,
                };
            });
        }
    }
    return pool;
}