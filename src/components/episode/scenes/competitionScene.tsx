import {
    excludeHouseguests,
    GameState,
    getHouseguestById,
    Houseguest,
    MutableGameState,
    nonEvictedHouseguestsSplit,
} from "../../../model";
import { Scene } from "./scene";
import { Portraits } from "../../playerPortrait/portraits";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import React from "react";
import { Centered, CenteredBold } from "../../layout/centered";
import { CompetitionBox } from "../../layout/box";
import { HorizontalLine } from "../../layout/line";
import { listNames } from "../../../utils/listStrings";
import { Veto } from "../veto/veto";
import { generateCompetitionResults } from "./competitions/competitionEventFactory";
import { COMPETITIONS, getHighestStat } from "../utilities/competitions";
import { is2DArray, pickRandom } from "../../../utils";
import { HoHVote } from "../../../model/logging/voteType";

export interface CompetitionSceneOptions {
    veto?: Veto;
    compType: string;
    coHoH?: boolean;
    coHohIsFinal?: boolean; // to distinguish if winning HoH counts as a win (it doesn't in BotB, but does for co-hoh)
    skipHoHWin?: boolean; // for temporary HoHs, like BotB
    isFinale?: boolean;
    customTitle?: string;
    customText?: string;
    winnerAmount?: number;
    competitors?: Houseguest[];
    previousHoHcanCompete?: boolean;
    doubleEviction?: boolean;
    doubleVeto?: boolean;
    splitIndex?: number;
}

const playedComps: Set<string> = new Set<string>();

export function generateCompetitionScene(
    initialGameState: GameState,
    options: CompetitionSceneOptions
): [GameState, Scene, Houseguest[]] {
    console.time("Competition")

    const newGameState = new MutableGameState(initialGameState);
    const houseguests = nonEvictedHouseguestsSplit(options.splitIndex, newGameState);
    const doubleEviction: boolean = options.doubleEviction || false;

    const coHoH = options.coHoH || false;
    const coHohIsFinal = options.coHohIsFinal || false;
    const previousHoH = options.previousHoHcanCompete ? [] : initialGameState.previousHOH;

    const veto = options.veto;
    const isHoHComp = options.compType === "HoH";
    const isVetoComp = options.compType === "PoV" && veto;

    const competitors = options.competitors ?? excludeHouseguests(houseguests, previousHoH).filter(hg => !hg.isHidden);
    const competitorCount = competitors.length;

    const canGroup = options.compType === "HoH"
        && !options.isFinale
        && competitors.length % 2 === 0
        && Math.random() < 0.4;

    const groupSize = canGroup || options.compType === "BotB" ? 2 : 1;

    const validComps = COMPETITIONS.filter((comp) =>
        comp.groupSize === groupSize &&
        comp.compPool.includes(options.compType) &&
        competitors.length % comp.groupSize === 0 &&
        (!comp.weekAvailable || comp.weekAvailable.includes(newGameState.week))
    );

    const unplayedComps = validComps.filter((comp) => !playedComps.has(comp.title));
    const pool = unplayedComps.length > 0 ? unplayedComps : validComps;

    const selectedComp =
        pickRandom(pool) ??
        COMPETITIONS.find((c) => c.compPool.includes(options.compType) && competitors.length % (c.groupSize ?? 1) === 0) ??
        COMPETITIONS.find((c) => c.groupSize === 1);
    playedComps.add(selectedComp.title);

    if (!selectedComp) {
        throw new Error(`No valid competition found for compType="${options.compType}" with ${competitors.length} competitors.`);
    }

    const competitionInfo = <>
        <CompetitionBox
            title={selectedComp.title}
            stat={getHighestStat(selectedComp).stat}
            text={selectedComp.text}
        />
    </>;
    const [gameplayEvents, compWinners] = generateCompetitionResults(selectedComp, competitors, newGameState, options);

    if (isHoHComp) newGameState.previousHOH = [];
    else if (isVetoComp) newGameState.currentLog.vetoWinner = [];
    compWinners.forEach((win, i) => {
        const winner = getHouseguestById(newGameState, win.id);
        if (!winner) return;
        if (isHoHComp) {
            if (options.skipHoHWin) return;
            winner.hoh.hohWins++;
            if ((i === 0 && !coHoH) || coHohIsFinal) {
                winner.hoh.isHoH = true;
                newGameState.previousHOH.push(winner);
                newGameState.currentLog.votes[winner.id] = new HoHVote();
            }
        } else if (isVetoComp) {
            winner.pov.povWins++;
            winner.pov.hasVeto = true;
            newGameState.currentLog.vetoWinner.push(winner.preferredName(newGameState, true));
            newGameState.currentLog.vetoEmoji = veto.emoji;
        }
    });

    const HoHs = previousHoH.length > 1 ? "Heads of Household" : "Head of Household";
    const prevHohText = options.previousHoHcanCompete
        ? ""
        : ` As outgoing ${HoHs}, ${listNames(previousHoH.map((hoh) => hoh.preferredName(newGameState, true)))} will not compete.`;

    const introText = (isHoHComp && previousHoH.length > 0)
        ? doubleEviction
            ? `Houseguests, please return to the living room. Tonight will be
                ${initialGameState.episodeIndex > 1 ? "another double" : "a double"} eviction.`
            : `Houseguests, it's time to find a new Head of Household.${prevHohText}`
        : undefined;
    const portraitLine = is2DArray(competitors)
        ? undefined
        : <Portraits centered={true} houseguests={competitors} />

    const scene = new Scene({
        title: options.customTitle || (isHoHComp ? "HoH Competition" : "Veto Competition"),
        gameState: initialGameState,
        content: (
            <div>
                <CenteredBold>{options.customText ?? introText}</CenteredBold>
                {competitionInfo}
                <HorizontalLine />
                <Centered>Competing: {competitorCount} {competitorCount > 1 ? "players" : "player"}</Centered>
                {portraitLine}
                <Centered>You all may begin.</Centered>
                <HorizontalLine />
                {gameplayEvents}
                <NextEpisodeButton />
            </div>
        ),
    });

    console.timeEnd("Competition")

    return [new GameState(newGameState), scene, compWinners];
}
