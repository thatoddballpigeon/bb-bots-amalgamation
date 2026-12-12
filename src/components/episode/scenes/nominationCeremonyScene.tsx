import {
    GameState,
    Houseguest,
    MutableGameState,
    getHouseguestById,
    nonEvictedHouseguestsSplit,
} from "../../../model";
import { houseEventBox, Scene } from "./scene";
import { shuffle } from "lodash";
import { Portrait, Portraits } from "../../playerPortrait/portraits";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import React from "react";
import { Centered, CenteredBold } from "../../layout/centered";
import { HouseEventBox, OverlayBox } from "../../layout/box";
import { applyNominationMemory, pickNominationTargets } from "../../../utils/ai/aiApi";
import { listNames } from "../../../utils/listStrings";
import { getOrdinalSuffix } from "../../../utils";
import { HorizontalLine } from "../../layout/line";
import { getEventBackgroundImage } from "../utilities/houseLocations";
import { generateNominationReason } from "../../../utils/ai/generateExcuse";
import { buildBaseThreatMap } from "../../../utils/ai/aiUtils";

interface NomCeremonyOptions {
    doubleEviction?: boolean;
    thirdNominee?: boolean;
    splitIndex?: number;
}

export interface NominationInformation {
    hoh: Houseguest,
    nominated: Houseguest[]
}

export function generateNomCeremonyScene(
    initialGameState: GameState,
    hohWinners: Houseguest[],
    options: NomCeremonyOptions
): [GameState, Scene, Houseguest[]] {
    console.time("Nomination")
    const newGameState = new MutableGameState(initialGameState);
    const splitIndex = options.splitIndex;
    const houseguests = nonEvictedHouseguestsSplit(splitIndex, newGameState);
    const isCoHoH = hohWinners.length > 1;
    const maxNomineesPerHoH = isCoHoH ? 1 : options.thirdNominee ? 3 : 2;

    const weI = isCoHoH ? "We" : "I";
    const myOur = isCoHoH ? "our" : "my";
    const theHoH = isCoHoH ? "Heads of Household" : "Head of Household";

    const nominations: JSX.Element[] = [];
    const nomReasons: JSX.Element[] = [];

    hohWinners = hohWinners.map((hoh) => {
        return getHouseguestById(newGameState, hoh.id);
    });

    let nominees: Houseguest[] = [];
    const excludedIds = new Set<number>([
        ...hohWinners.map(hoh => hoh.id),
        ...houseguests.filter(hg => hg.isHidden).map(hg => hg.id)
    ]);
    const currentInfo: NominationInformation[] = [];
    const baseThreatMap = buildBaseThreatMap(splitIndex, newGameState);
    let i = 0;
    for (const hoh of hohWinners) {
        const scored = pickNominationTargets(splitIndex, newGameState, hoh, excludedIds, maxNomineesPerHoH, baseThreatMap);
        const chosen: Houseguest[] = [];
        for (const score of scored) {
            excludedIds.add(score.contestant.id);
            const nominee = getHouseguestById(newGameState, score.contestant.id);
            const reason = generateNominationReason(newGameState, hoh, score.contestant, score.reason);
            nominee.nominee.nominatedBy.push({ nominatorId: hoh.id, episodeIndex: newGameState.episode });
            hoh.hoh.nominated.push(nominee);
            chosen.push(nominee)
            nominations.push(
                <OverlayBox key={`nom-${i}`} className="column">
                    <Centered>{isCoHoH ? `${hoh.preferredName(newGameState)} has nominated...`
                        : `The ${getOrdinalSuffix(i + 1)} houseguest I have nominated is...`}</Centered>
                    <Portrait centered={true} houseguest={nominee} />
                </OverlayBox>,
            );
            nomReasons.push(
                <React.Fragment key={`decision-${i}`}>
                    <Portraits centered={true} houseguests={[hoh, nominee]} />
                    <Centered>{nominee.preferredName(newGameState)}, {reason.quote}</Centered>
                </React.Fragment>
            );
            i++;
        }
        currentInfo.push({ hoh, nominated: chosen });
        nominees.push(...chosen);
    }
    nominees = isCoHoH ? nominees : shuffle(nominees);
    applyNominationMemory(newGameState, nominees);

    if (!newGameState.currentInfo.nomInfo) newGameState.currentInfo.nomInfo = [];
    newGameState.currentInfo.nomInfo.push(...currentInfo);
    newGameState.currentLog.nominationsPreVeto = nominees.map(nom => nom.id);

    const scene = new Scene({
        title: "Nomination Ceremony",
        gameState: newGameState,
        content: (
            <div>
                <Centered>The {theHoH} will now name their nominees for eviction.</Centered>
                <HorizontalLine />
                <HouseEventBox
                    imageURL={getEventBackgroundImage("Living Room")}
                    location="Living Room"
                    houseguests={[...hohWinners]}
                    text={`This is the nomination ceremony. It is ${myOur} responsibility as ${theHoH} to
                        nominate ${options.thirdNominee ? `three` : `two`} houseguests for eviction.`}
                />
                <div className="columns is-marginless is-centered">
                    {nominations}
                </div>
                <CenteredBold>{`${weI} have nominated you, ${listNames(nominees.map((nom) => nom.preferredName(newGameState)))} for eviction.`}</CenteredBold>
                {nomReasons}
                <Portraits centered={true} houseguests={[...hohWinners]} />
                <CenteredBold>This Nomination Ceremony is adjourned.</CenteredBold>
                <NextEpisodeButton />
            </div>
        ),
    });

    console.timeEnd("Nomination")

    return [new GameState(newGameState), scene, nominees];
}
