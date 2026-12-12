import { GameState, Houseguest, MutableGameState, nonEvictedHouseguests } from "../../../model";
import { Scene } from "./scene";
import { ProfileHouseguest } from "../../memoryWall";
import { Portrait, Portraits } from "../../playerPortrait/portraits";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import React from "react";
import { CenteredBold, Centered } from "../../layout/centered";
import { HoHVote, NomineeVote } from "../../../model/logging/voteType";
import { evictHouseguest } from "../utilities/evictHouseguest";
import { voteTargetScore } from "../../../utils/ai/aiApi";
import { generateEvictionReason } from "../../../utils";

export function finalEvictionScene(initialGameState: GameState, HoH: Houseguest): [GameState, Scene] {
    let newGameState = new MutableGameState(initialGameState);
    const nominees = nonEvictedHouseguests(initialGameState).filter((hg) => !hg.isHidden && hg.id !== HoH.id);
    const scored = nominees.map(c => {
        const score = voteTargetScore(null, newGameState, HoH, c, 'eviction');
        return { contestant: c, score };
    });
    scored.sort((a, b) => b.score - a.score);
    const evictee = scored[0].contestant;
    const survivors = nominees.filter(nom => nom.id !== evictee.id);
    newGameState.currentLog.soleVoter = HoH.preferredName(newGameState, true);
    newGameState.currentLog.votes[HoH.id] = new HoHVote(evictee.id);
    survivors.forEach(survivor => {
        newGameState.currentLog.votes[survivor.id] = new NomineeVote(false);
    });
    newGameState.currentLog.votesInMajority = 1;
    newGameState.currentLog.outOf = 1;
    const hoh: ProfileHouseguest = { ...HoH };
    hoh.tooltip = generateEvictionReason(newGameState, HoH, evictee).quote;
    newGameState = evictHouseguest(newGameState, evictee.id);
    const scene: Scene = new Scene({
        title: "Final Eviction",
        gameState: newGameState,
        content: (
            <div>
                <Centered>
                    {`As the final HoH of the season, ${HoH.preferredName(newGameState, )}, you may now cast the sole vote to evict.`}
                </Centered>
                <Portrait houseguest={hoh} centered={true} />
                <CenteredBold>...</CenteredBold>
                <Portraits houseguests={nominees} centered={true} />
                <CenteredBold>...</CenteredBold>
                <Portrait houseguest={hoh} centered={true} />
                <CenteredBold>{`I vote to evict ${evictee.preferredName(newGameState, )}.`}</CenteredBold>
                <Portrait houseguest={evictee} centered={true} />
                <Centered>
                    It's official... {evictee.preferredName(newGameState, )}, you will be the final person leaving the Big Brother
                    House.
                </Centered>
                <NextEpisodeButton />
            </div>
        ),
    });
    return [new GameState(newGameState), scene];
}
