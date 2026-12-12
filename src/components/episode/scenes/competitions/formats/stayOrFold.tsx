import React from "react";
import { shuffle } from "lodash";
import { GameState, getHouseguestById, Houseguest } from "../../../../../model";
import { HouseEventBox } from "../../../../layout/box";
import { Centered, CenteredBold } from "../../../../layout/centered";
import { randomInt } from "../../../../../utils";
import { getArchetypeClass } from "../../../../playerPortrait/archetypes";
import { Competition } from "../../../utilities/competitions";
import { listNames } from "../../../../../utils/listStrings";
import { CompetitionSceneOptions } from "../../competitionScene";
import { applyCompetitorBuffs } from "./shared";
import { generateCompetitionOutcome } from "../competitionEventFactory";

export function stayOrFoldFormat(
    minigame: Competition,
    competitors: Houseguest[],
    gameState: GameState,
    options: CompetitionSceneOptions
): [JSX.Element[], Houseguest[]] {
    const remainingAllowed = options.winnerAmount ?? 1;
    const condensedFormat = competitors.length > 15;
    const scores = Object.fromEntries(competitors.map(c => [c.id, 0]));
    const getHG = (id: number) => getHouseguestById(gameState, id);
    const formatNames = (hgs: Houseguest[]) => listNames(hgs.map(h => getHG(h.id).preferredName(gameState)));

    const pushWinBanner = (champList: Houseguest[], reason: string) => {
        const plural = champList.length > 1;
        gameplayEvents.push(
            <CenteredBold style={{ fontSize: "20px", color: "green" }}>
                {formatNames(champList)} {reason} and win{plural ? "" : "s"} the challenge!
            </CenteredBold>
        );
    };

    let activeCompetitors = [...competitors];
    const winners: Houseguest[] = [];
    let round = 1;

    const gameplayEvents: JSX.Element[] = [
        <Centered>The houseguests size up the competition and lock in their strategies. The first to reach 3 points, or the last one standing, wins. Let's begin!</Centered>
    ];

    while (activeCompetitors.length > remainingAllowed && winners.length < remainingAllowed) {
        gameplayEvents.push(
            <CenteredBold style={{ fontSize: "24px" }}>Round {round++}</CenteredBold>,
            <Centered>
                {condensedFormat
                    ? "The houseguests decide whether to STAY or FOLD."
                    : "Will the houseguests choose to STAY or FOLD as they write in their answers? Let's find out."}
            </Centered>
        );

        const chosenNumber = randomInt(50, 500);
        const results = shuffle(
            applyCompetitorBuffs(
                activeCompetitors.map(c => ({ competitor: c, outcome: generateCompetitionOutcome(c, minigame, { goal: chosenNumber }) })),
                minigame
            )
        );

        const folders = new Set<number>();
        for (const r of results) {
            const hg = getHG(r.competitor.id);
            const noise = Math.max(2, (11 - (hg.stats.mental ?? 5)) * 2.5);
            const perceivedError = Math.abs(chosenNumber - r.outcome.score) + randomInt(-noise, noise);
            const arch = getArchetypeClass(hg.archetype);

            let foldChance = Math.min(0.85, Math.max(0.05, perceivedError * 0.02));
            if (arch === "Comp Beasts") foldChance *= 0.65;
            if (arch === "Masterminds") foldChance *= 1.15;

            if (Math.random() < foldChance) folders.add(r.competitor.id);
        }

        if (folders.size === results.length && results.length > 0) {
            folders.delete(results[results.length - 1].competitor.id);
        }

        if (!condensedFormat) {
            for (const r of results) {
                const hg = getHG(r.competitor.id);
                const folded = folders.has(hg.id);
                gameplayEvents.push(
                    <HouseEventBox
                        houseguests={hg}
                        text={
                            folded
                                ? `${hg.preferredName(gameState)} plays it safe and decides to FOLD.`
                                : `${hg.preferredName(gameState)} risks it and chooses to STAY with ${r.outcome.score}!`
                        }
                    />
                );
            }
        }

        const stayers = results
            .filter(r => !folders.has(r.competitor.id))
            .sort((a, b) => Math.abs(a.outcome.score - chosenNumber) - Math.abs(b.outcome.score - chosenNumber));

        let finalText = "Everyone folded, so nobody scores a point.";
        const resultants: Houseguest[] = [];

        if (stayers.length > 0) {
            const dist = (r: typeof stayers[0]) => Math.abs(chosenNumber - r.outcome.score);
            const bestDist = dist(stayers[0]);
            const worstDist = dist(stayers[stayers.length - 1]);

            if (stayers.length > 1 && bestDist === worstDist) {
                finalText = "It's a complete tie! No points are given and nobody is eliminated.";
            } else {
                const roundWinners = stayers.filter(r => dist(r) === bestDist).map(r => getHG(r.competitor.id));
                const rawLosers = stayers.length > 1 ? stayers.filter(r => dist(r) === worstDist).map(r => getHG(r.competitor.id)) : [];
                const roundLosers = activeCompetitors.length - rawLosers.length >= remainingAllowed ? rawLosers : [];

                resultants.push(...roundWinners, ...roundLosers);

                for (const w of roundWinners) {
                    if (++scores[w.id] >= 3 && !winners.some(win => win.id === w.id)) winners.push(w);
                }

                const winSummary = roundWinners
                    .map(w => `${getHG(w.id).preferredName(gameState)} (${scores[w.id]}/3)`)
                    .join(", ");
                const exactHit = bestDist === 0 ? " with an exact guess" : "";
                const winText = `${winSummary} ${roundWinners.length > 1 ? "each score a point" : "scores a point"}${exactHit}`;

                if (roundLosers.length > 0) {
                    const loserIds = new Set(roundLosers.map(l => l.id));
                    activeCompetitors = activeCompetitors.filter(c => !loserIds.has(c.id));
                    finalText = `${winText}, while ${formatNames(roundLosers)} ${roundLosers.length > 1 ? "were the farthest off and are" : "was the farthest off and is"} eliminated!`;
                } else {
                    finalText = `${winText}!`;
                }
            }
        }

        gameplayEvents.push(
            <Centered>The correct answer was {chosenNumber}!</Centered>,
            <HouseEventBox houseguests={resultants} text={finalText} />
        );

        if (winners.length >= remainingAllowed) {
            const finalWinners = winners.slice(0, remainingAllowed);
            pushWinBanner(finalWinners, `${finalWinners.length > 1 ? "have" : "has"} reached 3 points`);
            return [gameplayEvents, finalWinners];
        }
    }

    if (winners.length < remainingAllowed && activeCompetitors.length > 0) {
        const survivors = activeCompetitors.filter(c => !winners.some(w => w.id === c.id));
        const lastStanding = survivors.slice(0, remainingAllowed - winners.length);
        winners.push(...lastStanding);
        pushWinBanner(lastStanding, `${lastStanding.length > 1 ? "are" : "is"} the last remaining`);
    }

    return [gameplayEvents, winners.slice(0, remainingAllowed)];
}