import { GameState, getHouseguestById, Houseguest, MutableGameState, nonEvictedHouseguests, randomPlayer } from "../../model";
import { Episode, EpisodeType } from "./episodes";
import { generateCompetitionResultsScene } from "./scenes/competitionResultsScene";
import { generateCompetitionScene } from "./scenes/competitionScene";
import { Scene } from "./scenes/scene";

export const BattleBack: EpisodeType = {
    canPlayWith: (n: number, finalists: number) => n >= finalists,
    eliminates: -1,
    emoji: "↔️",
    name: "Battle Back",
    description:
        `The last 4 evicted houseguests battle in several competitions, and the
            final standing evictee will then face off against a non-evicted houseguest for a chance to return to the Big Brother house.`,
    generate: generateBattleBack
};

export function generateBattleBack(initialGamestate: GameState): Episode {
    let newGameState = new MutableGameState(initialGamestate);

    const competitors = newGameState.houseguests.filter(hg => hg.isEvicted).slice(-4);
    const scenes: Scene[] = [];

    let battleBackScene1, battleBackResults1;
    let battleBackScene2, battleBackResults2;
    let battleBackScene3, battleBackResults3;
    let battleBackWinners1: Houseguest[] = [];
    [newGameState, battleBackScene1, battleBackWinners1] = generateCompetitionScene(newGameState, {
        customTitle: "1st Battle Back Competition",
        compType: "reEntry",
        winnerAmount: 2,
        skipHoHWin: true,
        competitors,
    });
    scenes.push(battleBackScene1);
    [newGameState, battleBackResults1] = generateCompetitionResultsScene(newGameState, battleBackWinners1, {
        customTitle: "1st Battle Back Results",
        compType: "reEntry",
        bottomText: " has won the 1st Battle Back competition!",
    });
    scenes.push(battleBackResults1);

    let battleBackWinners2: Houseguest[] = [];
    [newGameState, battleBackScene2, battleBackWinners2] = generateCompetitionScene(newGameState, {
        customTitle: "2nd Battle Back Competition",
        compType: "reEntry",
        doubleEviction: true,
        skipHoHWin: true,
        competitors: battleBackWinners1,
    });
    scenes.push(battleBackScene2);
    [newGameState, battleBackResults2] = generateCompetitionResultsScene(newGameState, battleBackWinners2, {
        customTitle: "2nd Battle Back Results",
        compType: "reEntry",
        bottomText: " has won the final Battle Back competition, and will be returning to the Big Brother house!",
    });
    scenes.push(battleBackResults2);

    /*
    let battleBackWinner: Houseguest[] = [];
    [currentGameState, battleBackScene3, battleBackWinner] = generateCompetitionScene(currentGameState, {
        customTitle: "Final Battle Back Competition",
        compType: "reEntry",
        doubleEviction: true,
        skipHoHWin: true,
        competitors: [...battleBackWinners2, randomPlayer(nonEvictedHouseguests(currentGameState))],
    });
    scenes.push(battleBackScene3);

    const isEvictee = battleBackWinner.some(hg => hg.isEvicted);
    [currentGameState, battleBackResults3] = generateCompetitionResultsScene(currentGameState, battleBackWinner, {
        customTitle: "Final Battle Back Results",
        compType: "reEntry",
        bottomText: `${isEvictee ? " has won the final Battle Back competition, and will be returning to the Big Brother house!"
            : " has won the Battle Back competition. No one will be returning to the Big Brother house."}`,
    });
    scenes.push(battleBackResults3);
    */

    battleBackWinners2.forEach((winner) => {
        const hg = getHouseguestById(newGameState, winner.id);
        hg.isEvicted = false;
        hg.isJury = false;
        if (!newGameState.currentInfo.battleBackInfo) newGameState.currentInfo.battleBackInfo = {};
        newGameState.currentInfo.battleBackInfo.winner = winner.id;
        newGameState.remainingPlayers++;
    });
    return new Episode({
        gameState: new GameState(newGameState),
        initialGamestate,
        scenes,
        type: BattleBack,
    });
}