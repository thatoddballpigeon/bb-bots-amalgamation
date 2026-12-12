import React from "react";
import { GameState, Houseguest } from "../../../model";
import { HouseEventBox } from "../../layout/box";
import { getEventBackgroundImage } from "./houseLocations";

export function getNomineePleas(
    nominees: Houseguest[],
    pov: Houseguest,
    gameState: GameState,
    rng: () => number = Math.random
): JSX.Element[] {
    return nominees
        .map(nom => {
            return (
                <HouseEventBox
                    imageURL={getEventBackgroundImage("Living Room")}
                    houseguests={nom}
                    text={"HEEEELP. HELP MEEEE"}
                />
            );
        })
}
