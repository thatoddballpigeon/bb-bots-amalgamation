import { GameState } from "../../model";
import { Relationships } from "../../utils";
import { ProfileHouseguest, HouseguestPortrait } from "../memoryWall";
import React from "react";

export function houseguestToPortrait(houseguest: ProfileHouseguest, showInfo?: boolean, key?: any, relationships?: Record<number, Relationships>): JSX.Element {
    return <HouseguestPortrait {...houseguest} key={key} detailed={false} showInfo={showInfo} relationships={relationships} />;
}

export function memoryWallPortrait(houseguest: ProfileHouseguest, key?: any, relationships?: Record<number, Relationships>): JSX.Element {
    return <HouseguestPortrait {...houseguest} key={key} detailed={true} showInfo={true} relationships={relationships} />;
}
