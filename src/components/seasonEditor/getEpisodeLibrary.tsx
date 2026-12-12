import { Episode, EpisodeType } from "../episode/episodes";
import { shuffle, sum } from "lodash";
import { EpisodeLibrary } from "../../model/season";
import { GameState, getHouseguestById, MutableGameState, nonEvictedHouseguests } from "../../model/gameState";
import { getTeamsListContents } from "./teamsAdderList";
import { EndTeamVote, TeamVote } from "../../model/logging/voteType";
import { hasLogBeenModified } from "../../model/logging/episodeLog";
import { TeamAdderProps } from "./teamsAdder";
import { _items, deleteTeams, _castSize } from "./seasonEditorList";
import { isWellDefined } from "../../utils";
import _ from "lodash";
import { Scene } from "../episode/scenes/scene";
import { generateTwinTwistScene } from "../episode/scenes/twinTwistScene";

let nextTwistGroupId = 1;

const applyTwinTwist = (ep: Episode): Episode => {
    const [postTwistState, twinTwistScene] = generateTwinTwist(ep.gameState);
    if (!twinTwistScene) return ep;
    return new Episode({
        ...ep,
        gameState: new GameState(postTwistState),
        initialGamestate: ep.initialGameState,
        scenes: [...ep.scenes, twinTwistScene],
        type: ep.type,
    });
};

export function getEpisodeLibrary(): EpisodeLibrary {
    const generate = (_: any) => {
        throw "UNREACHABLE";
    };
    const episodes: EpisodeType[] = [];
    const teamListContents = getTeamsListContents();
    // generate teams
    let finalX = _castSize;
    // get both final houseguest num AND the timeline index
    const teamIdToStartInfo = new Map<number, { index: number; finalX: number }>();
    const mappedItems = _items.filter(isWellDefined).map((item, idx) => {
        const clonedItem = { ...item };

        if (clonedItem.episode.teamsLookupId !== undefined) {
            const lookupId = clonedItem.episode.teamsLookupId;

            // Only skip if endsWhen === finalX AND there are no returnee episodes after this point
            // (Or simply let the end-team pass below decide if a valid future end point exists)
            teamIdToStartInfo.set(lookupId, { index: idx, finalX });

            const dynamicEpisodeType = {
                canPlayWith: (n: number, finalists: number) => n > finalists,
                finalistOffset: 0,
                eliminates: 0,
                pseudo: true,
                emoji: "🎌",
                teamsLookupId: lookupId,
            };
            const teamStartGenerate = (initialGamestate: GameState) => {
                let currentGameState = new MutableGameState(initialGamestate);
                const teams = Object.values(teamListContents[lookupId].Teams);
                const setOfTribeIds = new Set(teams.map((team) => team.tribeId));
                const nonEvictedHouseguests: number[] = shuffle(
                    Array.from(currentGameState.nonEvictedHouseguests)
                );

                const logWasModified = hasLogBeenModified(currentGameState.currentLog);
                logWasModified && currentGameState.incrementLogIndex();

                nonEvictedHouseguests.forEach((hgid, i) => {
                    const hg = getHouseguestById(currentGameState, hgid);
                    const team = teams[i % teams.length];
                    const hgTribeId = hg.tribe?.tribeId;
                    if (hgTribeId === undefined || !setOfTribeIds.has(hgTribeId)) {
                        hg.tribe = team;
                    }
                    currentGameState.currentLog.votes[hg.id] = new TeamVote(
                        hg.tribe?.color || team.color
                    );
                });

                currentGameState.currentLog.pseudo = true;
                !logWasModified && currentGameState.incrementLogIndex();

                return new Episode({
                    gameState: new GameState(currentGameState),
                    initialGamestate: new GameState(currentGameState),
                    scenes: [],
                    type: {
                        ...dynamicEpisodeType,
                        generate: teamStartGenerate,
                    },
                });
            };

            clonedItem.episode = {
                ...dynamicEpisodeType,
                generate: teamStartGenerate,
            };
        }
        finalX -= clonedItem.episode.eliminates;
        return clonedItem;
    });
    // typescript is retarded so it is unable to realize that i am REMOVING the undefined items in this filter statement

    // typed this as it SHOULD have been because any is not typescript-compliant. mostlys
    // FIXME: 3 is a magic number because you can't have twists after F4
    // this may need to change in the future if we add final 3 endgames
    const totalPlayers = sum(mappedItems.map((item) => item.episode.eliminates)) + 3;

    Object.values(teamListContents).forEach((item: TeamAdderProps) => {
        const endsAt: number = parseInt(item.endsWhen);
        if (endsAt < 3) return;

        const startInfo = teamIdToStartInfo.get(item.id);
        if (!startInfo) return;

        // where the team phase actually starts
        let i = startInfo.index + 1;
        let playersRemaining = startInfo.finalX;

        while (i < mappedItems.length && endsAt < playersRemaining) {
            playersRemaining -= mappedItems[i].episode.eliminates;
            i++;
        }

        // If we reached the end of the season without hitting endsAt, don't insert an end-team episode
        // (This also handles the "ends when it starts" case if endsAt >= startInfo.finalX and no returnee brings it back)
        if (i >= mappedItems.length || playersRemaining > endsAt) return;

        // Check if another team phase starts between startInfo.index and the planned end index `i`
        let invalid = false;
        teamIdToStartInfo.forEach((otherStart, teamId) => {
            if (invalid) return;
            if (teamId !== item.id && otherStart.index > startInfo.index && otherStart.index < i) {
                invalid = true;
            }
        });
        if (invalid) return;

        const teams: number[] = Object.keys(item.Teams).map((key) => parseInt(key));
        const dynamicEpisodeType = {
            pseudo: true,
            canPlayWith: () => true,
            finalistOffset: 0,
            eliminates: 0,
            emoji: "🏁",
        };
        const endTeamsEpisodeType: EpisodeType = {
            ...dynamicEpisodeType,
            generate: (initialGamestate: GameState): Episode => {
                let currentGameState = new MutableGameState(initialGamestate);
                deleteTeams(currentGameState, new Set<number>(teams));

                // if we are in a log that has been modified, increment log index to make a new one for teams //
                const logWasModified = hasLogBeenModified(currentGameState.currentLog);
                // if the log was modified, jump to a new one for teams //
                logWasModified && currentGameState.incrementLogIndex();

                // now assign them to teams using the modulo operator
                currentGameState.nonEvictedHouseguests.forEach((hgid) => {
                    const hg = getHouseguestById(currentGameState, hgid);
                    currentGameState.currentLog.votes[hg.id] = new EndTeamVote("black");
                });
                currentGameState.currentLog.pseudo = true;
                // if the log was not modified earlier, make a new one so we will have something to write to
                // for the upcoming episode
                !logWasModified && currentGameState.incrementLogIndex();

                return new Episode({
                    gameState: new GameState(currentGameState),
                    initialGamestate,
                    scenes: [],
                    type: {
                        ...dynamicEpisodeType,
                        generate,
                    },
                });
            },
        };

        mappedItems.splice(i, 0, { episode: endTeamsEpisodeType });

        // Shift stored start indices for any team phases located at or after the splice point
        teamIdToStartInfo.forEach((info) => {
            if (info.index >= i) info.index += 1;
        });
    });

    //////////// all the crap above this is just for teams. /////////////

    let previousItem: EpisodeType | undefined = undefined;
    for (const item of mappedItems) {
        if (item.episode.pseudo) {
            previousItem = item.episode;
            continue;
        }
        // if previous item is pseudo, chain it to the current one then continue running code
        if (previousItem && previousItem.pseudo) {
            // so basically the exact same thing as item, but emojis are chained
            const pseudoItem = previousItem;
            const newItem = item.episode;
            const common = {
                ...newItem,
                splitFunction: newItem.splitFunction,
                canPlayWith: () => true,
                eliminates: pseudoItem.eliminates + newItem.eliminates,
                advancesWeek: pseudoItem.advancesWeek || newItem.advancesWeek,
                emoji: `${pseudoItem.emoji} ${newItem.emoji}`,
            };
            item.episode = {
                ...common,
                chainable: !!newItem.chainable,
                generate: (initialGamestate: GameState) => {
                    const firstEpisode = pseudoItem.generate(initialGamestate);
                    // Mark every scene coming from the twist/pseudo episode
                    firstEpisode.scenes.forEach((s) => {
                        s.isTwist = true;
                    });

                    const secondEpisode = newItem.generate(firstEpisode.gameState);

                    return new Episode({
                        ...secondEpisode,
                        scenes: [...firstEpisode.scenes, ...secondEpisode.scenes],
                        type: { ...newItem, ...common, generate },
                    });
                },
            };
            previousItem = undefined;
        }

        // if not chainable, push to newItems
        if (!item.episode.chainable) {
            const currentEp = item.episode;
            const baseGenerate = currentEp.generate;
            episodes.push({
                ...currentEp,
                generate: (initialGamestate: GameState) => {
                    const generated = baseGenerate(initialGamestate);
                    return applyTwinTwist(generated);
                },
            });
        } else {
            // if chainable, merge most recent newItems item
            const oldEpisode = episodes[episodes.length - 1];
            const newEpisode = item.episode;
            const dynamicEpisodeType = {
                arrowsDisabled: oldEpisode.arrowsDisabled || newEpisode.arrowsDisabled,
                canPlayWith: () => true,
                splitFunction: oldEpisode.splitFunction,
                eliminates: oldEpisode.eliminates + newEpisode.eliminates,
                advancesWeek: oldEpisode.advancesWeek || newEpisode.advancesWeek,
                hideViewsBar: oldEpisode.hideViewsBar || newEpisode.hideViewsBar,
                emoji: `${oldEpisode.emoji} ${newEpisode.emoji}`,
            };
            const mergedGenerate = (initialGamestate: GameState) => {
                const firstEpisode = oldEpisode.generate(initialGamestate);
                let secondEpisode = newEpisode.generate(firstEpisode.gameState);

                const groupId = nextTwistGroupId++;
                const label = [newEpisode.emoji, newEpisode.name].filter(isWellDefined).join(" ") || "Twist";

                secondEpisode.scenes.forEach((s) => {
                    s.isTwist = true;
                    s.twistGroupId = groupId;
                    s.twistName = label;
                });

                if (newEpisode.advancesWeek) {
                    const next = new MutableGameState(secondEpisode.gameState);
                    next.week++;
                    secondEpisode = new Episode({
                        ...secondEpisode,
                        gameState: new GameState(next),
                        initialGamestate: secondEpisode.initialGameState,
                        scenes: secondEpisode.scenes,
                        type: secondEpisode.type,
                    });
                    secondEpisode = applyTwinTwist(secondEpisode);
                }

                secondEpisode.gameState.currentInfo.episodeTypes.push(newEpisode);
                const finalGameState = new GameState(secondEpisode.gameState);
                finalGameState.split = [];

                return new Episode({
                    gameState: finalGameState,
                    initialGamestate: firstEpisode.initialGameState,
                    scenes: firstEpisode.scenes.concat(secondEpisode.scenes),
                    type: {
                        ...dynamicEpisodeType,
                        advancesWeek: oldEpisode.advancesWeek || newEpisode.advancesWeek,
                        generate: mergedGenerate,
                    },
                });
            };
            episodes[episodes.length - 1] = {
                ...dynamicEpisodeType,
                generate: mergedGenerate,
            };
        }
    }
    const result: EpisodeLibrary = {
        0: episodes,
    };
    return result;
}

export function generateTwinTwist(gameState: GameState): [GameState, Scene | null] {
    let newGameState = new MutableGameState(gameState);
    const pendingTwins = nonEvictedHouseguests(newGameState).filter((c) => {
        const secretTwin = c.secretTwin;
        return (
            secretTwin.isTwin &&
            !secretTwin.isPrimaryTwin &&
            !secretTwin.twinEntryCancelled &&
            newGameState.week >= (secretTwin.twinEntryEpisode ?? 5)
        );
    });

    let scene: Scene | null = null;
    if (pendingTwins.length > 0) {
        [newGameState, scene] = generateTwinTwistScene(newGameState, pendingTwins);
    }

    return [new GameState(newGameState), scene];
}