import { GameState, Houseguest, MutableGameState, getHouseguestById, nonEvictedHouseguestsSplit } from "../../../model";
import { Scene } from "./scene";
import { Portrait, Portraits } from "../../playerPortrait/portraits";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import React from "react";
import { Centered, CenteredBold } from "../../layout/centered";
import { HouseEventBox, OverlayBox } from "../../layout/box";
import { applyNominationMemory, pickNominationTargets } from "../../../utils/ai/aiApi";
import { listNames } from "../../../utils/listStrings";
import { HorizontalLine } from "../../layout/line";
import { NominationInformation } from "./nominationCeremonyScene";
import { generateNominationReason } from "../../../utils";
import { getEventBackgroundImage } from "../utilities/houseLocations";
import { buildBaseThreatMap } from "../../../utils/ai/aiUtils";

export function generateBotbNominationCeremonyScene(
    initialGameState: GameState,
    HoHs: Houseguest[],
    splitIndex?: number
): [GameState, Scene, Houseguest[][]] {
    const newGameState = new MutableGameState(initialGameState);
    const houseguests = nonEvictedHouseguestsSplit(splitIndex, newGameState);

    const activeHoHs = HoHs.map((hoh) => {
        return getHouseguestById(newGameState, hoh.id);
    });

    const excludedIds = new Set<number>([
        ...activeHoHs.map((hoh) => hoh.id),
        ...houseguests.filter((hg) => hg.isHidden).map((hg) => hg.id),
    ]);

    const baseThreatMap = buildBaseThreatMap(splitIndex, newGameState);

    const nomsByHoH: Houseguest[][] = [[], []];
    const reasonsByHoH: JSX.Element[][] = [[], []];

    const totalPicks = activeHoHs.length * 2;
    for (let i = 0; i < totalPicks; i++) {
        const hohIndex = i % activeHoHs.length;
        const hoh = activeHoHs[hohIndex];
        const [pick] = pickNominationTargets(splitIndex, newGameState, hoh, excludedIds, 1, baseThreatMap);
        if (!pick) continue;

        excludedIds.add(pick.contestant.id);
        nomsByHoH[hohIndex].push(pick.contestant);
        const nominee = getHouseguestById(newGameState, pick.contestant.id);
        const reason = generateNominationReason(newGameState, hoh, pick.contestant, pick.reason);

        nominee.nominations++;
        nominee.nominee.nominatedBy.push({ nominatorId: hoh.id, episodeIndex: newGameState.episode });
        hoh.hoh.nominated.push(nominee);

        reasonsByHoH[hohIndex].push(
            <React.Fragment key={`decision-${hohIndex}-${i}`}>
                <Portraits centered={true} houseguests={[hoh, nominee]} />
                <Centered>{nominee.preferredName(newGameState)}, {reason.quote}</Centered>
            </React.Fragment>
        );
    }

    const allNominees = [...nomsByHoH[0], ...nomsByHoH[1]];
    const currentInfo: NominationInformation[] = [
        { hoh: activeHoHs[0], nominated: nomsByHoH[0] },
        { hoh: activeHoHs[1], nominated: nomsByHoH[1] },
    ];

    applyNominationMemory(newGameState, allNominees);

    if (!newGameState.currentInfo.nomInfo) newGameState.currentInfo.nomInfo = [];
    newGameState.currentInfo.nomInfo.push(...currentInfo);
    newGameState.currentLog.nominationsPreVeto = allNominees.map((nom) => nom.id);

    const block = (noms: Houseguest[], reasons: JSX.Element[], hoh: Houseguest) => (
        <div className="column">
            <div className="columns is-centered">
                <div className="column">
                    <Portrait centered={true} houseguest={hoh} />
                </div>
            </div>
            <div className="columns is-centered">
                <OverlayBox className="column is-5">
                    <Centered>My first nominee is...</Centered>
                    <Portrait centered={true} houseguest={noms[0]} />
                </OverlayBox>
                <OverlayBox className="column is-5">
                    <Centered>My second nominee is...</Centered>
                    <Portrait centered={true} houseguest={noms[1]} />
                </OverlayBox>
            </div>
            <CenteredBold>
                I have nominated you, {listNames(noms.map((n) => n.preferredName(newGameState)))} for eviction.
            </CenteredBold>
            {reasons}
        </div>
    );

    const scene = new Scene({
        title: "Nomination Ceremony",
        gameState: newGameState,
        content: (
            <div>
                <Centered>The Heads of Household will now name their nominees for eviction.</Centered>
                <HorizontalLine />
                <HouseEventBox
                    imageURL={getEventBackgroundImage("Living Room")}
                    location="Living Room"
                    houseguests={activeHoHs}
                    text="This is the nomination ceremony. It is our responsibility as Heads of Household to each nominate two houseguests for eviction."
                />
                <div className="columns is-marginless is-centered">
                    {block(nomsByHoH[0], reasonsByHoH[0], activeHoHs[0])}
                    {block(nomsByHoH[1], reasonsByHoH[1], activeHoHs[1])}
                </div>
                <CenteredBold>This Nomination Ceremony is adjourned.</CenteredBold>
                <NextEpisodeButton />
            </div>
        ),
    });

    return [new GameState(newGameState), scene, nomsByHoH];
}

