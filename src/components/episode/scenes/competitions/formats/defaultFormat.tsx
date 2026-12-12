import React from "react";
import { shuffle } from "lodash";
import { listNames } from "../../../../../utils/listStrings";
import { GameState, getHouseguestById, Houseguest } from "../../../../../model";
import { Competition } from "../../../utilities/competitions";
import { CompetitionSceneOptions } from "../../competitionScene";
import { applyCompetitorBuffs, formatResult, generateCompetitionOutcomes, getLuckCallout } from "./shared";
import { getOrdinalSuffix } from "../../../../../utils";
import { HouseEventBox } from "../../../../layout/box";
import { CompetitionResult } from "../competitionEventFactory";

export function defaultFormat(
    minigame: Competition,
    competitors: Houseguest[],
    gameState: GameState,
    options: CompetitionSceneOptions
): [JSX.Element[], Houseguest[]] {
    const { coHoH = false, compType, winnerAmount } = options;
    const isSpeed = minigame.scoreType === "speed";
    const remainingAllowed = winnerAmount ?? (coHoH ? 2 : 1);
    const size = minigame.groupSize ?? 1;

    const pool = size > 1 && compType !== "BotB" ? shuffle(competitors) : competitors;
    const teams: Houseguest[][] = [];
    for (let i = 0; i < pool.length; i += size) {
        teams.push(pool.slice(i, i + size));
    }

    const scoredTeams = teams
        .map(team => {
            const rawResults = generateCompetitionOutcomes(team, minigame);
            const results = applyCompetitorBuffs(rawResults, minigame);
            const avgScore = results.reduce((sum, r) => sum + r.outcome.score, 0) / results.length;
            return { results, avgScore };
        })
        .sort((a, b) => (isSpeed ? b.avgScore - a.avgScore : a.avgScore - b.avgScore));

    const cutoff = Math.max(0, scoredTeams.length - remainingAllowed);
    const gameplayEvents: JSX.Element[] = scoredTeams.slice(0, cutoff).map(({ results, avgScore }, i) => {
        const ordinal = getOrdinalSuffix(scoredTeams.length - i);
        const hgs = results.map(r => getHouseguestById(gameState, r.competitor.id));
        const names = listNames(hgs.map(hg => hg.preferredName(gameState)));
        const luckNote = getLuckCallout(results, gameState, false);

        return (
            <HouseEventBox
                key={`comp-loser-${i}`}
                houseguests={hgs}
                category={ordinal}
                location={formatResult(avgScore, minigame)}
                text={`${names} ${hgs.length > 1 ? "finish" : "finishes"} in ${ordinal}.${luckNote}`}
            />
        );
    });

    const winners: Houseguest[] = [];
    const visualWinners: Houseguest[] = [];
    const winningResults: CompetitionResult[] = [];

    for (let i = scoredTeams.length - 1; i >= 0 && winners.length < remainingAllowed; i--) {
        const teamResults = scoredTeams[i].results;
        const team = teamResults.map(r => getHouseguestById(gameState, r.competitor.id));
        const spotsLeft = remainingAllowed - winners.length;

        if (team.length <= spotsLeft || compType === "BotB") {
            winners.push(...team);
        } else {
            const picked = shuffle(team).slice(0, spotsLeft);
            winners.push(...picked);
        }

        visualWinners.push(...team);
        winningResults.push(...teamResults);
    }

    const plural = visualWinners.length > 1;
    const names = listNames(visualWinners.map(w => getHouseguestById(gameState, w.id).preferredName(gameState)));
    const topScore = scoredTeams[scoredTeams.length - 1]?.avgScore ?? 0;
    const winLuckNote = getLuckCallout(winningResults, gameState, true);

    const winTextByType: Record<string, string> = {
        speed: `${names} ${plural ? "have" : "has"} the fastest time!`,
        duration: `${names} ${plural ? "are" : "is"} the last one${plural ? "s" : ""} standing!`,
        score: `${names} ${plural ? "score" : "scores"} the highest!`,
    };

    const baseWinText = winTextByType[minigame.scoreType] ?? `${names} win${plural ? "" : "s"} the competition!`;

    gameplayEvents.push(
        <HouseEventBox
            key="competition-winners"
            houseguests={visualWinners}
            category="1st"
            location={formatResult(topScore, minigame)}
            text={`${baseWinText}${winLuckNote}`}
        />
    );


    return [gameplayEvents, winners];
}