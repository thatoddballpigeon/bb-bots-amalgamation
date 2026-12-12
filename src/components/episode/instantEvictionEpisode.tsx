import { GameState } from "../../model";
import { generateBBVanillaScenes } from "./bigBrotherEpisode";
import { EpisodeType, Episode } from "./episodes";

export const InstantEviction: EpisodeType = {
    canPlayWith: (n: number, finalists: number) => n >= finalists + 1,
    eliminates: 1,
    emoji: "⚡",
    advancesWeek: true,
    chainable: true,
    name: "Instant Eviction",
    description: "A double eviction without a veto.",
    generate: generateInstantEviction,
};

function generateInstantEviction(initialGamestate: GameState): Episode {
    let currentGameState: GameState = initialGamestate;

    currentGameState.incrementLogIndex();
    const instantEviction = generateBBVanillaScenes(currentGameState, {
        veto: null,
        doubleEviction: true
    });
    currentGameState = instantEviction.gameState;

    return new Episode({
        gameState: new GameState(currentGameState),
        initialGamestate,
        scenes: instantEviction.scenes,
        type: InstantEviction,
    });
}
