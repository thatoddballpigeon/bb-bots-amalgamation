import {
    GameState,
    Houseguest,
    MutableGameState,
} from "../../../model";
import { houseEventBox, Scene } from "./scene";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import React from "react";
import { CenteredBold, Centered } from "../../layout/centered";
import { HorizontalLine } from "../../layout/line";
import { generateHouseEvents } from "../utilities/houseEventFactory";
import { generateAllianceEvents } from "../utilities/allianceEventFactory";
import { generatePawnQueenEvents } from "../../../utils/ai/pawnQueen";
import { BBVanillaOptions } from "../bigBrotherEpisode";

export interface HouseEventsSceneOptions {
    phase?: string;
}

let key = 0;
export function generateHouseEventsScene(
    initialGameState: GameState,
    splitIndex: number | null | undefined,
    povWinners: Houseguest[],
    hohWinners: Houseguest[],
    nominees: Houseguest[],
    options: HouseEventsSceneOptions
): [GameState, Scene] {
    const newGameState = new MutableGameState(initialGameState);

    const houseEvents: JSX.Element[] = [];
    const blocks = generateHouseEvents(splitIndex, newGameState, povWinners, hohWinners, nominees, options);
    for (const block of blocks) {
        houseEvents.push(
            <React.Fragment key={block.time}>
                <CenteredBold style={{ fontSize: "20px" }}>
                    {block.time.toUpperCase()}
                </CenteredBold>
                <HorizontalLine />
            </React.Fragment>
        );

        for (const event of block.events) {
            const component = houseEventBox(event);
            if (component) houseEvents.push(component);
        }
    }

    const allianceEvents = generateAllianceEvents(splitIndex, newGameState);
    let pawnQueenEvents;
    if (options.phase && options.phase === "preVetoCeremony") pawnQueenEvents = generatePawnQueenEvents(splitIndex, newGameState);

    const scene = new Scene({
        title: "House Events",
        gameState: initialGameState,
        content: (
            <div key={key++} className="is-multiline is-centered">
                <Centered>Let's check up on our houseguests.</Centered>
                <HorizontalLine />
                {houseEvents}
                {allianceEvents}
                {pawnQueenEvents}
                <NextEpisodeButton />
            </div>
        ),
    });
    return [new GameState(newGameState), scene];
}

export function pushHouseEvents(
    gameState: GameState,
    scenes: Scene[],
    hohWinners: Houseguest[],
    nominees: Houseguest[],
    options?: BBVanillaOptions,
    eventOptions: HouseEventsSceneOptions = {}
) {
    let nextState = gameState, scene: Scene;
    if (!options?.doubleEviction) {
        [nextState, scene] = generateHouseEventsScene(
            gameState,
            options?.splitIndex,
            [],
            hohWinners,
            nominees,
            eventOptions
        );
        scenes.push(scene);
    }
    return nextState;
}