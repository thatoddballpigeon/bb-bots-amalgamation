import React from "react";
import { shuffle } from "lodash";
import { GameState, getHouseguestById, Houseguest, nonEvictedHouseguestsSplit } from "../../model";

export type QueenStyle = "cutthroat" | "charm";

function isQueenOf(gameState: GameState, potentialQueenId: number, pawnId: number): boolean {
    const visited = new Set<number>();
    let currentId: number | undefined = pawnId;

    while (currentId !== undefined && !visited.has(currentId)) {
        visited.add(currentId);
        const queenEntry = Object.entries(gameState.relationships[currentId] ?? {})
            .find(([, rel]) => rel.role === "queen");
        if (!queenEntry) return false;

        const nextQueenId: number = Number(queenEntry[0]);
        if (nextQueenId === potentialQueenId) return true;
        currentId = nextQueenId;
    }
    return false;
}

function getQueenStyle(queen: Houseguest, relationshipStrength = 50): QueenStyle {
    const [qWarmth, qLoyalty, qAuthenticity, , qComposure, qEgo, , qIntensity] = queen.traits;

    const cutthroatEdge =
        -qAuthenticity * 0.14 +
        -qLoyalty * 0.08 +
        qEgo * 0.14 +
        qIntensity * 0.1 +
        (queen.stats.mental - 5) * 0.025;

    const socialCharmEdge =
        qWarmth * 0.14 +
        qComposure * 0.08 +
        (queen.stats.charisma - 5) * 0.03 +
        (relationshipStrength >= 55 ? 0.06 : 0);

    return socialCharmEdge > cutthroatEdge ? "charm" : "cutthroat";
}

export function tryInitiatePawnQueen(
    gameState: GameState,
    queen: Houseguest,
    pawn: Houseguest
): QueenStyle | null {
    if (queen.id === pawn.id) return null;

    const pawnRelationships = gameState.relationships[pawn.id] ?? {};
    const queenRelationships = gameState.relationships[queen.id] ?? {};

    const pawnAlreadyHasQueen = Object.values(pawnRelationships).some((r) => r.role === "queen");
    if (pawnAlreadyHasQueen || isQueenOf(gameState, pawn.id, queen.id)) return null;

    const pawnToQueen = pawnRelationships[queen.id];
    const queenToPawn = queenRelationships[pawn.id];
    if (!pawnToQueen || !queenToPawn) return null;

    if (pawnToQueen.role === "queen" || queenToPawn.role === "queen") return null;

    const areSecretTwins =
        (queen.secretTwin.isTwin && queen.secretTwin.twinPartner === pawn.id) ||
        (pawn.secretTwin.isTwin && pawn.secretTwin.twinPartner === queen.id);

    if (areSecretTwins) return null;

    const [qWarmth, qLoyalty, qAuthenticity, , qComposure, qEgo, , qIntensity] = queen.traits;
    const [, pLoyalty, , pCooperation, , pEgo, pTrust] = pawn.traits;

    const pTQ = pawnToQueen.strength ?? 0;
    const qTP = queenToPawn.strength ?? 0;
    if (pTQ < 20 || qTP < 5) return null;

    const cutthroatEdge =
        -qAuthenticity * 0.14 +
        -qLoyalty * 0.08 +
        qEgo * 0.14 +
        qIntensity * 0.1 +
        (queen.stats.mental - 5) * 0.025;

    const socialCharmEdge =
        qWarmth * 0.14 +
        qComposure * 0.08 +
        (queen.stats.charisma - 5) * 0.03 +
        (pTQ >= 55 ? 0.06 : 0);

    const style: QueenStyle = socialCharmEdge > cutthroatEdge ? "charm" : "cutthroat";
    const queenNudge = Math.max(cutthroatEdge, socialCharmEdge);

    const pawnNudge =
        pTrust * 0.14 +
        pLoyalty * 0.14 +
        pCooperation * 0.1 +
        -pEgo * 0.1 +
        (5 - pawn.stats.mental) * 0.02;

    const randomSwing = Math.random() * 0.42 - 0.18;
    const rawChance = 0.13 + queenNudge + pawnNudge + randomSwing;
    const chance = Math.max(0.03, Math.min(0.45, rawChance));

    if (Math.random() < chance) {
        pawnToQueen.role = "queen";
        queenToPawn.role = "pawn";
        return style;
    }

    return null;
}

export function generatePawnQueenEvents(
    splitIndex: number | null | undefined,
    gameState: GameState
): JSX.Element {
    const events: JSX.Element[] = [];
    const house = nonEvictedHouseguestsSplit(splitIndex, gameState).filter((hg) => !hg.isHidden);

    if (house.length > 3) {
        const activePawnCounts = new Map<number, number>();
        for (const hg of house) {
            const count = Object.values(gameState.relationships[hg.id] ?? {}).filter(
                (rel) => rel.role === "pawn"
            ).length;
            if (count > 0) activePawnCounts.set(hg.id, count);
        }

        for (const pawn of house) {
            const queenEntry = Object.entries(gameState.relationships[pawn.id] ?? {})
                .find(([, rel]) => rel.role === "queen");

            if (!queenEntry) continue;

            const queenId = Number(queenEntry[0]);
            const queen = getHouseguestById(gameState, queenId);
            const pawnToQueen = gameState.relationships[pawn.id]?.[queenId];
            const queenToPawn = gameState.relationships[queenId]?.[pawn.id];

            if (!queen || queen.isEvicted || !pawnToQueen || !queenToPawn) {
                if (pawnToQueen) pawnToQueen.role = "none";
                if (queenToPawn) queenToPawn.role = "none";
                continue;
            }

            const nominatedByQueen = pawn.nominee.nominatedBy.some((n) => n?.nominatorId === queen.id);
            const pTrust = pawn.traits[6];

            const queensTotalPawns = activePawnCounts.get(queen.id) ?? 1;
            const overextensionRisk = Math.max(0, queensTotalPawns - 2) * 0.12;

            const wakeChance =
                (nominatedByQueen ? 0.45 : 0) +
                overextensionRisk +
                pawn.stats.mental * 0.02 -
                pTrust * 0.15;

            if (
                (pawnToQueen.strength ?? 0) < 20 ||
                ((nominatedByQueen || overextensionRisk > 0) && Math.random() < wakeChance)
            ) {
                const priorStrength = pawnToQueen.strength ?? 0;
                pawnToQueen.role = "none";
                queenToPawn.role = "none";
                pawnToQueen.strength = Math.max(-100, priorStrength - 45);
                activePawnCounts.set(queen.id, Math.max(0, queensTotalPawns - 1));
            }
        }

        const houseSize = house.length;

        const MAX_ACTIVE_QUEENS = Math.max(2, Math.floor(houseSize / 5.5));
        const MAX_TOTAL_PAWNS_PER_QUEEN = houseSize >= 30 ? 3 : 2;
        const MAX_NEW_PAWNS_PER_TURN = 2;

        const queenCandidates = shuffle([...house]);
        const pawnCandidates = shuffle([...house]);
        const newRecruitsByQueen = new Map<Houseguest, { style: QueenStyle; pawns: Houseguest[] }>();

        for (const queen of queenCandidates) {
            if (activePawnCounts.size >= MAX_ACTIVE_QUEENS && !activePawnCounts.has(queen.id)) {
                continue;
            }

            let currentPawnCount = activePawnCounts.get(queen.id) ?? 0;
            if (currentPawnCount >= MAX_TOTAL_PAWNS_PER_QUEEN) continue;
            if (currentPawnCount > 0 && Math.random() < 0.65) continue;

            for (const pawn of pawnCandidates) {
                if (queen.id === pawn.id) continue;
                if (currentPawnCount >= MAX_TOTAL_PAWNS_PER_QUEEN) break;
                if ((newRecruitsByQueen.get(queen)?.pawns.length ?? 0) >= MAX_NEW_PAWNS_PER_TURN) break;

                const style = tryInitiatePawnQueen(gameState, queen, pawn);
                if (style) {
                    const entry = newRecruitsByQueen.get(queen) ?? { style, pawns: [] };
                    entry.pawns.push(pawn);
                    newRecruitsByQueen.set(queen, entry);

                    currentPawnCount++;
                    activePawnCounts.set(queen.id, currentPawnCount);
                }
            }
        }
    }

    return <></>;
}
