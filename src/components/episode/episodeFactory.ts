import { GameState, MutableGameState, nonEvictedHouseguests } from "../../model/gameState";
import { Episode } from "../../model";
import { EpisodeType, Split } from "./episodes";
import { decayAllRelationships, swapSecretTwins } from "../../utils";
import { refreshHgStats } from "./utilities/evictHouseguest";
import { cast$ } from "../../subjects/subjects";
import { applyPopularityDecay } from "../../utils/popularity";

export function nextEpisode(oldState: GameState, episodeType: EpisodeType): Episode {
    console.time("⏱️totalNextEpisode");
    let newState = new MutableGameState(oldState);

    if (oldState.episode === 0) {
        if (cast$.value.options?.currentTribes) {
            const tribes = cast$.value.options.currentTribes;
            newState.houseguests.forEach((hg) => {
                hg.tribe = tribes[hg.id];
            });
        }
    } else {
        newState.relationships = decayAllRelationships(newState.relationships, newState.houseguests.length);
        if (episodeType.advancesWeek) newState.week++;
        if (newState.week % 2 === 0) swapSecretTwins(newState);
    }
    if (!episodeType.pseudo) {
        newState.episode++;
        newState.resetLogIndex();
        if (episodeType.name !== "Game Over") newState.currentLog.weekEmoji = episodeType.emoji || "";
        newState.currentInfo.episodeTypes.push(episodeType);
        const activeHouseguests = nonEvictedHouseguests(newState);
        for (let i = 0; i < activeHouseguests.length; i++) {
            const hg = activeHouseguests[i];
            hg.previousPopularity = hg.housePopularity;
            applyPopularityDecay(hg);
        }
    }

    const split: Split[] = episodeType.splitFunction ? episodeType.splitFunction(newState) : [];
    newState.split = split;

    refreshHgStats(newState, split, true);

    const finalState = new GameState(newState);

    if (!episodeType.canPlayWith(finalState.remainingPlayers, finalState.finalFinalistsSize()))
        throw new Error(
            `Episode type ${episodeType.name} not playable with ${finalState.remainingPlayers} players`
        );

    const result: Episode = episodeType.generate(finalState);

    console.timeEnd("⏱️totalNextEpisode");
    return result;
}

