import React from "react";
import { GameState, getHouseguestById, Houseguest, MutableGameState, nonEvictedHouseguests } from "../../../model";
import { listNames } from "../../../utils/listStrings";
import { Centered, CenteredBold } from "../../layout/centered";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import { Portraits } from "../../playerPortrait/portraits";
import { Scene } from "./scene";
import { isWellDefined } from "../../../utils";
import { OverlayBox } from "../../layout/box";

export function generateTwinTwistScene(
    initialGameState: GameState,
    twins: Houseguest[],
): [GameState, Scene | null] {
    let newGameState = new MutableGameState(initialGameState);
    const houseguests = nonEvictedHouseguests(newGameState)
    const reactors = houseguests.filter(hg => !hg.isHidden);
    const results = twins.map(twin => {
        const player = getHouseguestById(newGameState, twin.id);
        const secretTwin = player.secretTwin;
        const primary = houseguests.find(p => p.id === secretTwin.twinPartner);
        if (primary && !primary.isEvicted) {
            player.isHidden = false;
            primary.secretTwin.twinEntryCancelled = true;
            secretTwin.twinEntryCancelled = true;
            if (!newGameState.relationships[twin.id]) newGameState.relationships[twin.id] = {};
            if (!newGameState.relationships[primary.id]) newGameState.relationships[primary.id] = {};
            newGameState.relationships[twin.id][primary.id] = { strength: 100, momentum: 0, locked: true, baseAffinity: 1 };
            newGameState.relationships[primary.id][twin.id] = { strength: 100, momentum: 0, locked: true, baseAffinity: 1 };
            return { twin: player, primary, entered: true };
        } else {
            return null;
        }
    }).filter(isWellDefined);

    // todo: ADD... fucking. reactions. i think. like... betrayal/shock/anger, or fake surprise, complete neutrality

    const scene = results.length === 0 ? null : new Scene({
        title: "Twin Twist",
        gameState: initialGameState,
        content: (
            <div className="is-multiline is-centered">
                <Centered>Houseguests, please return to the living room.</Centered>
                <Portraits centered={true} houseguests={reactors} />
                <OverlayBox style={{ padding: "18px 20px", margin: "16px 0" }}>
                    <div className="has-text-centered mb-2">
                        <span className="tag is-warning is-medium has-text-weight-bold">
                            TWIST REVEAL
                        </span>
                    </div>

                    <Centered>
                        {results.length > 1
                            ? "Some of your fellow houseguests have not been playing alone. In fact, they have"
                            : "One of your fellow houseguests has not been playing alone. In fact, they have"}{" "}
                        been swapping places with an identical twin this entire time.
                    </Centered>

                    <div className="my-3">
                        <CenteredBold>
                            {listNames(results.map((r) => r.twin.preferredName(newGameState)))}, please step out into the
                            Big Brother household.
                        </CenteredBold>
                    </div>
                    <div
                        style={{
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "center",
                            gap: "16px",
                            marginTop: "12px",
                        }}
                    >
                        {results.map((r) => (
                            <div
                                key={r.twin.id}
                                style={{
                                    padding: "10px 14px",
                                    borderRadius: "6px",
                                    background: "rgba(127, 127, 127, 0.08)",
                                    textAlign: "center",
                                }}
                            >
                                <Portraits centered houseguests={[r.twin, "➡️", r.primary!]} />
                                <div className="is-size-7 has-text-weight-semibold mt-1">
                                    {r.twin.preferredName(newGameState)} joins {r.primary!.preferredName(newGameState)}
                                </div>
                            </div>
                        ))}
                    </div>
                </OverlayBox>
                <NextEpisodeButton />
            </div>
        ),
    });
    return [new GameState(newGameState), scene];
}