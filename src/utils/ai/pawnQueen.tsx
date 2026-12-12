import React from "react";
import { shuffle } from "lodash";
import { compactPawnEvent } from "../../components/episode/scenes/scene";
import { GameState, getHouseguestById, Houseguest, nonEvictedHouseguestsSplit } from "../../model";
import { pickRandom } from "../utilities";
import { listNames } from "../listStrings";
import { HorizontalLine } from "../../components/layout/line";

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

                const qName = queen.preferredName(gameState);
                const pName = pawn.preferredName(gameState);
                const pObj = pawn.pronoun("them");
                const pSubj = pawn.pronoun("they");
                const style = getQueenStyle(queen, priorStrength);

                const betrayalText =
                    style === "charm"
                        ? pickRandom([
                            `${pName} realized ${qName}'s warmth was all an act and walked away!`,
                            `The spell broke—${pName} realized ${qName} was only stringing ${pObj} along for a vote!`,
                            `${pName} saw past ${qName}'s charm and refused to be a blind follower anymore!`,
                        ])
                        : pickRandom([
                            `${pName} realized ${qName} was only using ${pObj} as a pawn and cut ties!`,
                            `${pName} finally woke up to ${qName}'s manipulation and broke free!`,
                            `${pName} realized ${pSubj} was just a disposable shield for ${qName} and cut ${qName} off!`,
                        ]);

                events.push(
                    compactPawnEvent({
                        gameState,
                        key: `cut-${pawn.id}-${queen.id}`,
                        type: "sabotage",
                        queen,
                        pawns: [pawn],
                        text: betrayalText,
                    })
                );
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

        // 3. Generate a single compact row per Queen with randomized style-matched text
        for (const [queen, { style, pawns }] of newRecruitsByQueen.entries()) {
            const qName = queen.preferredName(gameState);
            const qPoss = queen.pronoun("their");
            const pawnNames = listNames(pawns.map((p) => p.preferredName(gameState)));
            const isSingle = pawns.length === 1;

            const recruitText =
                style === "charm"
                    ? pickRandom([
                        `${qName} charmed ${pawnNames} into becoming ${isSingle ? "a devoted follower" : "devoted followers"}.`,
                        `${pawnNames} ${isSingle ? "is" : "are"} completely captivated by ${qName} and hanging on ${qPoss} every word.`,
                        `${qName} won over ${pawnNames}, turning ${pawnNames} into ${isSingle ? "a fiercely loyal ally" : "fiercely loyal allies"}.`,
                    ])
                    : pickRandom([
                        `${qName} has ${pawnNames} wrapped around ${qPoss} finger as ${isSingle ? "a loyal pawn" : "loyal pawns"}.`,
                        `${qName} subtly pulled ${pawnNames} onto ${qPoss} chessboard as ${isSingle ? "an unwitting pawn" : "unwitting pawns"}.`,
                        `${qName} is quietly pulling the strings behind ${pawnNames}'s game.`,
                    ]);

            events.push(
                compactPawnEvent({
                    gameState,
                    key: `recruit-${queen.id}`,
                    type: "strategy",
                    queen,
                    pawns,
                    text: recruitText,
                })
            );
        }
    }

    if (events.length === 0) return <></>;
    return (
        <div>
            <HorizontalLine />
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", margin: "8px 0" }}>
                {events}
            </div>
        </div>
    );
}
