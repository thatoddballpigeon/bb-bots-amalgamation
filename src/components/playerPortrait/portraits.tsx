import React from "react";
import { ProfileHouseguest } from "../memoryWall";
import { houseguestToPortrait, memoryWallPortrait } from "./houseguestToPortrait";
import { Tooltip } from "../tooltip/tooltip";
import { GameState } from "../../model";
import { Relationships } from "../../utils";

let key = -1;

function PortraitWrapper(props: { centered?: boolean; children: any }): JSX.Element {
    return (
        <div
            key={key++}
            className={`columns is-gapless is-mobile is-multiline ${props.centered ? "is-centered" : ""}`}
        >
            {props.children}
        </div>
    );
}

export function Portrait(props: { houseguest: ProfileHouseguest; centered?: boolean; gameState?: GameState }): JSX.Element {
    const result = (
        <PortraitWrapper centered={props.centered}>{houseguestToPortrait(props.houseguest)}</PortraitWrapper>
    );
    if (props.houseguest.tooltip) {
        return (
            <PortraitWrapper centered={props.centered}>
                <Tooltip text={props.houseguest.tooltip}>{houseguestToPortrait(props.houseguest)}</Tooltip>
            </PortraitWrapper>
        );
    }
    return result;
}

export function Portraits(props: {
    houseguests: (ProfileHouseguest | "⬅️" | "➡️" | "⬇️")[];
    relationships?: Record<number, Record<number, Relationships>>,
    showInfo?: boolean;
    centered?: boolean;
    detailed?: boolean;
}): JSX.Element {
    const rows: JSX.Element[] = [];
    const houseguestList = Array.isArray(props.houseguests)
        ? props.houseguests
        : props.houseguests
            ? [props.houseguests]
            : [];

    if (!houseguestList || houseguestList.length === 0) {
        return <div />;
    }
    houseguestList.forEach((houseguest: ProfileHouseguest | "⬅️" | "➡️" | "⬇️", index) => {
        if (!houseguest) return;
        let result;
        const isArrow = houseguest === "⬅️" || houseguest === "➡️" || houseguest === "⬇️"
        const stableKey = isArrow ? `arrow-${index}` : (houseguest.id ?? index);

        if (isArrow) {
            result = (
                <div
                    key={stableKey}
                    style={{ display: "flex", justifyContent: "center", alignItems: "center" }}
                    className="column is-narrow"
                >
                    <p>{houseguest}</p>
                </div>
            );
        } else {
            const relationships = houseguest.id != null ? props.relationships?.[houseguest.id] : undefined
            if (props.detailed) {
                result = memoryWallPortrait(houseguest, stableKey, relationships);
            } else {
                result = houseguestToPortrait(houseguest, props.showInfo, stableKey, relationships);
            }
        }
        if (!isArrow && houseguest.tooltip !== undefined) {
            result = (
                <Tooltip key={`tooltip-${stableKey}`} text={houseguest.tooltip}>
                    {result}
                </Tooltip>
            );
        }
        rows.push(result);
    });
    return (
        <div className={`columns is-gapless is-mobile is-multiline ${props.centered && "is-centered"}`}>
            {rows}
        </div>
    );
}
