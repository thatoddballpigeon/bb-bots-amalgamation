import React from "react";
import styled from "styled-components";
import { EpisodeLog } from "../../model/logging/episodeLog";
import { CenteredBold, Centered, CenteredItallic } from "../layout/centered";
import { GameState, getHouseguestById } from "../../model";
import { VoteType, WinnerVote, RunnerUpVote } from "../../model/logging/voteType";
import { FullscreenButton } from "../mainPage/fullscreenButton";
import { ColorTheme } from "../../theme/theme";

export const PaddedCell = styled.td`
    padding: 0.1em 0.4em;
`;

export const EndgameTableCell = styled(PaddedCell)`
    border: 1px solid ${({ theme }: { theme: ColorTheme }) => theme.tableCellBorder};
`;

export const HatchedCell = styled(EndgameTableCell)`
    background-image: linear-gradient(
        145deg,
        #363537 25%,
        #2e2e2e 25%,
        #2e2e2e 50%,
        #363537 50%,
        #363537 75%,
        #2e2e2e 75%,
        #2e2e2e 100%
    );
    background-size: 69.74px 48.83px;
`;

const EndgameTable = styled.table`
    border: 1px solid ${({ theme }: { theme: ColorTheme }) => theme.tableCellBorder};
    border-collapse: collapse;
`;

const GrayCell = styled(EndgameTableCell)`
    background-color: ${({ theme }: { theme: ColorTheme }) => theme.grayCell};
`;

export const SaveCell = styled(EndgameTableCell)`
    background-color: ${({ theme }: { theme: ColorTheme }) => theme.saveCell};
`;

export const NotEligibleCell = styled(EndgameTableCell)`
    background-color: #7d7d7d;
`;

const White = styled(EndgameTableCell)`
    background-color: ${({ theme }: { theme: ColorTheme }) => theme.lightGrayCell};
`;

const Evicted = styled(EndgameTableCell)`
    background-color: ${({ theme }: { theme: ColorTheme }) => theme.evictedCell};
`;

export const WinnerCell = styled(EndgameTableCell)`
    background-color: ${({ theme }: { theme: ColorTheme }) => theme.winnerCell};
`;

export const RunnerUpCell = styled(EndgameTableCell)`
    background-color: ${({ theme }: { theme: ColorTheme }) => theme.runnerUpCell};
`;

export const NomineeCell = styled(EndgameTableCell)`
    background-color: ${({ theme }: { theme: ColorTheme }) => theme.nomineeCell};
`;

export const HohCell = styled(EndgameTableCell)`
    background-color: ${({ theme }: { theme: ColorTheme }) => theme.hohCell};
`;
export const PoVCell = styled(EndgameTableCell)`
    background-color: #78773f;
`;

const BlackRow = styled.tr`
    height: 0.4em;
    background-color: #000000;
`;
let anotherKey = 0;
export function generateVotingTable(gameState: GameState): JSX.Element {
    const masterLog: EpisodeLog[][] = gameState.log;
    const houseguestCells: JSX.Element[][] = [];
    gameState.houseguests.forEach((hg, i) => {
        houseguestCells[hg.id] = [
            <GrayCell key={`hg-name---${i}`}>
                <CenteredBold noMargin={true}>{hg.preferredName(gameState, true)}</CenteredBold>
            </GrayCell>,
        ];
    });
    const hiddenOrder: number[] = [];
    const evictionOrder: [number, number][] = [];
    const topRowCells: JSX.Element[] = [];
    const preVetoCells: JSX.Element[] = [];
    const vetoCells: JSX.Element[] = [];
    const postVetoCells: JSX.Element[] = [];
    const evictedCells: JSX.Element[] = [];
    const winnerCells: JSX.Element[] = [];
    masterLog.forEach((logs: EpisodeLog[] | undefined, week) => {
        // multiple entries (ie. a double eviction) will all share the same toprow
        generateTopRow(
            logs ? logs[0] : undefined,
            week,
            topRowCells,
            masterLog.length - 1,
            logs ? logs.length : -1 // -1 doesn't matter because its unread
        );
        const iterateLogs = logs ? logs : [undefined]; // this is incredibly dank
        let pseudoCount = 0;
        iterateLogs.forEach((log: EpisodeLog | undefined) => {
            // either no log (table headers) or a nonpseudo log
            if (!log || !log.pseudo) {
                generatePreVetoRow(log, week, preVetoCells, gameState, pseudoCount);
                generateVetoRow(log, week, vetoCells, pseudoCount);
                generateEvictedRow(log, week, evictedCells, winnerCells, gameState, pseudoCount);
            }
            if (!log) return;
            log.evicted.forEach((evicted) => evictionOrder.push([evicted, week]));
            if (log.runnerUp !== undefined) evictionOrder.push([log.runnerUp, week]);
            if (log.winner !== undefined) evictionOrder.push([log.winner, week]);
            // add each of the votes to the houseguest cells
            for (const [key, value] of Object.entries(log.votes)) {
                // typescript for .. in loops kinda suck so i need to do a sketchy type conversion
                const id: number = key as unknown as number;
                const vote: VoteType = value;
                houseguestCells[id].push(vote.render(gameState));
            }
            if (log.winner !== undefined && log.runnerUp !== undefined) {
                houseguestCells[log.winner].push(new WinnerVote().render(gameState));
                houseguestCells[log.runnerUp].push(new RunnerUpVote().render(gameState));
                evictedCells.push(
                    <RunnerUpCell key={"runnerUp"}>
                        <CenteredBold noMargin={true}>{getHouseguestById(gameState, log.runnerUp).preferredName(gameState, true)}</CenteredBold>
                        <Centered noMargin={true}>
                            <small>Finalist</small>
                        </Centered>
                    </RunnerUpCell>
                );
                winnerCells.push(
                    <WinnerCell key={"winner"}>
                        <CenteredBold noMargin={true}>{getHouseguestById(gameState, log.winner).preferredName(gameState, true)}</CenteredBold>
                        <Centered noMargin={true}>
                            <small>Winner</small>
                        </Centered>
                    </WinnerCell>
                );
            }
            if (log.pseudo) {
                pseudoCount++;
            } else {
                pseudoCount = 0;
            }
        });
    });
    const hidden = gameState.houseguests.filter(hg => hg.intruder.isIntruder || (hg.secretTwin.isTwin && !hg.secretTwin.isPrimaryTwin));
    hidden.map(hg => hg.id).forEach((hidden) => hiddenOrder.push(hidden));
    preVetoCells.push(
        <White key={`preveto--finale`} rowSpan={3}>
            <CenteredItallic noMargin={true}>(none)</CenteredItallic>
        </White>
    );
    const winnerRow = <tr>{winnerCells}</tr>;
    const topRow = <tr>{topRowCells}</tr>;
    const preVetoRow = <tr>{preVetoCells}</tr>;
    const vetoRow = <tr>{vetoCells}</tr>;
    const postVetoRow = <tr>{postVetoCells}</tr>;

    const houseguestRows: JSX.Element[] = [];
    const evictedRow = <tr>{evictedCells}</tr>;

    // i need to redo this table. AGAIN
    const getEntryWeek = (id: number) => {
        const hg = getHouseguestById(gameState, id);
        const { intruder, secretTwin } = hg;
        if (intruder.isIntruder) return intruder.introWeek;
        if (secretTwin.isTwin || secretTwin.isPrimaryTwin) return (secretTwin.twinEntryEpisode ?? 5);
        return null;
    };
    const getRowColSpan = (cells: React.ReactElement[]): number =>
        cells.reduce((total, cell) => total + (Number(cell?.props?.colSpan) || 1), 0);
    const getPreEntryColSpan = (entryWeek: number): number => {
        if (entryWeek <= 1) return 0;
        return topRowCells
            .slice(0, entryWeek)
            .reduce((sum, cell) => sum + (Number(cell?.props?.colSpan) || 1), 0);
    };

    const evictedIds = new Set<number>(evictionOrder.map(([id]) => id));
    const hiddenIds = new Set<number>(hiddenOrder.filter((id) => !evictedIds.has(id)));

    const allHouseguestIds = new Set<number>([...hiddenIds, ...evictedIds]);
    allHouseguestIds.forEach((id, i) => {
        const hg = getHouseguestById(gameState, id);
        const entryWeek = getEntryWeek(id);
        if (!entryWeek || entryWeek <= 1 || !houseguestCells[id]) return;

        if (hg.intruder.isIntruder) {
            const dynamicColSpan = getPreEntryColSpan(entryWeek);
            if (dynamicColSpan > 0) {
                const notEligible = (
                    <NotEligibleCell colSpan={dynamicColSpan} key={`not-eligible-episode-${id}-${i}`}>
                        <CenteredItallic noMargin={true}>Hidden</CenteredItallic>
                        <CenteredItallic noMargin={true}>
                            <small>(Intruder)</small>
                        </CenteredItallic>
                    </NotEligibleCell>
                );
                houseguestCells[id].splice(1, 0, notEligible);
            }
        } else if (hg.secretTwin.isTwin || hg.secretTwin.isPrimaryTwin) {
            const entryEpisode = hg.secretTwin.twinEntryEpisode ?? 5;
            const isPrimary = hg.secretTwin.isPrimaryTwin;
            let cellIndex = 1;

            for (let ep = 1; ep < entryEpisode; ep++) {
                const epColSpan = Number(topRowCells[ep]?.props?.colSpan) || 1;
                const isSwappedOut = isPrimary ? ep % 2 === 0 : ep % 2 === 1;

                if (isSwappedOut && cellIndex < houseguestCells[id].length) {
                    const swappedCell = (
                        <NotEligibleCell colSpan={epColSpan} key={`swapped-episode-${id}-${ep}`}>
                            <CenteredItallic noMargin={true}>Hidden</CenteredItallic>
                            <CenteredItallic noMargin={true}>
                                <small>(Swapped)</small>
                            </CenteredItallic>
                        </NotEligibleCell>
                    );
                    houseguestCells[id].splice(cellIndex, epColSpan, swappedCell);
                    cellIndex += 1;
                } else {
                    cellIndex += epColSpan;
                }
            }
        }
    });

    let desiredLength = 0;
    [...evictionOrder].reverse().forEach(([id, week], i) => {
        const hg = getHouseguestById(gameState, id);
        if (i === 0) {
            desiredLength = getRowColSpan(houseguestCells[id]);
        }
        if (i > 1) {
            const currentColumns = getRowColSpan(houseguestCells[id]);
            const weekText = i === 2 ? "(Finale)" : `(Episode ${week})`;
            const evictedSpan = desiredLength - currentColumns;

            if (evictedSpan > 0) {
                const evicted = (
                    <Evicted
                        colSpan={evictedSpan}
                        key={`evicted-week-${weekText}-${i}`}
                    >
                        <CenteredItallic noMargin={true}>Evicted</CenteredItallic>
                        <CenteredItallic noMargin={true}>
                            <small>{weekText}</small>
                        </CenteredItallic>
                    </Evicted>
                );

                if (!hg?.isJury) {
                    houseguestCells[id].push(evicted);
                } else {
                    // Insert right before the final jury vote cell
                    houseguestCells[id].splice(-1, 0, evicted);
                }
            }
        }
        houseguestRows.push(
            <tr key={`hgrowevict--${id}--${anotherKey++}`}>
                {houseguestCells[id]}
            </tr>
        );
    });

    // hey if it works it works
    const blackRow = (
        <BlackRow>
            <td colSpan={Number.MAX_SAFE_INTEGER} />
        </BlackRow>
    );
    return (
        <div>
            <FullscreenButton />
            <EndgameTable>
                <tbody>
                    {topRow}
                    {preVetoRow}
                    {vetoRow}
                    {postVetoRow}
                    {blackRow}
                    {houseguestRows}
                    {blackRow}
                    {evictedRow}
                    {winnerRow}
                </tbody>
            </EndgameTable>
        </div>
    );
}

function generateEvictedRow(
    log: EpisodeLog | undefined,
    week: number,
    cells: JSX.Element[],
    winnerCells: JSX.Element[],
    gameState: GameState,
    pseudoCount: number
) {
    if (!log) {
        cells.push(
            <GrayCell key={`evicted${week}--${anotherKey++}`} rowSpan={2}>
                <CenteredBold noMargin={true}>Evicted</CenteredBold>
            </GrayCell>
        );
        return;
    }
    if (log.pseudo) return; // no evicted row for a pseudoepisode

    const saveOrEvict =
        log.soleVoter !== undefined ? "evict" : (log.votingTo && log.votingTo.toLowerCase()) || "evict";

    const colspan = 1 + pseudoCount;

    if (log.customEvicted.length === 0 && log.evicted.length === 0) {
        const noNomsPreVeto = log.nominationsPreVeto.length === 0 && log.strikethroughNominees.length === 0;
        const noVetoWinner = !log.vetoWinner;

        // If Pre-Veto already spanned all 4 rows, do nothing
        if (noNomsPreVeto && noVetoWinner) return;

        // Otherwise, fill Rows 3 & 4 with "(none)" so columns stay aligned
        cells.push(
            <White key={`evicted${week}--${anotherKey++}`} rowSpan={2} colSpan={colspan}>
                <CenteredItallic noMargin={true}>(none)</CenteredItallic>
            </White>
        );
        return;
    }
    // for stuff like safety chain
    if (log.customEvicted.length > 0) {
        const names = log.customEvicted.map((hg) => [
            <b key={`ev-name-${anotherKey++}`}>{getHouseguestById(gameState, hg).preferredName(gameState, true)}</b>,
            <br key={`ev-name-${anotherKey++}`} />,
        ]);

        const content = (
            <NotEligibleCell key={`evicted${week}--${anotherKey++}`} rowSpan={2} colSpan={colspan}>
                <Centered noMargin={true}>
                    {names}
                    <small>{log.customEvictedText}</small>
                </Centered>
            </NotEligibleCell>
        );
        cells.push(content);

        return;
    }

    const rowSpan = log.evicted.length === 1 ? 2 : 1;
    log.evicted.forEach((evicted, i) => {
        const voteTextLine1 =
            log.soleVoter !== undefined
                ? `${log.soleVoter}'s choice`
                : `${log.votingTo === "Save"
                    ? Object.values(log.votes).filter((vote) => vote.id === evicted).length
                    : log.votesInMajority
                } of ${log.outOf} votes`;

        const content = (
            <Evicted key={`evicted${i}--${anotherKey++}`} rowSpan={rowSpan} colSpan={colspan}>
                <Centered noMargin={true}>
                    <b>{getHouseguestById(gameState, evicted).preferredName(gameState, true)}</b>
                    <br />
                    <small>
                        {voteTextLine1} <br />
                        to {saveOrEvict}
                    </small>
                </Centered>
            </Evicted>
        );
        if (i === 0) cells.push(content);
        else winnerCells.push(content);
    });
}

function generateVetoRow(
    log: EpisodeLog | undefined,
    week: number,
    cells: JSX.Element[],
    pseudoCount: number
) {
    const colspan = 1 + pseudoCount;

    if (!log) {
        cells.push(
            <GrayCell key={`veto--${week}-${anotherKey++}`} colSpan={colspan}>
                <CenteredBold noMargin={true}>Veto Winner</CenteredBold>
            </GrayCell>
        );
        return;
    }

    const noNomsPreVeto = log.nominationsPreVeto.length === 0 && log.strikethroughNominees.length === 0;
    const noVetoWinner = log.vetoWinner.length === 0;

    // Pre-Veto already merged into this cell via rowSpan={2} or {4}
    if (noNomsPreVeto && noVetoWinner) return;

    if (noVetoWinner) {
        cells.push(
            <White key={`veto--${week}-${anotherKey++}`} colSpan={colspan}>
                <CenteredItallic noMargin={true}>(none)</CenteredItallic>
            </White>
        );
        return;
    }

    cells.push(
        <White key={`veto--${week}-${anotherKey++}`} colSpan={colspan}>
            <Centered noMargin={true}>
                {log.vetoWinner} {log.vetoEmoji || ""}
            </Centered>
        </White>
    );
}

// javascript is my passion
function interleave<T>(arr: T[], thing: (key: number) => T, key = 0): T[] {
    return arr.flatMap((n) => [n, thing(key++)]).slice(0, -1);
}

function generatePreVetoRow(
    log: EpisodeLog | undefined,
    week: number,
    cells: JSX.Element[],
    gameState: GameState,
    pseudoCount: number
) {
    if (!log) {
        cells.push(
            <GrayCell key={`preveto--${week}-${anotherKey++}`}>
                <CenteredBold noMargin={true}>
                    Nominations
                    <br />
                    <small>(pre-veto)</small>
                </CenteredBold>
            </GrayCell>
        );
        return;
    }
    const noNomsPreVeto = log.nominationsPreVeto.length === 0 && log.strikethroughNominees.length === 0;
    const noVetoWinner = log.vetoWinner.length === 0;
    const hasEviction = log.customEvicted.length > 0 || log.evicted.length > 0;

    const colspan = 1 + pseudoCount;

    if (noNomsPreVeto) {
        let rowSpan = 1;
        if (noVetoWinner && !hasEviction) {
            rowSpan = 4; // Covers Pre-Veto, Veto, Evicted, and Winner rows
        } else if (noVetoWinner) {
            rowSpan = 2; // Covers Pre-Veto and Veto rows (Evicted row still renders!)
        }

        cells.push(
            <White key={`preveto--${week}-${anotherKey++}`} rowSpan={rowSpan} colSpan={colspan}>
                <CenteredItallic noMargin={true}>(none)</CenteredItallic>
            </White>
        );
        return;
    }

    cells.push(
        <White key={`preveto--${week}-${anotherKey++}`} colSpan={colspan}>
            <Centered noMargin={true}>
                {interleave(
                    [
                        ...log.nominationsPreVeto.map((id) =>
                            getHouseguestById(gameState, id).preferredName(gameState, true)
                        ),
                        ...(log.strikethroughNominees || []).map((txt, idx) => (
                            <del key={`strike-${week}-${idx}`}>{txt}</del>
                        )),
                    ] as any,
                    (key) => (
                        <br key={`preveto--br--${week}-${key}`} />
                    ),
                    0
                )}
            </Centered>
        </White>
    );
}

function generateTopRow(
    log: EpisodeLog | undefined,
    week: number,
    cells: JSX.Element[],
    max: number,
    colspan: number
) {
    if (!log) {
        cells.push(<GrayCell key={`toprow--${week}`} />);
        return;
    }
    if (week === max) {
        cells.push(
            <GrayCell key={`toprow--${week}`} colSpan={2}>
                <CenteredBold noMargin={true}>Finale</CenteredBold>
            </GrayCell>
        );
        return;
    }
    cells.push(
        <GrayCell key={`toprow--${week}`} colSpan={colspan}>
            <CenteredBold noMargin={true}>{`Episode ${week}${log.weekEmoji ? ` ${log.weekEmoji}` : ""
                }`}</CenteredBold>
        </GrayCell>
    );
}
