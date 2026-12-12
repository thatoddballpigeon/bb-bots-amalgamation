import React from "react";
import { GameState, getHouseguestById, nonEvictedHouseguests } from "../../model/gameState";
import { Scene } from "./scenes/scene";
import { ViewsBar } from "../viewsBar/viewBar";
import { defaultContent } from "./bigBrotherEpisode";
import { getEmoji } from "../seasonEditor/twistAdder";
import { Houseguest } from "../../model";
import { isWellDefined } from "../../utils";
import { NominationInformation } from "./scenes/nominationCeremonyScene";
import { VetoCeremonyInformation } from "./scenes/vetoCeremonyScene";
import { EvictionInformation } from "./scenes/evictionScene";
import { TVRatings } from "./utilities/tvRatings";

export interface InitEpisode {
    scenes: Scene[];
    title?: string;
    content?: JSX.Element;
    gameState: GameState;
    initialGamestate?: GameState;
    type: EpisodeType;
    isTwist?: boolean;
}

export class Episode {
    readonly scenes: Scene[];
    readonly title: string;
    readonly content: JSX.Element;
    readonly gameState: GameState; // State of the game after a phase.
    readonly initialGameState: GameState;
    readonly type: EpisodeType;
    readonly isTwist: boolean;

    get render(): JSX.Element {
        const viewsBar = this.type.hideViewsBar ? null : <ViewsBar gameState={this.scenes[0].gameState} />;
        return (
            <div>
                {viewsBar}
                {this.content}
            </div>
        );
    }

    constructor(init: InitEpisode) {
        this.scenes = init.scenes;
        this.title = init.title || `Episode ${init.gameState.episode} ${getEmoji(init.type)}`;
        this.content = init.content || defaultContent(init.initialGamestate || init.gameState);
        this.gameState = init.gameState;
        this.initialGameState = init.initialGamestate || init.gameState;
        this.type = init.type;
        this.isTwist = init.isTwist || false;
    }
}

export interface EpisodeInformation {
    hohWinnerIds: number[];
    episodeTypes: EpisodeType[];
    tvRatings: TVRatings;
    nomInfo?: NominationInformation[];
    vetoInfo?: VetoCeremonyInformation[];
    evictInfo: EvictionInformation[];
    battleBackInfo?: { winner?: number };
}

export interface Split {
    name: string;
    members: Set<number>;
}

export function newEvictionInfo(): EvictionInformation {
    return {
        nominees: [],
        votes: [],
        evicted: [],
        tiebreaker: null,
        tiebreakerTarget: [],
        tally: []  
    };
}

export function cloneEpisodeInformation(info: EpisodeInformation): EpisodeInformation {
    return {
        hohWinnerIds: [...info.hohWinnerIds],
        episodeTypes: [...info.episodeTypes],
        tvRatings: {
            ...info.tvRatings,
            demographics: info.tvRatings.demographics
                ? { ...info.tvRatings.demographics }
                : undefined,
            demoOffset: info.tvRatings.demoOffset
                ? { ...info.tvRatings.demoOffset }
                : undefined,
            hohIds: info.tvRatings.hohIds ? [...info.tvRatings.hohIds] : undefined,
        },
        nomInfo: info.nomInfo?.map((n) => ({
            ...n,
            nominated: [...n.nominated],
        })),
        vetoInfo: info.vetoInfo?.map((v) => ({
            ...v,
            replacements: [...v.replacements],
            finalNominees: [...v.finalNominees],
        })),
        evictInfo: info.evictInfo.map((e) => ({
            ...e,
            nominees: [...e.nominees],
            votes: e.votes.map((v) => ({ ...v })),
            evicted: e.evicted ? [...e.evicted] : null,
            tiebreakerTarget: e.tiebreakerTarget ? [...e.tiebreakerTarget] : null,
            tally: [...e.tally],
        })),
        battleBackInfo: info.battleBackInfo
            ? { ...info.battleBackInfo }
            : undefined,
    };
}

export function nonEvictedHouseguestsSplit(splitIndex: number | null | undefined, gameState: GameState) {
    return isWellDefined(splitIndex)
        ? getNonEvictedHgsFromSplitIndex(splitIndex, gameState)
        : nonEvictedHouseguests(gameState);
}

function getNonEvictedHgsFromSplitIndex(index: number, gameState: GameState): Houseguest[] {
    return getMembersFromSplitIndex(index, gameState).filter((hg) => !hg.isEvicted);
}

export function getMembersFromSplitIndex(index: number, gameState: GameState): Houseguest[] {
    return getSplitMembers(gameState.split[index], gameState);
}

export function getSplitMembers(split: { members: Set<number> }, gameState: GameState): Houseguest[] {
    return Array.from(split.members).map((id) => getHouseguestById(gameState, id));
}

export function getNonEvictedSplitMembers(
    split: { members: Set<number> },
    gameState: GameState
): Houseguest[] {
    return getSplitMembers(split, gameState).filter((hg) => !hg.isEvicted);
}

export interface EpisodeType {
    readonly canPlayWith: (n: number, finalists: number) => boolean;
    readonly eliminates: number;
    readonly arrowsDisabled?: boolean;
    readonly hideViewsBar?: boolean;
    readonly chainable?: boolean;
    readonly pseudo?: boolean;
    readonly advancesWeek?: boolean;
    readonly name?: string;
    readonly emoji?: string;
    readonly description?: string;
    readonly teamsLookupId?: number;
    readonly splitFunction?: (gameState: GameState) => Split[];
    readonly generate: (gameState: GameState) => Episode;
}
