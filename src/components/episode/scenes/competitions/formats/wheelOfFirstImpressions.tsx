import React from "react";
import { shuffle } from "lodash";
import { GameState, Houseguest } from "../../../../../model";
import { pickRandom } from "../../../../../utils";
import { pJurorVotesForHero } from "../../../../../utils/ai/aiApi";
import { Centered, CenteredBold } from "../../../../layout/centered";
import { Portraits } from "../../../../playerPortrait/portraits";
import { getSemanticTags } from "../../../utilities/confessionalEventFactory";
import { Competition } from "../../../utilities/competitions";
import { CompetitionSceneOptions } from "../../competitionScene";
import { OverlayBox } from "../../../../layout/box";
import { generateCompetitionOutcome } from "../competitionEventFactory";

export function wheelOfFirstImpressionsFormat(
    minigame: Competition,
    competitors: Houseguest[],
    gameState: GameState,
    options: CompetitionSceneOptions
): [JSX.Element[], Houseguest[]] {
    let active = [...competitors];
    const voters: Houseguest[] = [];
    const events: JSX.Element[] = [];

    for (let round = 1; active.length > 2; round++) {
        const shuffled = shuffle(active);
        const reader = shuffled[0];
        const others = shuffled.slice(1);

        const { isMastermind, isCharmerOrRomantic } = getSemanticTags(reader, reader.traits);
        const isPerceptive = reader.stats.mental >= 7 || isMastermind || isCharmerOrRomantic;
        const scored = others.map(c => ({
            hg: c,
            impression: isPerceptive
                ? (c.stats.physical * 0.6) + (Math.random() * 6)
                : Math.random() * 10
        }));
        scored.sort((a, b) => b.impression - a.impression);
        const [p1, p2] = [scored[0].hg, scored[1].hg];

        const isF3 = active.length === 3;
        const pool = isF3 ? [reader] : active.filter(h => h.id !== p1.id && h.id !== p2.id);
        const chosen = pickRandom(pool);

        const loser = Math.random() > pJurorVotesForHero(gameState, chosen, p1, p2) ? p1 : p2;
        voters.push(loser);
        active = active.filter(c => c.id !== loser.id);

        const name = (h: Houseguest) => h.preferredName(gameState);
        events.push(
            <div className="is-centered" key={round}>
                <CenteredBold style={{ fontSize: "24px" }}>Round {round}</CenteredBold>
                <OverlayBox className="column">
                    <Portraits centered houseguests={[reader]} />
                    <Centered>{name(reader)} is selected to pick two cards from the stack.</Centered>
                    <Portraits centered houseguests={[reader, p1, p2]} />
                    <Centered>After reading both of the cards' descriptions, {name(reader)} decides "{name(p1)} and {name(p2)}" are the best match.</Centered>
                    {!isF3 && <>
                        <Portraits centered houseguests={[reader]} />
                        <Centered>{name(reader)} spins the wheel. It lands on...</Centered>
                    </>}
                    <Portraits centered houseguests={[chosen, "➡️", p1, p2]} />
                    <Centered>{isF3 ? `With three left, ${name(chosen)}` : `${name(chosen)}, who`} must now choose to eliminate either {name(p1)} or {name(p2)}.</Centered>
                    <Centered>...</Centered>
                    <Portraits centered houseguests={[chosen]} />
                    <CenteredBold>I choose {name(loser)}.</CenteredBold>
                    <Portraits centered houseguests={[loser]} />
                    <CenteredBold>{name(loser)} has been eliminated from the challenge!</CenteredBold>
                </OverlayBox>
            </div>
        );
    }

    const [a, b] = active;
    const [sA, sB] = [generateCompetitionOutcome(a, minigame).score, generateCompetitionOutcome(b, minigame).score];
    const edgeA = sA / Math.max(1, sA + sB);
    const votesA = voters.filter(v => Math.random() < pJurorVotesForHero(gameState, v, a, b) * 0.7 + edgeA * 0.3).length;
    const votesB = voters.length - votesA;
    const winner = votesA === votesB ? (sA >= sB ? a : b) : (votesA > votesB ? a : b);

    events.push(
        <div className="is-centered" key="jury">
            <Portraits centered houseguests={voters} />
            <Centered>All eliminated houseguests will now decide who the new Head of Household should be.</Centered>
            <CenteredBold>By a vote of {Math.max(votesA, votesB)} to {Math.min(votesA, votesB)}, {winner.preferredName(gameState)} wins Head of Household!</CenteredBold>
        </div>
    );

    return [events, [winner]];
}