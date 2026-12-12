import React from "react";
import { GameState, HohOptions, PlayerProfile, PovOptions } from "../../model";
import { Portraits } from "../playerPortrait/portraits";
import { Relationships } from "../../utils";
import { Tribe } from "../../model/tribe";
import { TribeContainer } from "./tribeContainer";

export interface MemoryWallProps {
    relationships?: Record<number, Record<number, Relationships>>;
    showAll?: boolean;
    showInfo?: boolean;
    readonly splits: { splitName?: string; houseguests: ProfileHouseguest[] }[];
}

export interface ProfileHouseguest extends PlayerProfile {
    id?: number;
    relationships?: Record<number, Relationships>;
    isEvicted?: boolean;
    isJury?: boolean;
    isHidden?: boolean;
    housePopularity?: number;
    deltaPopularity?: number;
    hoh?: HohOptions;
    pov?: PovOptions;
    nominations?: number;
    tooltip?: string;
    friends?: number;
    enemies?: number;
    targetingMe?: number;
    tribe?: Tribe;
    editable?: boolean;
    ignoreSelected?: boolean;
}

// Fallback palette in case neither splitColor nor a houseguest's tribe color is set
const DEFAULT_SPLIT_COLORS = ["#3273dc", "#ff3860", "#23d160", "#ffdd57", "#b86bff", "#ff851b"];

export function MemoryWall(props: MemoryWallProps): JSX.Element {
    const result: JSX.Element[] = [];
    let key = 0;

    if (props.splits.length === 1) {
        const houseguests = props.splits[0].houseguests.filter(
            (hg) => props.showAll || !hg.isHidden
        );
        if (houseguests.length === 0) return <div key={key++} />;
        return (
            <div
                key={key++}
                style={{
                    margin: "auto",
                    maxWidth: houseguests.length < 26 ? 800 : -1,
                }}
            >
                <Portraits houseguests={houseguests} centered={true} detailed={true} showInfo={props.showInfo} relationships={props.relationships} />
            </div>
        );
    }

    props.splits.forEach((split, index) => {
        const houseguests = split.houseguests.filter(
            (hg) => props.showAll || !hg.isHidden
        );
        if (houseguests.length === 0) return;

        const splitColor =
            houseguests.find((hg) => hg.tribe?.color)?.tribe?.color ??
            DEFAULT_SPLIT_COLORS[index % DEFAULT_SPLIT_COLORS.length];

        result.push(
            <TribeContainer
                key={key++}
                hgs={houseguests}
                tribe={{ name: split.splitName || "", color: splitColor }}
            />
        );
    });

    if (result.length === 0) return <div key={key++} />;

    return (
        <div
            style={{
                margin: "auto",
                maxWidth: -1,
            }}
        >
            <div className="columns is-centered is-multiline">{result}</div>
        </div>
    );
}
