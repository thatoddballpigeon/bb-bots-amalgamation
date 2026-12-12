import React from "react";
import { GameState, getHouseguestById, getJurors, MutableGameState, nonEvictedHouseguests } from "../../../model";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import { Portrait } from "../../playerPortrait/portraits";
import { generateJuryQuestion, generateJuryQuestionResponse } from "./jury/jury";
import { Scene } from "./scene";
import { OverlayBox } from "../../layout/box";
import { Centered, CenteredBold } from "../../layout/centered";

export function juryQuestionsScene(
    initialGameState: GameState
): [GameState, Scene] {
    const newGameState = new MutableGameState(initialGameState);
    const jury = getJurors(newGameState)
    const finalists = nonEvictedHouseguests(newGameState);
    const finalistKeys: Record<number, Set<string>> = {};
    finalists.forEach(f => { finalistKeys[f.id] = new Set<string>(); });
    const total = jury.length;
    const maxPerFinalist = Math.ceil(total / finalists.length);
    const questionCounts: Record<number, number> = {};
    finalists.forEach(f => { questionCounts[f.id] = 0; });

    const juryData = jury.map(j => {
        // Check if any finalist is already at their cap — if so, force the other
        const overCap = finalists.filter(f => questionCounts[f.id] >= maxPerFinalist);
        const forcedTarget = overCap.length === finalists.length - 1
            ? finalists.find(f => !overCap.includes(f)) || null
            : null;
        const qData = generateJuryQuestion(newGameState, j, finalists, finalistKeys, forcedTarget?.id ?? null);
        finalistKeys[qData.targetId]?.add(qData.questionKey);
        questionCounts[qData.targetId] = (questionCounts[qData.targetId] || 0) + 1;
        const target = finalists.find(f => f.id === qData.targetId) || finalists[0];
        const response = generateJuryQuestionResponse(newGameState, j, target, qData.questionKey);
        return { juror: j, finalist: getHouseguestById(newGameState, qData.targetId), ...qData, response };
    });

    const scene = new Scene({
        title: "Jury Questions",
        gameState: newGameState,
        content: (
            <div>
                {juryData.map((jD, idx) => (
                    <OverlayBox key={`${jD.juror.id}-${jD.finalist.id}-${idx}`} className="mb-4">
                        <div className="columns is-mobile is-vcentered mb-2">
                            <div className="column is-narrow has-text-centered">
                                <Portrait centered houseguest={jD.juror} />
                            </div>
                            <div className="column">
                                <div className="box has-background-light">
                                    <p className="is-size-7 has-text-weight-bold mt-1">
                                        {jD.juror.preferredName(newGameState)}
                                    </p>
                                    <span className="tag is-dark is-small">Juror</span>
                                    <p>{jD.text}</p>
                                </div>
                            </div>
                        </div>
                        <div className="columns is-mobile is-vcentered mt-2">
                            <div className="column">
                                <div className="box" style={{ textAlign: "right" }}>
                                    <p className="is-size-7 has-text-weight-bold mt-1">
                                        {jD.finalist.preferredName(newGameState)}
                                    </p>
                                    <span className="tag is-success is-light is-small">Finalist</span>
                                    <p>{jD.response.text}</p>
                                </div>
                            </div>
                            <div className="column is-narrow has-text-centered">
                                <Portrait centered houseguest={jD.finalist} />
                            </div>
                        </div>
                    </OverlayBox>
                ))}
                <NextEpisodeButton />
            </div>
        ),
    });
    return [newGameState, scene];
}