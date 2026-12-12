import React from "react";
import { GameState, getHouseguestById, Houseguest, nonEvictedHouseguests } from "../../../model";
import { GrayVote, PoVvote, SaveVote } from "../../../model/logging/voteType";
import { Centered, CenteredBold } from "../../layout/centered";
import { Portraits } from "../../playerPortrait/portraits";
import { Scene } from "./scene";
import { voteTargetScore } from "../../../utils/ai/aiApi";
import { listNames } from "../../../utils/listStrings";
import { generateCompetitionResultsScene } from "./competitionResultsScene";
import { generateEvictionScene } from "./evictionScene";
import { generateCompetitionScene } from "./competitionScene";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";

function safetyChainPick(gameState: GameState, chooser: Houseguest, remaining: Houseguest[]) {
    const picker = getHouseguestById(gameState, chooser.id);
    const secretTwin = picker.secretTwin;
    if (secretTwin.isTwin && secretTwin.twinPartner != null) {
        const twinPartner = getHouseguestById(gameState, secretTwin.twinPartner);
        if (remaining.includes(twinPartner)) return twinPartner.id;
    }

    let bestId: number | null = null, best: number = Infinity;
    remaining.forEach(hg => {
        if (hg.id === chooser.id) return;
        const s = voteTargetScore(null, gameState, chooser, hg, 'nomination');
        if (s < best) { best = s; bestId = hg.id; }
    });

    return bestId;
}

export function generateSafetyChainScene(initialGameState: GameState): [GameState, Scene[]] {
    const chainOrder: Houseguest[] = [];
    let finishedHoH: Houseguest[] = [];
    let hohArray: Houseguest[] = [];
    let newGameState: GameState;

    const scenes: Scene[] = [];

    let HoHscene1, HoHscene2;
    [newGameState, HoHscene1, finishedHoH] = generateCompetitionScene(initialGameState, {
        customTitle: "1st Safety Competition",
        compType: "HoH",
        doubleEviction: true,
        skipHoHWin: true,
        customText:
            "Houseguests, please return to the living room. It is time for a Safety Chain Special Eviction.",
    });
    [newGameState, HoHscene2, hohArray] = generateCompetitionResultsScene(initialGameState, finishedHoH, {
        customTitle: "1st Safety Results",
        compType: "HoH",
        bottomText: " has won the safety competition!",
    });
    scenes.push(HoHscene1, HoHscene2);

    const chainStarter: Houseguest = hohArray[0];
    let options: Houseguest[] = nonEvictedHouseguests(newGameState).filter((hg) => !hg.isHidden && hg.id !== chainStarter.id);
    chainOrder.push(chainStarter);
    const safeSpots = options.length - 3;
    let currentChooser: Houseguest = chainStarter;
    const sceneContent: JSX.Element[] = [];
    let first = true;
    while (chainOrder.length < safeSpots) {
        const bestId = safetyChainPick(newGameState, currentChooser, options);
        if (bestId === null) break;
        const bestPick = getHouseguestById(newGameState, bestId);
        chainOrder.push(bestPick);
        newGameState.currentLog.votes[currentChooser.id] = first
            ? new PoVvote(bestId)
            : new SaveVote(bestId);
        first = false;
        options = options.filter(opt => opt.id !== bestId);
        sceneContent.push(
            <Centered key={`safetychain-${newGameState.episode}-${chainOrder.length}`}>
                {currentChooser.preferredName(newGameState)} has chosen {chainOrder[chainOrder.length - 1].preferredName(newGameState)}!
            </Centered>,
            <Portraits
                houseguests={[currentChooser, chainOrder[chainOrder.length - 1]]}
                key={`safetychain-${newGameState.episode}-${chainOrder.length}-2`}
                centered={true}
            />
        );
        currentChooser = chainOrder[chainOrder.length - 1];
    }

    const leftOut = options.slice(0, 3);
    leftOut.forEach((hg) => (newGameState.currentLog.votes[hg.id] = new GrayVote("Not eligible")));
    newGameState.currentLog.customEvictedText = "not selected for safety";
    newGameState.currentLog.customEvicted = leftOut.map((hg) => hg.id);
    sceneContent.push(
        <>
            <Centered>...</Centered>
            <CenteredBold key={`safetychain-final-${newGameState.episode}-${chainOrder.length}`}>
                {listNames(leftOut.map((h) => h.preferredName(newGameState)))} will compete in a second safety competition.
            </CenteredBold>
            <Portraits
                houseguests={leftOut}
                centered={true}
                key={`safetychain-final-${newGameState.episode}-${chainOrder.length}-2`}
            />
        </>
    );
    newGameState.currentLog.votes[currentChooser.id] = new SaveVote(-1, "Not eligible");

    const safetyChainScene: Scene = new Scene({
        title: "Chain Ceremony",
        gameState: initialGameState,
        content: (
            <div>
                {sceneContent}
                <NextEpisodeButton />
            </div>
        ),
    });
    scenes.push(safetyChainScene);

    let safetyComp2Scene1;
    let safetyComp2Scene2;
    let safeHg: Houseguest[];
    [newGameState, safetyComp2Scene1, finishedHoH] = generateCompetitionScene(newGameState, {
        customTitle: "2nd Safety Competition",
        compType: "HoH",
        doubleEviction: true,
        skipHoHWin: true,
        competitors: leftOut,
        customText: ""
    });
    [newGameState, safetyComp2Scene2, safeHg] = generateCompetitionResultsScene(newGameState, finishedHoH, {
        customTitle: "2nd Safety Results",
        compType: "HoH",
        bottomText: " has won the safety competition!",
    });
    scenes.push(safetyComp2Scene1, safetyComp2Scene2);

    newGameState.incrementLogIndex();
    const noms = leftOut.filter((hg) => hg.id !== safeHg[0].id).map((hg) => getHouseguestById(newGameState, hg.id));
    
    let evictionScene;
    noms.forEach((nom) => nom.nominations++);
    [newGameState, evictionScene] = generateEvictionScene(newGameState, [], noms, {
        votingTo: "Evict",
        doubleEviction: true,
        tieBreaker: {
            hg: chainStarter,
            text: "Safety Competition winner",
            voteType: (id) => new PoVvote(id),
        },
    });
    scenes.push(evictionScene);
    return [newGameState, scenes];
}
