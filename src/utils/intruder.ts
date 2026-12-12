import { shuffle } from "lodash";
import { HouseEvent } from "../components/episode/utilities/houseEvents";
import { GameState, Houseguest, nonEvictedHouseguests, PlayerProfile } from "../model";
import { toggleSecretTwin } from "./secretTwin";
import { pickRandom } from "./utilities";
import { listNames } from "./listStrings";

export interface Intruder {
    isIntruder: boolean;
    introWeek: number;
}

export function toggleIntruder(player: PlayerProfile, checked: boolean): PlayerProfile {
    const updatedIntruder = {
        ...player.intruder,
        isIntruder: checked
    };

    let updatedPlayer: PlayerProfile = {
        ...player,
        intruder: updatedIntruder
    };

    if (checked) {
        if (!updatedIntruder.introWeek) updatedIntruder.introWeek = 2;
        if (player.secretTwin.isTwin) updatedPlayer = toggleSecretTwin(updatedPlayer, false);
    }

    return updatedPlayer;
}

export function buildIntruderEntryScene(
    gameState: GameState,
    enteredHgs: Houseguest[]
): HouseEvent[] {
    const existingHouse = nonEvictedHouseguests(gameState).filter(
        hg => !hg.isHidden && !enteredHgs.some(e => e.id === hg.id)
    );

    const isMultiple = enteredHgs.length > 1;
    const names = listNames(enteredHgs.map(hg => hg.preferredName(gameState)));

    const arrivalStyles = [
        {
            location: "Backyard",
            intro: isMultiple
                ? `While a few houseguests are lounging outside, the backyard door slides open, and ${names} walk in as brand new intruders!`
                : `While some houseguests are lounging outside, the backyard door slides open, and ${names} walks in as a brand new intruder!`,
        },
        {
            location: "Living Room",
            intro: isMultiple
                ? `A sudden chime rings through the house, piquing the interest of those in the living room just as ${names} step through the front door!`
                : `A sudden chime rings through the house, piquing the interest of those in the living room just as ${names} steps through the front door!`,
        },
        {
            location: "Diary Room",
            intro: isMultiple
                ? `${names} slip into the Big Brother house completely unnoticed. Who will spot them first...?`
                : `${names} slips into the Big Brother house completely unnoticed. Who will spot ${enteredHgs[0].pronoun("them")} first...?`,
        },
    ];

    const chosenStyle = pickRandom(arrivalStyles);

    const shuffledHouse = shuffle(existingHouse);
    const reactors = shuffledHouse.slice(0, Math.min(2, shuffledHouse.length));

    const events: HouseEvent[] = [
        {
            category: "intruder",
            portraits: enteredHgs,
            locations: [chosenStyle.location],
            text: chosenStyle.intro,
        },
    ];

    for (const reactor of reactors) {
        const target = pickRandom(enteredHgs);
        const rel = reactor.relationshipWith(gameState, target);

        let reactionText: string;
        if (rel >= 15) {
            reactionText = `${reactor.preferredName(gameState)} immediately greets ${target.preferredName(gameState)} with open arms, happy to see a new face enter the game.`;
        } else if (rel <= -15) {
            reactionText = `${reactor.preferredName(gameState)} looks pretty annoyed by the twist, already viewing ${target.preferredName(gameState)} as a threat to ${reactor.pronoun("their")} game.`;
        } else {
            reactionText = `${reactor.preferredName(gameState)} is caught completely off guard by ${target.preferredName(gameState)}'s arrival and rushes to make a good first impression.`;
        }

        events.push({
            category: "intruder",
            portraits: [reactor, target],
            locations: [chosenStyle.location],
            text: reactionText,
        });
    }

    return events;
}
