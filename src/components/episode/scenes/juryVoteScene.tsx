import { GameState, getJurors, nonEvictedHouseguests, MutableGameState, Houseguest, getHouseguestById } from "../../../model";
import { Scene } from "./scene";
import { Portrait, Portraits } from "../../playerPortrait/portraits";
import React from "react";
import { ProfileHouseguest } from "../../memoryWall";
import { CenteredBold } from "../../layout/centered";
import { OverlayBox } from "../../layout/box";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import { NormalVote } from "../../../model/logging/voteType";
import { generateJuryReason, noiseScale } from "../../../utils";
import { jurorMode } from "./jury/jury";
import { listVotes } from "../../../utils/listStrings";

interface JuryVoteGroup {
    target: number;
    voters: Houseguest[];
    reasons: string[];
}

interface FinalistStats { 
    hohWins: number; povWins: number; bbSaves: number; duelWins: number; buybackWins: number; botbWins: number;
    timesNom: number; votesAgainst: number; compsParticipated: number; compWins: number; totalCompWins: number;
    winRate: number;
}
export function juryVoteScene(initialGameState: GameState): [GameState, Scene] {
    const newGameState = new MutableGameState(initialGameState);
    const jurors: Houseguest[] = getJurors(newGameState);
    const finalists: Houseguest[] = nonEvictedHouseguests(newGameState);
    const tally: Record<number, number> = {};
    finalists.forEach(f => { tally[f.id] = 0; });
    const modeWeights = {
        bitter:   { relWeight: 4.5, resumeWeight: 0.6, grudgeWeight: 3.5 },
        respect:  { relWeight: 1.5, resumeWeight: 2.0, grudgeWeight: 2.0 },
        balanced: { relWeight: 2.5, resumeWeight: 1.2, grudgeWeight: 2.0 },
    };

    const finalistStats: Record<number, FinalistStats> = {};
    finalists.forEach(f => { finalistStats[f.id] = setFinalistStats(newGameState, f); });
    // Shared speech-impact normalizer so the IP speech and NPC answers sit on ONE 0..1 scale and
    // neither side auto-maxes: impact 3 -> 1.0, 0 -> 0.5, <= -3 -> 0.
    const _spNorm = (imp: number) => Math.max(0, Math.min(1, (imp + 3) / 6));
    const votes = jurors.map(j => {
        const jSm = getHouseguestById(newGameState, j.id);
        const mode = jurorMode(j);

        const { relWeight, grudgeWeight } = modeWeights[mode as keyof typeof modeWeights];
        const jurorQ = null //(ep._finaleJuryQuestions || []).find(q => q.juror?.id === j.id);

        const scores = finalists.map(f => {
            const fSm = getHouseguestById(newGameState, f.id);

            // --- 50% RELATIONSHIP ---
            const rawRel = jSm.relationshipWith(newGameState, f); // -100 to +100
            const relNorm = (rawRel + 100) / 200; // 0 to 1

            // --- 25% ALLIANCE LOYALTY ---
            const sharedAlliances = (newGameState.alliances.filter(al =>
                al.members.includes(j.id) && al.members.includes(f.id)
            ));
            let allianceNorm = 0.5; // neutral if no shared alliance
            if (sharedAlliances.length) {
                let alScore = 0.55; // slight positive for having been allied
                const strongest = sharedAlliances.reduce((best, al) => al.strength > best.strength ? al : best, sharedAlliances[0]);
                if (strongest.strength >= 7) alScore += 0.15;
                if (strongest.strength >= 9) alScore += 0.10;
                // Betrayal: finalist nominated juror while allied
                const betrayed = sharedAlliances.some(al => {
                    const alFormedIdx = al.weekFormed ?? 0;
                    return jSm.nominee.nominatedBy.some(e =>
                        e?.nominatorId === f.id && (e?.episodeIndex ?? 0) >= alFormedIdx
                    );
                });
                if (betrayed) alScore -= 0.40;
                allianceNorm = Math.max(0, Math.min(1, alScore));
            }

            // --- SPEECH / JURY QUESTION PERFORMANCE ---
            // IP finale speech applies to all jurors when IP is finalist. Both the IP speech impact
            // and the NPC answer impact go through the SAME normalizer (_spNorm) so a strong human
            // speech can actually beat an NPC rather than NPCs auto-maxing on stat alone.
            const speechNorm = /* (jurorQ && jurorQ.targetId === f.id && jurorQ.response) ? _spNorm(jurorQ.response.juryImpact)
                    : */0.5; // neutral if juror didn't question this finalist

            // --- RESUME ---
            // Reward carrying the game: competition wins, duel comebacks, surviving the block under
            // fire (capped at 3), OR never being nominated at all (controlled the game from safety).
            // Canonical stats (the seasonMemory counters drifted); ~6 raw maxes it out.
            const fStats = finalistStats[f.id];
            const blockCred = fStats.timesNom === 0 ? 1.0 : Math.min(3, fStats.timesNom) * 0.4;
            const resumeRaw = fStats.totalCompWins + fStats.duelWins + blockCred;
            const resumeNorm = Math.min(1, resumeRaw / 6);

            // Core score: 38% relationship / 17% alliance / 20% speech / 25% resume, scaled to ~0-10.
            // Resume weight raised (and broadened) so a player who carried the game is rewarded for it.
            const coreScore = (0.38 * relNorm + 0.17 * allianceNorm + 0.20 * speechNorm + 0.25 * resumeNorm) * 10;

            // Small modifiers as tiebreakers (mode-flavored, much smaller than core)
            const timesNom = fSm?.nominations;
            const survival = timesNom * 0.12;
            const cleanGame = timesNom === 0 ? ({ bitter: 0.2, respect: 0.4, balanced: 0.3 }[mode as keyof typeof modeWeights]) : 0;
            // Grudge for direct nominations, capped at 2. Nominating a juror already tanks the 45%
            // relationship term; without a cap a finalist who kept renominating the same juror got
            // punished without bound on top of that. The cap keeps the signal but stops the spiral.
            const timesNomByFinalist = jSm.nominee.nominatedBy.filter(e => e?.nominatorId === f.id).length;
            const nomCountForGrudge = Math.min(2, timesNomByFinalist);
            const timesVotedAgainst = /* mode === 'bitter' ? (jSm?.votedAgainst || []).filter(e => e.voterId === f.id).length :*/ 0;
            const nomGrudge = nomCountForGrudge * -grudgeWeight * 0.15;
            const voteGrudge = timesVotedAgainst * -0.2;
            const bigMoves = /* (fSm?.bigMoves || []).length * */ 0.15;
            const noise = (Math.random() - 0.5) * 2 * noiseScale(j.traits) * 0.3;

            // Jury Boost / Jury Debuff (Task outcomes) bank a small standing here. Not shown anywhere.
            const juryMod = /* fSm?.juryMod ||*/ 0;
            const score = coreScore + survival + cleanGame + nomGrudge + voteGrudge + bigMoves + juryMod + noise;

            return { f, score, relScore: rawRel * relWeight, resumeNorm, nomGrudge };
        });

        scores.sort((a, b) => b.score - a.score);
        const chosen = scores[0];
        const target = chosen.f;
        tally[target.id] = (tally[target.id] || 0) + 1;
        newGameState.currentLog.votes[j.id] = new NormalVote(target.id);

        // Normalize scores back to base scale for threshold comparisons
        const rawRel = chosen.relScore / relWeight;
        const resumeN = chosen.resumeNorm; // 0-1
        let reason;
        if (mode === 'bitter' && rawRel >= 8) reason = 'personal';
        else if (mode === 'respect' && resumeN >= 0.5) reason = 'resume';
        else if (chosen.nomGrudge <= -0.6) reason = 'grudge';
        else if (rawRel >= 9) reason = 'personal';
        else if (resumeN >= 0.6) reason = 'resume';
        else if (rawRel < -3) reason = 'reluctant';
        else reason = 'strategic';

        return { juror: j, targetId: target.id, quote: generateJuryReason(newGameState, j, target, reason, mode) };
    });

    const groupedVotes = Object.values(
        votes.reduce<Record<number, JuryVoteGroup>>((acc, current) => {
            const targetId = current.targetId;
            if (!acc[targetId]) {
                acc[targetId] = {
                    target: current.targetId,
                    voters: [],
                    reasons: []
                };
            }
            acc[targetId].voters.push(current.juror);
            acc[targetId].reasons.push(current.quote);
            return acc;
        }, {})
    );

    const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    const winner = parseInt(sorted[0][0]);
    const runnerUp = parseInt(sorted[1][0]);

    newGameState.currentLog.winner = winner;
    newGameState.currentLog.runnerUp = runnerUp;
    const winnerHg = getHouseguestById(newGameState, winner);

    const isUnanimous = sorted[0][1] > 0 && sorted[1][1] === 0;
    const voteCountText = isUnanimous
        ? "By a unanimous vote..."
        : `By a vote of ${listVotes(sorted.map((sort) => `${sort[1]}`))}...`;

    const scene = new Scene({
        title: "Jury Votes",
        gameState: newGameState,
        content: (
            <div>
                <Portraits houseguests={finalists} centered={true} />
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
                <Portrait houseguest={winnerHg} centered={true} />
                <CenteredBold>{`Congratulations, ${winnerHg.preferredName(newGameState)}... you are the winner of Big Brother!`}</CenteredBold>
                <NextEpisodeButton />
            </div>
        ),
    });
    return [new GameState(newGameState), scene];
}

function setFinalistStats(gameState: GameState, c: Houseguest): FinalistStats {
    const cId = c.id;
    const regularEps = gameState.log;
    let hohWins = 0, povWins = 0, bbSaves = 0, duelWins = 0, buybackWins = 0, botbWins = 0;
    let timesNom = 0, votesAgainst = 0, compsParticipated = 0, compWins = 0;
    /*
    const _slotFinalNoms = slot => {
        if (!slot) return [];
        if (slot._secretVetoCeremonies2?.length) {
            for (let i = slot._secretVetoCeremonies2.length - 1; i >= 0; i--) {
                if (slot._secretVetoCeremonies2[i]?.finalNominees?.length) return slot._secretVetoCeremonies2[i].finalNominees;
            }
        }
        if (slot._bvCeremony2?.finalNominees?.length) return slot._bvCeremony2.finalNominees;
        if (slot._vetoCeremony2?.finalNominees?.length) return slot._vetoCeremony2.finalNominees;
        const data = slot._nominations2;
        return data ? (data.nominees || []).map(n => n.contestant || n) : [];
    };
    const _finalNoms = ep => {
        if (ep.splitAssign && Array.isArray(ep._splitData)) return ep._splitData.flatMap(_slotFinalNoms);
        if (ep._bvCeremony?.finalNominees?.length) return ep._bvCeremony.finalNominees;
        if (ep._vetoCeremony?.finalNominees?.length) return ep._vetoCeremony.finalNominees;
        const data = ep._nominations;
        return data ? (data.nominees || []).map(n => n.contestant || n) : [];
    };
    const _origNoms = ep => {
        if (ep.splitAssign && Array.isArray(ep._splitData)) {
            return ep._splitData.flatMap(slot => slot?._nominations2 ? (slot._nominations2.nominees || []).map(n => n.contestant || n) : []);
        }
        const data = ep._nominations;
        if (!data) return [];
        if (ep.battleOfBlock && (data.botbNomSet1 || data.botbNomSet2)) {
            return [...(data.botbNomSet1 || []).map(n => n.contestant || n), ...(data.botbNomSet2 || []).map(n => n.contestant || n)];
        }
        return (data.nominees || []).map(n => n.contestant || n);
    };
    regularEps.forEach(ep => {
        _hhCycleComps(c, ep).forEach(co => {
            if (co.status === 'Win' || co.status === 'Loss') compsParticipated++;
            if (co.status === 'Win') {
                compWins++;
                if (co.type === 'HOH')                                   hohWins++;
                else if (co.type === 'Veto' || co.type === 'Boomerang Veto') povWins++;
                else if (co.type === 'Blockbuster')                      bbSaves++;
                else if (co.type === 'Duel')                             duelWins++;
                else if (co.type === 'Buyback')                          buybackWins++;
                else if (co.type === 'BOTB')                             botbWins++;
            }
        });
        const wasSvSaved = (ep._secretVetoCeremonies || []).some(svc => svc.decision === 'use' && svc.savedNominee?.id === cId);
        if (_finalNoms(ep).some(n => (n.id ?? n) === cId) || _origNoms(ep).some(n => (n.id ?? n) === cId) || wasSvSaved) timesNom++;
        const evs = (ep.splitAssign && Array.isArray(ep._splitData))
            ? ep._splitData.map(s => s && s._evictionVotes2).filter(Boolean)
            : [ep._evictionVotes, ep._evictionVotes2].filter(Boolean);
        evs.forEach(ev => (ev.votes || []).forEach(v => { if (v.target?.id === cId) votesAgainst++; }));
    });
    */
    // Every comp win counts (HOH, Veto, Angel, MVP, BOTB, Duel, Buyback, Blockbuster) — not just
    // the enumerated buckets, which silently dropped Angel and MVP wins.
    const totalCompWins = compWins;
    const winRate = compsParticipated > 0 ? Math.round((compWins / compsParticipated) * 100) : 0;
    return { hohWins, povWins, bbSaves, duelWins, buybackWins, botbWins, timesNom, votesAgainst, compsParticipated, compWins, totalCompWins, winRate };
}
