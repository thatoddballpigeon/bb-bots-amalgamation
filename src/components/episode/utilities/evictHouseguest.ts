import _ from "lodash";
import {
    Houseguest,
    GameState,
    nonEvictedHouseguests,
    calculatePopularity,
    getHouseguestById,
    inJury,
    MutableGameState,
    getNonEvictedSplitMembers,
} from "../../../model";
import { pHeroWinsTheFinale } from "../../../utils/ai/aiUtils";
import { classifyRelationship, RelationshipType } from "../../../utils/ai/classifyRelationship";

export function evictHouseguest(
    gameState: MutableGameState,
    id: number
) {
    const evictee = getHouseguestById(gameState, id);
    const wasHidden = evictee.isHidden;
    evictee.isEvicted = true;
    evictee.isHidden = false;
    evictee.nominee.isNominated = false;

    if (gameState.currentLog) gameState.currentLog.evicted.push(evictee.id);
    gameState.remainingPlayers--;
    if (!wasHidden && gameState.remainingPlayers - gameState.finalFinalistsSize() <= gameState.finalJurySize()) evictee.isJury = true;
    gameState.nonEvictedHouseguests.delete(evictee.id);

    const partner = gameState.houseguests
        .filter((hg) => hg.id !== evictee.id)
        .find(
            (hg) =>
                (hg.secretTwin.isTwin && hg.secretTwin.twinPartner === evictee.id) ||
                (evictee.secretTwin.isTwin && evictee.secretTwin.twinPartner === hg.id)
        );
    if (partner && !partner.isEvicted) {
        const holder = evictee.secretTwin.isTwin ? evictee : partner;
        if (!holder.secretTwin.twinEntryCancelled && partner.isHidden) {
            holder.secretTwin.twinEntryCancelled = true;
            gameState = evictHouseguest(gameState, partner.id);
        }
    }
    refreshHgStats(gameState, gameState.split);
    return gameState;
}

export function refreshHgStats(
    gameState: MutableGameState,
    split: { members: Set<number> }[],
    updateDelta: boolean = false
) {
    if (inJury(gameState)) {
        populateSuperiors(gameState);
        updatePowerRankings(nonEvictedHouseguests(gameState));
    }

    const splits =
        split.length > 0
            ? split
            : [{ members: new Set<number>(nonEvictedHouseguests(gameState).map((hg) => hg.id)) }];
    splits.forEach((split) => {
        const hgs = getNonEvictedSplitMembers(split, gameState);
        updatePopularity(gameState, hgs, updateDelta);
        updateFriendCounts(hgs, gameState);
    });
}

function populateSuperiors(gameState: GameState) {
    const houseguests = nonEvictedHouseguests(gameState);
    for (let i = 0; i < houseguests.length; i++) {
        const hero = houseguests[i];
        for (let j = i + 1; j < houseguests.length; j++) {
            const villain = houseguests[j];
            const pHeroWins = pHeroWinsTheFinale(gameState, { hero, villain }, houseguests);
            hero.superiors[villain.id] = pHeroWins;
            villain.superiors[hero.id] = 1 - pHeroWins;
        }
    }
}

function updatePowerRankings(houseguests: Houseguest[]) {
    const activeIds = new Set<number>();
    for (const h of houseguests) activeIds.add(h.id);
    for (const hg of houseguests) {
        let sum = 0;
        let count = 0;
        for (const idStr in hg.superiors) {
            if (activeIds.has(Number(idStr))) {
                sum += hg.superiors[idStr];
                count++;
            }
        }
        hg.powerRanking =
            houseguests.length <= 1
                ? 1
                : count > 0
                    ? sum / count
                    : 0.5;
    }
}

function updatePopularity(gameState: GameState, houseguests: Houseguest[], updateDelta: boolean = false) {
    houseguests.forEach((hg) => {
        hg.targetingMe = 0;
        const result = calculatePopularity(gameState, hg, houseguests);
        if (updateDelta)
            hg.deltaPopularity = result - hg.previousPopularity;
        hg.housePopularity = result;
    });
}

function updateFriendCounts(houseguests: Houseguest[], gameState: GameState) {
    const allRelationships = gameState.relationships;

    for (let i = 0; i < houseguests.length; i++) {
        houseguests[i].targetingMe = 0;
    }

    for (let i = 0; i < houseguests.length; i++) {
        const hero = houseguests[i];
        const heroRels = allRelationships[hero.id];
        let friends = 0;
        let enemies = 0;

        let firstTarget: Houseguest | null = null;
        let secondTarget: Houseguest | null = null;
        let firstScore = Infinity;
        let secondScore = Infinity;

        for (let j = 0; j < houseguests.length; j++) {
            if (i === j) continue;

            const other = houseguests[j];
            const relationship = heroRels[other.id];
            const strength = relationship?.strength ?? 0;

            const type = classifyRelationship(relationship);
            if (type === RelationshipType.Friend) {
                friends++;
            } else if (type === RelationshipType.Enemy) {
                enemies++;
            }

            if (strength < firstScore) {
                secondScore = firstScore;
                secondTarget = firstTarget;
                firstScore = strength;
                firstTarget = other;
            } else if (strength < secondScore) {
                secondScore = strength;
                secondTarget = other;
            }
        }

        hero.friends = friends;
        hero.enemies = enemies;
        if (firstTarget) firstTarget.targetingMe++;
        if (secondTarget) secondTarget.targetingMe++;
    }
}