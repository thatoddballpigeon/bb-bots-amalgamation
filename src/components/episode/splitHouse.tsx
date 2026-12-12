import { GameState, MutableGameState } from "../../model";
import { defaultContent, generateBBVanillaScenes } from "./bigBrotherEpisode";
import { Episode, EpisodeType, nonEvictedHouseguestsSplit, Split } from "./episodes";
import { Scene } from "./scenes/scene";
import { GoldenVeto } from "./veto/veto";
import { shuffle } from "lodash";
import _ from "lodash";
import { BlankVote } from "../../model/logging/voteType";

export const SplitHouse: EpisodeType = {
    canPlayWith: (n: number, finalists: number) => n >= finalists + 3,
    eliminates: 2,
    emoji: "↔️",
    name: "Split House",
    description:
        "Houseguests are divided into two groups, and each group plays a round of Big Brother, isolated from the others.",
    splitFunction: splitHouseRandomly(["Indoors", "Outdoors"]),
    generate,
};

export const PersistentSplitHouse: EpisodeType = {
    canPlayWith: (n: number, finalists: number) => n >= finalists + 3,
    eliminates: 2,
    emoji: "↔️*",
    name: "Persistent Split House",
    description: "A split house that uses the same split as the last week.",
    splitFunction: useLastSplit,
    generate,
};

function generate(initialGamestate: GameState): Episode {
    let currentGameState: GameState = initialGamestate;
    const scenes: Scene[] = [];
    const split0 = generateBBVanillaScenes(currentGameState, {
        veto: GoldenVeto,
        splitIndex: 0,
    });

    const split0prevHoH = split0.gameState.previousHOH.map(h => h);

    const midState = new MutableGameState(split0.gameState);
    midState.previousHOH = (initialGamestate.previousHOH || []).map(
        h => midState.houseguestCache[h.id] ?? h
    );
    split0.scenes.forEach((scene) => scenes.push(scene));

    nonEvictedHouseguestsSplit(1, midState).forEach((hg) => {
        midState.currentLog.votes[hg.id] = new BlankVote();
    });
    midState.incrementLogIndex();
    nonEvictedHouseguestsSplit(0, midState).forEach((hg) => {
        midState.currentLog.votes[hg.id] = new BlankVote();
    });

    currentGameState = new GameState(midState);

    const intermissionScene = new Scene({
        title: "[Outdoors]",
        content: defaultContent(currentGameState),
        gameState: currentGameState,
    });
    scenes.push(intermissionScene);

    const split1 = generateBBVanillaScenes(currentGameState, {
        veto: GoldenVeto,
        splitIndex: 1,
    });

    const finalState = new MutableGameState(split1.gameState);
    split1.scenes.forEach((scene) => scenes.push(scene));
    if (split0prevHoH.length > 0) {
        finalState.previousHOH.push(
            ...split0prevHoH.map(h => finalState.houseguestCache[h.id] ?? h)
        );
    }

    return new Episode({
        gameState: new GameState(currentGameState),
        initialGamestate,
        scenes,
        type: SplitHouse,
    });
}

function useLastSplit(gameState: GameState): Split[] {
    return gameState.split.length > 0
        ? gameState.split
        : splitHouseRandomly(["Indoors", "Outdoors"])(gameState);
}

function splitHouseRandomly(names: string[]): (gameState: GameState) => Split[] {
    return (currentGameState: GameState) => {
        const nonEvictedHouseguests: number[] = shuffle(Array.from(currentGameState.nonEvictedHouseguests));
        const members: Set<number>[] = [];
        for (let i = 0; i < names.length; i++) {
            members.push(new Set<number>());
        }
        nonEvictedHouseguests.forEach((hgid, i) => {
            members[i % names.length].add(hgid);
        });
        const result: Split[] = members.map((members, i) => ({
            name: names[i],
            members,
        }));
        return result;
    };
}
