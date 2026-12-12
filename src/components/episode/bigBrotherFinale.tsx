import React from "react";
import { EpisodeType, Episode } from "./episodes";
import { excludeHouseguests, GameState, getHouseguestById, MutableGameState, nonEvictedHouseguests } from "../../model";
import { MemoryWall } from "../memoryWall";
import { NextEpisodeButton } from "../nextEpisodeButton/nextEpisodeButton";
import { finalEvictionScene } from "./scenes/finalEvictionScene";
import { juryVoteScene } from "./scenes/juryVoteScene";
import { HasText } from "../layout/text";
import { generateCompetitionScene } from "./scenes/competitionScene";
import { listNames } from "../../utils/listStrings";
import { generateCompetitionResultsScene } from "./scenes/competitionResultsScene";
import { juryQuestionsScene } from "./scenes/juryQuestionsScene";
import { evictHouseguest } from "./utilities/evictHouseguest";

export const BigBrotherFinale: EpisodeType = {
    canPlayWith: (n: number, finalists: number) => n === finalists,
    name: "Finale",
    eliminates: 2,
    advancesWeek: true,
    generate: generateBbFinale,
};

export function generateBbFinale(initialGameState: GameState): Episode {
    let newGameState = new MutableGameState(initialGameState);
    for (const c of [...nonEvictedHouseguests(newGameState)]) {
        if ((c.secretTwin.isTwin || c.secretTwin.isPrimaryTwin) && c.isHidden && !c.secretTwin.twinEntryCancelled) {
            c.secretTwin.twinEntryCancelled = true;
            newGameState = evictHouseguest(newGameState, c.id);
        }
    }

    const title = "Finale";
    const competitors = nonEvictedHouseguests(newGameState);
    const scenes = [];
    const content = (
        <HasText>
            <MemoryWall showInfo={true} splits={[{ houseguests: newGameState.houseguests }]} relationships={newGameState.relationships} /> <br />
            <NextEpisodeButton />
        </HasText>
    );

    let finalePart1Scene, finalePart2Scene, finalePart3Scene;
    let resultsPart1Scene, resultsPart2Scene, resultsPart3Scene;
    let winner1, winner2, finalHoH;

    [newGameState, finalePart1Scene, winner1] = generateCompetitionScene(newGameState, {
        customTitle: "Final HoH Comp 1",
        customText: `The final ${competitors.length} houseguests compete in the endurance competition.`,
        compType: "HoH",
        skipHoHWin: true,
        previousHoHcanCompete: true,
        isFinale: true
    });
    scenes.push(finalePart1Scene);
    [newGameState, resultsPart1Scene] = generateCompetitionResultsScene(
        newGameState,
        winner1,
        {
            compType: "HoH",
            bottomText: ` has won the endurance competition!`,
        }
    );
    scenes.push(resultsPart1Scene);

    [newGameState, finalePart2Scene, winner2] = generateCompetitionScene(newGameState, {
        customTitle: "Final HoH Comp 2",
        customText: `The other ${competitors.length - 1} houseguests compete in the skill competition.`,
        compType: "HoH",
        skipHoHWin: true,
        previousHoHcanCompete: true,
        competitors: excludeHouseguests(competitors, winner1),
        isFinale: true
    });
    scenes.push(finalePart2Scene);
    [newGameState, resultsPart2Scene] = generateCompetitionResultsScene(
        newGameState,
        winner2,
        {
            compType: "HoH",
            bottomText: ` has won the skill competition!`,
        }
    );
    scenes.push(resultsPart2Scene);

    const winners = listNames([...winner1, ...winner2].map((win) => win.preferredName(newGameState)));
    [newGameState, finalePart3Scene, finalHoH] = generateCompetitionScene(newGameState, {
        customTitle: "Final HoH Comp 3",
        customText: `${winners} compete in the quiz competition.`,
        compType: "HoH",
        previousHoHcanCompete: true,
        competitors: [...winner1, ...winner2],
        isFinale: true
    });
    scenes.push(finalePart3Scene);
    [newGameState, resultsPart3Scene] = generateCompetitionResultsScene(
        newGameState,
        finalHoH,
        {
            compType: "HoH",
            bottomText: `, congratulations! You are the final Head of Household!`
        }
    );
    scenes.push(resultsPart3Scene);

    let finalEviction;
    [newGameState, finalEviction] = finalEvictionScene(newGameState, finalHoH[0]);
    scenes.push(finalEviction);

    let juryQuestions;
    [newGameState, juryQuestions] = juryQuestionsScene(newGameState);
    scenes.push(juryQuestions);

    const [gameState, juryScene] = juryVoteScene(newGameState);
    scenes.push(juryScene);
    return new Episode({ gameState, content, title, scenes, type: BigBrotherFinale });
}
