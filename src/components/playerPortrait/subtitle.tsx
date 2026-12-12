import React from "react";
import { isNotWellDefined, isWellDefined, roundTwoDigits } from "../../utils";
import { ProfileHouseguest, PortraitProps, PortraitState } from "../memoryWall";
import { isSomeoneElseSelected, SelectedPlayerData } from "./selectedPortrait";
import {
    RelationshipTypeToSymbol,
    RelationshipType as Relationship,
    classifyRelationship,
} from "../../utils/ai/classifyRelationship";
import { displayMode$, getSelectedPlayer } from "../../subjects/subjects";
import { pregameMode } from "../../model/portraitDisplayMode";

export function generatePowerSubtitle(
    hero: PortraitProps,
    state: PortraitState,
    _: boolean | undefined
): JSX.Element[] {
    let key = 0;
    let subtitle: JSX.Element[] = [];
    key = addCompsLine(hero, subtitle, key);
    if (!hero.isEvicted && state.powerRanking !== undefined) {
        const data = getSelectedPlayer() as SelectedPlayerData | null;
        if (isSomeoneElseSelected(data, hero)) {
            subtitle.push(<div key={key++}>{`WIN ${roundTwoDigits(state.powerRanking!)}%`}</div>);
        } else if (data && data.id === hero.id) {
            subtitle.push(<div key={key++}>I WOULD</div>);
        } else {
            subtitle.push(
                <div key={key++}>{`WIN ${roundTwoDigits(state.powerRanking)}%${hero.targetingMe ? ` | 🎯 ${hero.targetingMe}` : ""
                    }`}</div>
            );
        }
    } else {
        subtitle.push(<br key={key++} style={{ lineHeight: 1 }} />);
    }
    return subtitle;
}

export function generatePopularitySubtitle(
    hero: PortraitProps,
    state: PortraitState,
    detailed: boolean = false
): JSX.Element[] {
    let key = 0;
    let subtitle: JSX.Element[] = [];
    key = addPopularityLine(state, hero, detailed, subtitle, key);
    // competition wins
    key = addCompsLine(hero, subtitle, key);
    ({ subtitle, key } = addFriendEnemyCountTitles(hero, subtitle, key));
    return subtitle;
}

export function generateRelationshipSubtitle(
    props: PortraitProps,
    state: PortraitState,
    detailed: boolean = false
): JSX.Element[] {
    const selectedPlayer = getSelectedPlayer();
    const someoneElseSelected = isSomeoneElseSelected(selectedPlayer, props) && !props.ignoreSelected;

    // Nothing selected, THIS portrait is the selected player, or ignoreSelected is true
    if (!someoneElseSelected || !selectedPlayer || props.isEvicted) {
        return generatePopularitySubtitle(props, state, detailed);
    }

    const { strength = 0, romance = 0 } = state.selectedRelationship ?? {};
    const lines: JSX.Element[] = [
        <div key="rel-strength">Feelings: {Math.round(strength)}%</div>,
    ];

    if (romance > 0) {
        lines.push(<div key="rel-romance">Romance: {Math.round(romance)}%</div>);
    }

    if (detailed) {
        const mutualStrength = state.mutualRelationship?.strength ?? 0;
        lines.push(
            <div key="rel-mutual">
                Mutual: {Math.round(mutualStrength)}%
            </div>
        );
    }

    if (!props.isEvicted && displayMode$.value !== pregameMode) {
        const titles = friendOrEnemyTitle(props, selectedPlayer);
        lines.push(...titles.map((txt, idx) => <div key={`rel-title-${idx}`}>{txt}</div>));
    }

    return lines;
}

function addFriendEnemyCountTitles(hero: PortraitProps, subtitle: JSX.Element[], key: number) {
    if (displayMode$.value === pregameMode) {
        subtitle = subtitle.concat(<br key={key++} />);
        return { subtitle, key };
    }
    if (!hero.isEvicted) {
        const titles = friendEnemyCountTitle(hero);
        subtitle = subtitle.concat(titles.map((txt) => <div key={key++}>{txt}</div>));
    } else {
        subtitle.push(<br key={key++} style={{ lineHeight: 1 }} />);
    }
    return { subtitle, key };
}

function addPopularityLine(
    state: { housePopularity?: number },
    hero: PortraitProps,
    detailed: boolean,
    subtitle: JSX.Element[],
    key: number
) {
    if (displayMode$.value === pregameMode) {
        subtitle.push(<br key={key++} />);
        return key;
    }
    const popularity = state.housePopularity ?? hero.housePopularity;
    if (isNotWellDefined(popularity) || hero.isEvicted) return key;

    const parts = [`${Math.round(popularity)}%`];
    const deltaPop = Math.round(getDeltaPopularity(hero, popularity));

    if (detailed && deltaPop !== 0) {
        const arrow = deltaPop > 0 ? "↑" : "↓";
        parts.push(`| ${arrow} ${Math.abs(deltaPop)}%`);
    }

    subtitle.push(<div key={key}>{parts.join(" ")}</div>);

    return key + 1;
}

function addCompsLine(hero: PortraitProps, subtitle: JSX.Element[], key: number) {
    if (compWins(hero)) {
        subtitle.push(<div key={key++}>{`${compWins(hero)}`}</div>);
    } else {
        subtitle.push(<br key={key++} style={{ lineHeight: 1 }} />);
    }
    return key;
}

function getDeltaPopularity(houseguest: PortraitProps, statePopularity: number) {
    if (houseguest.housePopularity !== statePopularity) {
        return 0;
    }
    return houseguest.deltaPopularity ?? 0;
}

function compWins(houseguest: ProfileHouseguest): string {
    const parts: string[] = [];

    if (houseguest.hoh?.hohWins) {
        parts.push(`♔ ${houseguest.hoh.hohWins}`);
    }
    if (houseguest.pov?.povWins) {
        parts.push(`🛇 ${houseguest.pov.povWins}`);
    }
    if (houseguest.nominations) {
        parts.push(`✘ ${houseguest.nominations}`);
    }

    return parts.join("|");
}

function friendOrEnemyTitle(hero: PortraitProps, villain: SelectedPlayerData): string[] {
    const titles: string[] = [];
    const relationship = hero.relationships?.[villain.id];
    if (relationship) {
        const relation = classifyRelationship(relationship);
        if (relation) titles.push(
            RelationshipTypeToSymbol[relation]
        );
    }
    return titles;
}

function friendEnemyCountTitle(hero: PortraitProps): string[] {
    const friends = hero.friends ?? 0;
    const enemies = hero.enemies ?? 0;
    const parts: string[] = [];

    if (friends > 0) parts.push(`${friends} ${RelationshipTypeToSymbol[Relationship.Friend]}`);
    if (enemies > 0) parts.push(`${enemies} ${RelationshipTypeToSymbol[Relationship.Enemy]}`);
    if (hero.targetingMe) parts.push(`🎯 ${hero.targetingMe}`);

    return parts.length > 0 ? [parts.join(" | ")] : [];
}
