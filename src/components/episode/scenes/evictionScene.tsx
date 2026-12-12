import { GameState, Houseguest, MutableGameState, getHouseguestById, nonEvictedHouseguestsSplit } from "../../../model";
import { Scene } from "./scene";
import _, { shuffle } from "lodash";
import { ProfileHouseguest } from "../../memoryWall";
import { pickNominationTargets, voteTargetScore } from "../../../utils/ai/aiApi";
import { Portraits } from "../../playerPortrait/portraits";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import React from "react";
import { CenteredBold, Centered } from "../../layout/centered";
import { OverlayBox, HouseEventBox } from "../../layout/box";
import { NomineeVote, NormalVote, HoHVote, SaveVote, VoteType } from "../../../model/logging/voteType";
import { evictHouseguest } from "../utilities/evictHouseguest";
import { listNames, listVotes } from "../../../utils/listStrings";
import { getEventBackgroundImage } from "../utilities/houseLocations";
import { getRelationshipStrength, isWellDefined } from "../../../utils";
import { generateEvictionReason, generateSaveReason } from "../../../utils";
import { buildBaseThreatMap, computeVoterAlliancePlan } from "../../../utils/ai/aiUtils";
import { HorizontalLine } from "../../layout/line";

interface VoteGroup {
    target: Houseguest;
    voters: Houseguest[];
    reasons: string[];
}

export interface TieBreaker {
    hg: Houseguest;
    text: string;
    voteType: (id: number) => VoteType;
}

export interface EvictionInformation {
    nominees: Houseguest[];
    votes: { voter: Houseguest; target: Houseguest }[];
    evicted: Houseguest[] | null;
    tiebreaker: Houseguest | null;
    tiebreakerTarget: Houseguest[] | null;
    tally: number[];
}

interface EvictionSceneOptions {
    evictionTitle?: string;
    votingTo: "Save" | "Evict";
    doubleEviction?: boolean;
    tieBreaker?: TieBreaker;
    splitIndex?: number;
    nomineesCanVote?: boolean;
}

export function generateEvictionScene(
    initialGameState: GameState,
    hohWinners: Houseguest[],
    nominees: Houseguest[],
    options: EvictionSceneOptions
): [GameState, Scene] {
    let newGameState = new MutableGameState(initialGameState);
    const splitIndex = options.splitIndex;
    const doubleEviction = !!options.doubleEviction;
    const isEvict = options.votingTo === "Evict";
    nominees = nominees.map((nom) => {
        return getHouseguestById(initialGameState, nom.id);
    });

    const baseThreatMap = buildBaseThreatMap(splitIndex, newGameState);
    const nomineeIds = new Set<number>(nominees.map(c => c.id));

    const voters = nonEvictedHouseguestsSplit(splitIndex, newGameState).filter(hg =>
        !hg.isHidden && !hohWinners.some(hoh => hg.id === hoh.id) && (options.nomineesCanVote || !nominees.some(nom => hg.id === nom.id))
    );
    const votesOfNominees: { [id: number]: string } = {};
    let lastVoter: Houseguest;
    let outOf = 0;
    newGameState.currentLog.votingTo = options.votingTo;

    const votes = voters.map(voter => {
        const isTwin = voter.secretTwin.isTwin || voter.secretTwin.isPrimaryTwin;
        if (isTwin && voter.secretTwin.twinPartner != null) {
            const twinNom = nominees.find(n => n.id === voter.secretTwin.twinPartner);
            if (twinNom) {
                const saveTarget = nominees.find(n => n.id !== voter.secretTwin.twinPartner && n.id !== voter.id);
                if (saveTarget) {
                    lastVoter = voter;
                    outOf++;
                    return { voter, target: saveTarget, ...(isEvict ? generateEvictionReason(newGameState, voter, saveTarget) : generateSaveReason(newGameState, voter, saveTarget)) };
                }
            }
        }
        const baseAlliancePlan = computeVoterAlliancePlan(newGameState, voter, nomineeIds);
        const scored = nominees.filter(c => c.id !== voter.id).map(c => {
            const score = voteTargetScore(splitIndex, newGameState, voter, c, 'eviction', baseThreatMap.get(c.id), baseAlliancePlan);
            return { contestant: c, score };
        });
        scored.sort((a, b) => isEvict ? b.score - a.score : a.score - b.score);
        const target = scored[0]?.contestant;
        if (!target) return null;
        options.nomineesCanVote &&
            nominees.some((nom) => nom.id === voter.id) &&
            (votesOfNominees[voter.id] = getHouseguestById(newGameState, target.id).preferredName(newGameState));
        lastVoter = voter;
        outOf++;
        return { voter, target, ...(isEvict ? generateEvictionReason(newGameState, voter, target) : generateSaveReason(newGameState, voter, target)) };
    }).filter(isWellDefined);

    const shuffled = shuffle(votes);

    const tally: number[] = [];
    nominees.forEach(nom => { tally[nom.id] = 0; });
    shuffled.forEach(v => {
        const target = v.target.id;
        newGameState.currentLog.votes[v.voter.id] = isEvict
            ? new NormalVote(target)
            : new SaveVote(target);
        tally[target]++;
    });

    const sorted = nominees.map(c => ({ contestant: c, votes: tally[c.id] ?? 0 }))
        .sort((a, b) => b.votes - a.votes);

    const currentInfo: EvictionInformation[] = [];
    let chosen = [sorted[0].contestant];
    let tiebreaker: Houseguest | null = null;
    let tiebreakerTarget = null;
    let tieVote = false;

    if (sorted.length) {
        newGameState.currentLog.votesInMajority = tally[chosen[0].id];
        if (sorted.length >= 2 && sorted[1].votes === sorted[0].votes) {
            tieVote = true;
            const tiedNominees = sorted.filter(s => s.votes === sorted[0].votes).map(s => s.contestant);
            const tiedIds = new Set<number>(tiedNominees.map(c => c.id));
            const excludedIds = new Set<number>(newGameState.houseguests.filter(c => !tiedIds.has(c.id)).map(c => c.id))
            tiebreaker = options.tieBreaker?.hg ?? hohWinners[0];
            let result: Houseguest;
            if (options.votingTo === "Save") {
                result = tiedNominees.reduce((best, current) =>
                    getRelationshipStrength(newGameState, tiebreaker!, current) >
                        getRelationshipStrength(newGameState, tiebreaker!, best)
                        ? current
                        : best
                );
            } else {
                result = pickNominationTargets(splitIndex, newGameState, tiebreaker, excludedIds, 1, baseThreatMap)[0]?.contestant;
            }
            chosen = [result];
            newGameState.currentLog.votesInMajority = tally[result.id] + 1;
            newGameState.currentLog.votes[tiebreaker!.id] = options.tieBreaker
                ? options.tieBreaker.voteType(result.id)
                : new HoHVote(result.id);
        }
        tiebreakerTarget = chosen;
    }

    newGameState.currentLog.outOf = outOf;
    if (outOf === 1) newGameState.currentLog.soleVoter = getHouseguestById(newGameState, lastVoter!!.id).preferredName(newGameState);
    else if (outOf === 0) newGameState.currentLog.soleVoter = getHouseguestById(newGameState, hohWinners[0].id).preferredName(newGameState);

    if (!newGameState.currentInfo.evictInfo) newGameState.currentInfo.evictInfo = [];
    newGameState.currentInfo.evictInfo.push(...currentInfo);

    const chosenIds = new Set<number>(chosen.map(c => c.id));
    const evictees = nominees.filter(nom => chosenIds.has(nom.id) === isEvict);
    const evicteesSet = new Set<number>(evictees.map(c => c.id));

    const HoH = hohWinners.length > 1 ? "Heads of Household" : "Head of Household";
    const nomNames = listNames(nominees.map((hg) => getHouseguestById(newGameState, hg.id).preferredName(newGameState)));
    const hohNames = listNames(hohWinners.map((hg) => getHouseguestById(newGameState, hg.id).preferredName(newGameState)));

    const introText = hohWinners.length > 0
        ? `${hohNames}, as current ${HoH}, you are not allowed to vote.`
        : "";
    const nomVoteText = !options.nomineesCanVote
        ? hohWinners.length === 0
            ? `${nomNames}, as nominees, you are not allowed to vote.`
            : `Neither are the ${nominees.length} nominees.`
        : "";

    const isUnanimous = sorted[0]?.votes > 0 && (sorted[1]?.votes ?? 0) === 0;
    const voteCountText = isUnanimous
        ? "By a unanimous vote..."
        : `By a vote of ${listVotes(sorted.map((sort) => `${sort.votes}`))}...`;

    const compWinner = options.tieBreaker ? options.tieBreaker.text : "current Head of Household";
    const soleVoteText = tiebreaker
        ? `${getHouseguestById(newGameState, tiebreaker.id).preferredName(newGameState)}, as ${compWinner}, you must cast the sole vote to ${options.votingTo.toLowerCase()}.`
        : "";

    for (const { id } of hohWinners) {
        const h = getHouseguestById(newGameState, id).hoh;
        h.isHoH = false;
        h.nominated = [];
    }

    for (const { id } of nominees) {
        newGameState.currentLog.votes[id] = new NomineeVote(evicteesSet.has(id), options.nomineesCanVote ? votesOfNominees[id] : undefined);
        const hg = getHouseguestById(newGameState, id);
        hg.nominee.isNominated = false;
    }

    for (const evictee of evictees) {
        newGameState = evictHouseguest(newGameState, evictee.id);
        evictee.isJury = getHouseguestById(newGameState, evictee.id).isJury;
    }

    const groupedVotes = Object.values(
        votes.reduce<Record<number, VoteGroup>>((acc, current) => {
            const targetId = current.target.id;
            if (!acc[targetId]) {
                acc[targetId] = {
                    target: current.target,
                    voters: [],
                    reasons: []
                };
            }
            acc[targetId].voters.push(current.voter);
            acc[targetId].reasons.push(current.quote)
            return acc;
        }, {})
    );

    if (sorted.length) currentInfo.push({ nominees, votes: shuffled, tally, evicted: evictees, tiebreaker, tiebreakerTarget });
    else currentInfo.push({ nominees, votes: [], tally, evicted: null, tiebreaker: null, tiebreakerTarget: null });

    const scene = new Scene({
        title: options.evictionTitle || (doubleEviction ? "Double Eviction" : "Live Eviction"),
        gameState: initialGameState,
        content: (
            <div>
                <Centered>{nomNames} each give brief final speeches about why they should stay.</Centered>
                {nominees.map((nom) => {
                    const hg = getHouseguestById(initialGameState, nom.id);
                    return (
                        <HouseEventBox
                            key={`speech-${nom.id}`}
                            houseguests={[hg]}
                            text="Please keep me!"
                        />
                    );
                })}
                <HorizontalLine />
                <CenteredBold>It is now time for the live voting to begin.</CenteredBold>
                <Portraits houseguests={[...hohWinners]} centered={true} />
                <Centered>{introText} {nomVoteText}</Centered>
                <CenteredBold>{voteCountText}</CenteredBold>
                <div className="columns is-centered">
                    {groupedVotes.map((voters, i) => (
                        <OverlayBox className="column" key={`voters-${i}`}>
                            <Portraits houseguests={voters.voters.map((voter, index) => {
                                const hg: ProfileHouseguest = { ...getHouseguestById(initialGameState, voter.id) };
                                hg.tooltip = voters.reasons[index];
                                return hg;
                            })} centered={true} />
                        </OverlayBox>
                    ))}
                </div>
                {(tieVote && tiebreaker && tiebreakerTarget) && (
                    <div>
                        <CenteredBold> We have a tie.</CenteredBold>
                        <Centered>{soleVoteText}</Centered>
                        <Portraits houseguests={[tiebreaker]} centered={true} />
                        <CenteredBold>
                            I vote to {options.votingTo.toLowerCase()}
                            {` ${listNames(
                                tiebreakerTarget.map(hg => getHouseguestById(newGameState, hg.id).preferredName(newGameState))
                            )}.`}
                        </CenteredBold>
                    </div>
                )}
                {options.votingTo === "Save" && (
                    <CenteredBold>{`${listNames(
                        nominees.filter(nom => !evicteesSet.has(nom.id)).map(hg => getHouseguestById(newGameState, hg.id).preferredName(newGameState))
                    )}... you are safe.`}</CenteredBold>
                )}
                <Portraits
                    centered
                    houseguests={nominees.map((_hg) => {
                        const hg: ProfileHouseguest = { ...getHouseguestById(initialGameState, _hg.id) };
                        if (evicteesSet.has(_hg.id)) hg.isEvicted = true;
                        return hg;
                    })}
                />
                <Centered>
                    {options.votingTo === "Save" ? "That means " : ""}{listNames(
                        evictees.map(hg => getHouseguestById(initialGameState, hg.id).preferredName(initialGameState))
                    )}... you have been evicted from the Big Brother House.
                </Centered>
                {evictees.map((evictee) => (
                    <HouseEventBox
                        imageURL={getEventBackgroundImage("Living Room")}
                        houseguests={evictee}
                        text="They leave without much fanfare."
                    />
                ))}
                <NextEpisodeButton />
            </div>
        ),
    });

    return [newGameState, scene];
}
