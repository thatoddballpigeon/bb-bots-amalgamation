import React from "react";
import { GameState, Houseguest, MutableGameState } from "../../model";
import { NextEpisodeButton } from "../nextEpisodeButton/nextEpisodeButton";
import { Episode, EpisodeType } from "./episodes";
import { Scene } from "./scenes/scene";
import { HasText } from "../layout/text";
import { listNames } from "../../utils/listStrings";
import { Portrait } from "../playerPortrait/portraits";
import { OverlayBox } from "../layout/box";

export const BigBrotherPremiere: EpisodeType = {
    canPlayWith: (n: number, finalists: number) => true,
    eliminates: 0,
    description: "",
    emoji: "",
    name: "Premiere",
    pseudo: true,
    advancesWeek: false,
    generate: generateBbPremiere,
};

export function generateBbPremiere(initialGamestate: GameState): Episode {
    let currentGameState = new MutableGameState(initialGamestate);
    const houseguests = currentGameState.houseguests.filter(hg => !hg.secretTwin.isTwin || hg.secretTwin.isPrimaryTwin);
    const title = "Premiere";
    const scenes: Scene[] = [];
    const content = (
        <HasText>
            <h2>Welcome to Big Brother!</h2>
            <p>
                I'm your host. Tonight, {houseguests.length} new houseguests will enter the
                Big Brother house to compete for the grand prize.
            </p>
            <p>
                Expect the unexpected - alliances will form, secrets will be kept, and
                the game begins right now.
            </p>
            <NextEpisodeButton />
        </HasText>
    );

    const groupSize = houseguests.length > 12 ? Math.ceil(houseguests.length / 3) : Math.ceil(houseguests.length / 2);
    const groups: Houseguest[][] = [];

    for (let i = 0; i < houseguests.length; i += groupSize) {
        groups.push(houseguests.slice(i, i + groupSize));
    }

    groups.forEach((group, index) => {
        scenes.push(
            new Scene({
                title: `Meet the Houseguests ${index + 1}`,
                content: generateIntroductionScreen(currentGameState, group, index),
                gameState: currentGameState,
            })
        );
    });
    return new Episode({ gameState: currentGameState, content, title, scenes, type: BigBrotherPremiere });
}

function getIntroQuote(hg: Houseguest): string {
    if (hg.quote?.trim()) return hg.quote.trim();
    return "I'm here to win this game, no matter what it takes.";
}

function generateIntroductionScreen(
    gameState: GameState,
    group: Houseguest[],
    index: number
): JSX.Element | undefined {
    if (!group || group.length === 0) return undefined;

    const names = group.map((hg) => hg.preferredName(gameState));

    const entranceLines = [
        `${listNames(names)} burst through the front doors, screaming over the decor and immediately claiming beds!`,
        `The doors swing wide open for ${listNames(names)}, who grab drinks in the kitchen while looking at the competition!`,
        `${listNames(names)} walk into the living room, trading nervous laughs as the cameras lock onto every move!`,
        `${listNames(names)} step inside and immediately spread far out across the house to hunt for hidden twists!`,
    ];
    const entranceText = entranceLines[index % entranceLines.length];

    return (
        <HasText>
            <h3>
                <span className="tag is-danger is-medium mr-2">WAVE {index + 1}</span>
            </h3>

            <div className="premiere-intro">
                {group.map((hg) => (
                    <OverlayBox
                        key={hg.id}
                        className="premiere-intro-card premiere-pop-in"
                    >
                        <Portrait centered houseguest={hg} />
                        <strong>{hg.preferredName(gameState)}</strong>
                        <br />
                        {(hg.archetype || hg.personality) && (
                            <div className="tags is-centered mt-2 mb-1">
                                <span className="tag is-info is-light">{hg.personality} {hg.archetype}</span>
                            </div>
                        )}
                        <span className="is-size-7">
                            {[
                                hg.age && `Age ${hg.age}`,
                                hg.occupation?.trim(),
                                hg.hometown?.trim(),
                            ]
                                .filter(Boolean)
                                .join(" • ")}
                        </span>
                        <p className="mt-2">
                            <em>"{getIntroQuote(hg)}"</em>
                        </p>
                    </OverlayBox>
                ))}
            </div>

            <h4 className="mt-5">Entering the House</h4>
            <p className="has-text-weight-semibold">{entranceText}</p>
            <NextEpisodeButton />
        </HasText>
    );
}


