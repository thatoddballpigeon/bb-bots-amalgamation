import React from "react";
import { GameState, getHouseguestById, Houseguest } from "../../../../../model";
import { Competition } from "../../../utilities/competitions";
import { CompetitionSceneOptions } from "../../competitionScene";
import { getOrdinalSuffix, pickRandom } from "../../../../../utils";
import { Centered, CenteredBold } from "../../../../layout/centered";
import { Portraits } from "../../../../playerPortrait/portraits";
import { applyCompetitorBuffs, formatResult } from "./shared";
import { generateCompetitionOutcome } from "../competitionEventFactory";
import { HouseEventBox } from "../../../../layout/box";

export function otevFormat(
    minigame: Competition,
    competitors: Houseguest[],
    gameState: GameState,
    options: CompetitionSceneOptions
): [JSX.Element[], Houseguest[]] {
    let active = [...competitors];
    const targetRemaining = Math.min(options.doubleVeto ? 2 : 1, Math.max(1, active.length - 1));
    const events: JSX.Element[] = [];

    const prompts = [
        "a previously evicted houseguest",
        "two evicted houseguests from earlier this season",
        "a past Head of Household competition",
        "the exact day a major twist hit the house",
        "a specific memory from an earlier week"
    ];

    for (let round = 1; active.length > targetRemaining; round++) {
        const prompt = pickRandom(prompts);
        const delivery = Math.random() < 0.5 ? "reciting a rhyme" : "singing a song";

        events.push(
            <CenteredBold style={{ fontSize: "24px" }} key={`r-${round}`}>Round {round}</CenteredBold>,
            <Portraits centered houseguests={active} key={`p-${round}`} />,
            <Centered key={`t1-${round}`}>
                The {active.length} remaining houseguests kneel before OTEV, who is {delivery} about {prompt}.
            </Centered>,
            <Centered key={`t2-${round}`}>
                OTEV shouts, "Go!"—and the houseguests scramble into the pit!
            </Centered>
        );

        const isLowerBetter = minigame.scoreType === 'speed';
        const results = applyCompetitorBuffs(
            active.map(competitor => ({ competitor, outcome: generateCompetitionOutcome(competitor, minigame) })),
            minigame
        ).sort((a, b) => isLowerBetter ? a.outcome.score - b.outcome.score : b.outcome.score - a.outcome.score);

        const lastPlace = getHouseguestById(gameState, results[results.length - 1].competitor.id);
        const margin = Math.abs(results[results.length - 1].outcome.score - results[results.length - 2].outcome.score);

        results.forEach(({ competitor, outcome }, i) => {
            const hg = getHouseguestById(gameState, competitor.id);
            const name = hg.preferredName(gameState);
            const ord = getOrdinalSuffix(i + 1);

            let text = `${name} locks in ${ord} place with the right answer.`;
            if (i === 0) {
                text = `${name} sprints back first and slams down the correct item!`;
            } else if (i === results.length - 1) {
                text = margin <= 3
                    ? `${name} slides up just seconds too late—${hg.pronoun("they")} is eliminated!`
                    : `${name} is the last to return empty-handed and is eliminated from the challenge.`;
            } else if (i === results.length - 2 && margin <= 3) {
                text = `${name} barely edges out ${lastPlace.preferredName(gameState)} for the final safe spot (${ord})!`;
            }

            events.push(
                <HouseEventBox
                    key={`${round}-${hg.id}`}
                    houseguests={[hg]}
                    category={ord}
                    location={formatResult(outcome.score, minigame)}
                    text={text}
                />
            );
        });

        active = active.filter(c => c.id !== lastPlace.id);
    }

    return [events, active];
}