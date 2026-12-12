import { BigBrotherVanilla } from "../components/episode/bigBrotherEpisode";
import { GameState } from "./gameState";
import { Episode, EpisodeType, nextEpisode } from ".";
import { BigBrotherFinale } from "../components/episode/bigBrotherFinale";
import { GameOver } from "../components/episode/gameOver";
import { BigBrotherPremiere } from "../components/episode/bigBrotherPremiere";

export interface EpisodeLibrary {
    [id: number]: EpisodeType[];
}

export class Season {
    private hasPremiered: boolean = false;
    private episodeLibrary: EpisodeLibrary = {};

    public constructor(episodeLibrary?: EpisodeLibrary) {
        this.hasPremiered = false;
        if (episodeLibrary) {
            this.episodeLibrary = episodeLibrary;
        }
    }

    public renderEpisode(gameState: GameState): Episode {
        return nextEpisode(gameState, this.whichEpisodeType(gameState));
    }

    public whichEpisodeType(gameState: GameState) {
        const players = gameState.remainingPlayers;
        if (!this.hasPremiered) {
            this.hasPremiered = true;
            return BigBrotherPremiere;
        }
        if (players === gameState.finalFinalistsSize()) {
            return BigBrotherFinale;
        }
        if (players === gameState.finalFinalistsSize() - 1) {
            return GameOver;
        }
        const queue = this.episodeLibrary[0];
        if (queue && queue.length > 0) {
            return queue.shift()!;
        }
        return BigBrotherVanilla;
    }
}
