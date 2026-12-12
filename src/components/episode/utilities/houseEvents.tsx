import {
    GameState,
    getHouseguestById,
    Houseguest,
    nonEvictedHouseguests,
    nonEvictedHouseguestsSplit,
    randomPlayer,
} from "../../../model";
import { applyEventPopularity, applyGroupRelationship, applyHouseRelationship, applyRelationship, applyRomance, boldText, validAttractedPair, validFrameTarget, validGroup, validPair, validRelationshipPair, validShowmancePair, validSolo, validTarget, validTrio, validVillain } from "./houseEventFactory";
import { pickRandom, randomInt } from "../../../utils";
import { checkAllianceFormation, hasActiveShowmance, showmanceAttractionMatches } from "../../../utils/alliances";
import { listNames } from "../../../utils/listStrings";
import { HouseConfessional } from "./confessionalEventFactory";
import { capitalize } from "lodash";

export type HouseEvent = { category: string, portraits: Houseguest[], locations?: string[], text: string, confessional?: HouseConfessional } | null;
export interface HouseEventConfig {
    category: string;
    type?: string;
    timeOfDay?: string[];
    tags?: string[];
    run: (splitIndex: number | null | undefined, gameState: GameState) => HouseEvent;
}

export type LobbyFunction = (n: string, v: string) => string;
export type WhisperAlignFunction = (a: string, b: string, t: string) => string;
export type ConsolidateFunction = (h: string, v: string, t: string) => string;
export type StandFunction = (n: string) => string;
export interface HouseStrategyEventConfig {
    lobby: LobbyFunction[];
    whisper: WhisperAlignFunction[];
    align: WhisperAlignFunction[];
    consolidateEviction: ConsolidateFunction[];
    consolidateVeto: ConsolidateFunction[];
    standWin: StandFunction[];
    standLose: StandFunction[];
}

export const HOUSE_STRATEGY_EVENTS: HouseStrategyEventConfig = {
    lobby: [
        (n, v) => `${n} corners ${v} before the vote and lays it out straight. No drama, no begging. Just the case for why they should still be here.`,
        (n, v) => `${n} catches ${v} in the kitchen and does not let them leave until the whole thing has been said. It takes a while.`,
        (n, v) => `${n} gets to ${v} first, before anyone else has had a chance to get in their ear. That timing is not an accident.`,
        (n, v) => `${n} does not campaign so much as sit down opposite ${v} and ask them, flat out, what it would take.`,
        (n, v) => `${n} loses it slightly halfway through pitching to ${v}. Voice goes up. Hands go everywhere. They pull it back, just about.`,
        (n, v) => `${n} follows ${v} from the garden to the bedroom to the bathroom door, still making their case. ${v} has stopped walking away.`,
        (n, v) => `${n} tells ${v} exactly who has been lying to them and names every single one. Far louder than a campaign needs to be.`,
    ],
    whisper: [
        (a, b, t) => `${a} pulls ${b} aside before the vote and spends ten minutes on ${t}. Specific. Calm. The kind of conversation that does not need to be loud to do damage.`,
        (a, b, t) => `${a} tells ${b} something about ${t} that may or may not be true. It stops mattering once it has gone round twice.`,
        (a, b, t) => `${a} plants one line about ${t} with ${b} and changes the subject immediately. That is the whole trick.`,
        (a, b, t) => `${a} gets ${b} alone and goes through everything ${t} has done, in order, with dates. They have clearly been keeping track.`,
        (a, b, t) => `${a} works ${b} over about ${t} for twenty minutes and does not stop when ${b} tries to end it. The villa can hear the tone if not the words.`,
        (a, b, t) => `${a} tells ${b} that ${t} has been talking about them. ${b} wants names. ${a} gives them, happily.`,
    ],
    align: [
        (a, b, t) => `${a} and ${b} get five minutes alone before the vote and use every second of it. ${t}'s name comes up. Both land on the same answer.`,
        (a, b, t) => `${a} says one name. ${b} nods. That is the entire conversation and it is completely binding.`,
        (a, b, t) => `${a} and ${b} run through every way this week goes wrong. Every version ends with ${t} leaving.`,
        (a, b, t) => `${a} and ${b} shake on ${t} out by the pool where anyone could see them. Neither cares who does.`,
        (a, b, t) => `${a} and ${b} argue about it properly first, then land on ${t} anyway. The argument was the point.`,
    ],
    consolidateEviction: [
        (h, v, t) => `${h} gets ${v} alone before the vote. Friendly, relaxed, totally normal. Also a very clear message about ${t}.`,
        (h, v, t) => `${h} does not ask ${v} for their vote. ${h} tells ${v} how the week is going, and ${t} is not in it.`,
        (h, v, t) => `${h} reminds ${v}, gently, who put them in this position and who did not. ${t} comes up once. Once is enough.`,
        (h, v, t) => `${h} corners ${v} in the Head Hasbeen room and shuts the door. Whatever gets said about ${t}, ${v} comes out very sure.`,
        (h, v, t) => `${h} spells it out to ${v} with no room left to move. It stops sounding like a conversation about halfway through.`,
    ],
    consolidateVeto: [
        (s, v, t) => `${s} catches up to ${v} alone before the Veto ceremony. Friendly, relaxed, totally normal. Also a very clear message about ${t}.`,
        (s, v, t) => `${s} does not ask ${v} for their decision. ${s} tells ${v} how the week is going, and how ${t} should stay in it.`,
        (s, v, t) => `${s} is practically begging ${v} with no room left to move. It stops sounding like a conversation about halfway through.`,
    ],
    standWin: [
        n => `${n} speaks up in the villa before the vote. Not begging. Not performing. Just direct. The kind of moment that clips well.`,
        n => `${n} stands up and says the part everyone has been avoiding all week. Nobody interrupts. Nobody can.`,
        n => `${n} calls the whole villa to the lounge and makes their case to every person at once. A hell of a swing, and it lands.`,
        n => `${n} names names in front of the entire house and does not soften one word of it. Two people cannot look up.`,
    ],
    standLose: [
        n => `${n} tries to say their piece before the vote and it does not land the way they needed it to. The room goes politely quiet.`,
        n => `${n} gets halfway through and realises nobody is with them. They finish anyway. It is worse for finishing.`,
        n => `${n} goes far too big, far too early, and loses the room inside a minute. Somebody actually walks out.`,
        n => `${n} shouts down the one person still willing to defend them. That is the moment the week ends.`,
    ],
};

export const HOUSE_EVENTS: HouseEventConfig[] = [
    // BONDING
    // solo
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3); applyHouseRelationship(splitIndex, gameState, a, 10);
            return { category: "bonding", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} takes ${a.pronoun()} off to the pool with a notebook and sits, alone, with ${a.pronoun("their")} own thoughts for once. Maybe everyone will turn out better for it in the long-term.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3); applyHouseRelationship(splitIndex, gameState, a, 10);
            return { category: "bonding", portraits: [a], locations: ["Living Room"], text: `${boldText(a.preferredName(gameState))} is a bit different this week, and for the better, too. ${a.pronoun("they're")} acting a lot more chill lately, making the house feel just that little bit more calm.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 8); applyEventPopularity(a, 2);
            return { category: "bonding", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} is found painstakingly washing the house's laundry by hand after the washing machine breaks down. ${a.preferredName(gameState)} doesn't complain once throughout the whole ordeal, and the rest of the house takes grateful notice of this.` };
        },
    },
    {
        category: "bonding", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            if (gameState.episode <= 1) return null;
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 12); applyEventPopularity(a, 3);
            return { category: "bonding", portraits: [a], locations: ["Living Room", "Bedroom"], text: `${boldText(a.preferredName(gameState))} has been staying up late to help those with the worst day. Positive rumors around the household spread quick.` };
        },
    },
    {
        category: "bonding", timeOfDay: ["morning"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 8); applyEventPopularity(a, 2);
            return { category: "bonding", portraits: [a], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} learns every single person's breakfast preferences and starts making them. Many houseguests react positively to this.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 4); applyEventPopularity(a, 1);
            return { category: "bonding", portraits: [a], locations: ["Living Room"], text: `${boldText(a.preferredName(gameState))} takes the blame for a broken glass ${a.pronoun("they")} didn't break. Though the Big Brother house doesn't terribly care, no more arguments come out of it.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const size = randomInt(3, 5); const a = validSolo(splitIndex, gameState); if (!a) return null; const g = validGroup(splitIndex, gameState, size, c => c.id !== a.id); if (!g) return null;
            applyEventPopularity(a, 3); g.forEach(x => { applyRelationship(gameState, a, x, 16); applyEventPopularity(x, 1); });
            const aN = a.preferredName(gameState);
            return { category: "bonding", portraits: [a, ...g], locations: ["Living Room", "Backyard"], text: `It's ${boldText(aN)}'s birthday, and a couple of houseguests pull something together for ${a.pronoun("them")}. Good food, a better cake, and some signed cards later, ${boldText(aN)} is practically filled with tears of joy.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const size = randomInt(3, 5); const a = validSolo(splitIndex, gameState); if (!a) return null; const g = validGroup(splitIndex, gameState, size, c => c.id !== a.id); if (!g) return null;
            applyEventPopularity(a, 2); g.forEach(x => { applyRelationship(gameState, a, x, 10); applyEventPopularity(x, 1); });
            return { category: "bonding", portraits: [a, ...g], locations: ["Lounge"], text: `${boldText(a.preferredName(gameState))} sets up a film night in the lounge and gets some of the houseguests to show up. One by one, people start to leave before the end of the movie. The conversations they had were better, anyway.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const size = randomInt(3, 5); const a = validSolo(splitIndex, gameState); if (!a) return null; const g = validGroup(splitIndex, gameState, size, c => c.id !== a.id); if (!g) return null;
            applyEventPopularity(a, 3); g.forEach(x => applyRelationship(gameState, a, x, 16));
            return { category: "bonding", portraits: [a, ...g], locations: ["Living Room"], text: `Several houseguests pull together a surprise for ${boldText(a.preferredName(gameState))}. It's very messy, with obviously no well thought out plans beforehand. While ${a.preferredName(gameState)} may seem overwhelmed by it all, ${a.pronoun("they")} never expected this sudden kindness could happen to them.` };
        },
    },
    {
        category: "bonding", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const size = randomInt(3, 5); const a = validSolo(splitIndex, gameState); if (!a) return null; const g = validGroup(splitIndex, gameState, size, c => c.id !== a.id); if (!g) return null;
            applyEventPopularity(a, 3); g.forEach(x => applyRelationship(gameState, a, x, 12));
            return { category: "bonding", portraits: [a, ...g], locations: ["Living Room"], text: `${boldText(a.preferredName(gameState))} announces to a group that tonight is "dad joke night", and makes good on that assertion. Dinner is full of groans and pleas for mercy from the others, but deep down, everyone enjoys the liveliness of the night.`, confessional: { houseguests: g, tags: ["late night"], type: "positive" } };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const size = randomInt(3, 5); const a = validSolo(splitIndex, gameState); if (!a) return null; const g = validGroup(splitIndex, gameState, size, c => c.id !== a.id); if (!g) return null;
            applyEventPopularity(a, 2); g.forEach(x => { applyEventPopularity(x, 1); applyRelationship(gameState, a, x, 10); });
            return { category: "bonding", portraits: [a, ...g], locations: ["Living Room"], text: `${boldText(a.preferredName(gameState))} declares a no phones hour and drags out an old board game that came from somewhere in the house. Surprisingly - or perhaps not - everyone's into it.` };
        },
    },
    // pair
    {
        category: "bonding", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 14); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} end up in the kitchen at 2 AM arguing over who used the last of the milk. They eventually realize how stupid the argument is, and laugh it off while having a real conversation.` };
        },
    },
    {
        category: "bonding", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 20); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} are still out in the backyard when the 3 AM alarm goes off and they stay put regardless. They both seem to have bonded well.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 12); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} manage to share the last available sunbed together for several hours straight. ${Math.random() < 0.5 ? "Cute!" : "An amusing sight, for sure."}` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 14); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Bedroom"], text: `${boldText(a.preferredName(gameState))} notices ${boldText(b.preferredName(gameState))} hasn't eaten a proper meal today, and prepares a quick one to leave at their doorstep. While ${a.preferredName(gameState)} doesn't think much of it, ${b.preferredName(gameState)} will appreciate this gesture for a while.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            applyRelationship(gameState, a, b, 25); applyEventPopularity(a, 1); applyEventPopularity(b, 1); checkAllianceFormation(gameState, a, b);
            const candidates = nonEvictedHouseguestsSplit(splitIndex, gameState)
                .filter(hg => !hg.isHidden && hg.id !== a.id && hg.id !== b.id);
            const mutualTarget = candidates
                .sort((x, y) =>
                    (a.relationshipWith(gameState, x) + b.relationshipWith(gameState, x)) -
                    (a.relationshipWith(gameState, y) + b.relationshipWith(gameState, y))
                )[0];

            const aN = a.preferredName(gameState);
            const bN = b.preferredName(gameState);
            const targetClause = mutualTarget
                ? `—starting with getting ${boldText(mutualTarget.preferredName(gameState))} out of the house`
                : "";

            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Kitchen", "Backyard", "Bedroom"], text: `${boldText(aN)} and ${boldText(bN)} are talking when they figure out they both have the exact same opinions about everyone else in the house. Once it clicks, the two begin talking about their gameplans${targetClause}. Before either of them know it, they've made an unofficial pact.`, confessional: { houseguests: p, tags: ["alliance", "strategic"], type: "positive" } };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 12); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Bedroom"], text: `${boldText(a.preferredName(gameState))} folds ${boldText(b.preferredName(gameState))}'s clean laundry and leaves it on their bed. It's one of those small gestures that ends up going a long way.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 18); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Kitchen", "Backyard", "Bedroom"], text: `A drinking game in the Big Brother house gets out of hand fast. ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} end up laughing like crazy about something nobody else could possibly begin to understand.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 20); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Kitchen", "Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} had been acting pretty cautious of each other for days... that is, before learning that they were both involved in a shared part of history prior. Their sentiments towards one another change.` };
        },
    },
    {
        category: "bonding", timeOfDay: ["sunrise"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 14); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} fall into a workout routine at 6 in the morning together. They bond over that before long, somehow.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 15); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} cooks dinner for the entire house, while ${boldText(b.preferredName(gameState))} tasks themselves with dishwashing duty long after everyone has eaten. The two of them manage to strike up pretty good conversation during the entire experience.`, confessional: { houseguests: p, type: "positive", tags: ["cooking", "chores", "kitchen"] } };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 22); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Bathroom"], text: `${boldText(a.preferredName(gameState))} catches ${boldText(b.preferredName(gameState))} tearing up on the bathroom floor, feeling very homesick. ${capitalize(a.pronoun("they"))} sits next down next to ${b.pronoun("them")} for some time, and by the time they finally leave, they grow to trust each other a little more.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 15); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Kitchen", "Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} discover they both grew up in a nearly identical type of place, and proceeded to share random little things that only the two could possibly understand for about an hour.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 18); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} braids ${boldText(b.preferredName(gameState))}'s hair on the backyard patio for about an hour while they peacefully talk through all sorts of little topics together.` };
        },
    },
    {
        category: "bonding", timeOfDay: ["morning"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 20); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} take the same morning swim three days in a row. Nobody coordinated it. By the third day they have inside jokes the rest of the villa is not invited to.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 24); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Bedroom"], text: `${boldText(b.preferredName(gameState))} runs out of medication that Big Brother is slow to replace. ${boldText(a.preferredName(gameState))} stays up with them through the worst of it. The villa learns about it from someone else weeks later.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 14); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} get put on dish duty together and end up choreographing a routine to a song nobody else likes. The clip is the first thing they show on the recap.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 18); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} stays back to keep ${boldText(b.preferredName(gameState))} company since they weren't feeling so hot. They eat some leftovers in the kitchen and end up laughing a lot more than the others.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 22); applyEventPopularity(b, 3);
            const text = Math.random() < 0.5
                ? `${boldText(b.preferredName(gameState))} is visibly spiraling before a confessional and ${boldText(a.preferredName(gameState))} sits with them until the nerves pass, saying almost nothing the whole time.`
                : `${boldText(b.preferredName(gameState))} is struggling with a confessional, and breaks down during a take. ${boldText(a.preferredName(gameState))} sits with them the entire time until ${b.preferredName(gameState)} recovers, quietly talking through it with them.`;
            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Kitchen", "Bedroom", "Backyard"], text: `${text}`, confessional: { houseguests: p, type: "positive", tags: ["heart-to-heart", "vulnerability", "support"] } };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 16); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} end up on the backyard balcony talking about nothing special in particular. That didn't include the game itself, mind.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 12); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Kitchen", "Bedroom", "Backyard"], text: `${boldText(a.preferredName(gameState))} spends twenty minutes teaching ${boldText(b.preferredName(gameState))} a cool trick that ${boldText(b.preferredName(gameState))} botches, before getting it on the fourth try. ${boldText(a.preferredName(gameState))} is more satisfied with it than ${boldText(b.preferredName(gameState))} is.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 18); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Kitchen", "Bedroom", "Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} look like completely different people on the outside. They proceed to spend two hours deep in a conversation about something they both adore. Neither of them could've expected that.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 16); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} are stuck washing the dishes together. Both of them walk in expecting to suffer an excruciating two hours side-by-side. They instead walk out chatting and laughing, not even realising how fast the time went.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 22); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Bathroom"], text: `${boldText(b.preferredName(gameState))} receives heart-wrenching news from home and breaks down in the bathroom. ${boldText(a.preferredName(gameState))} finds them by chance, and spends the next hour sitting beside Jordan until the tears go away.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 14); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Kitchen", "Backyard", "Bedroom"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} discover they grew up twenty minutes apart, and bond about it.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 22); applyEventPopularity(a, 2);
            return { category: "bonding", portraits: [...p], locations: ["Backyard"], text: `${boldText(b.preferredName(gameState))} has been fighting some personal demons, and unexpectedly runs out for some fresh air Infront of everyone. ${boldText(a.preferredName(gameState))} is the only person to chase after them, and after half an hour of tender conversation, ${b.preferredName(gameState)} sleeps properly for the first time in a while.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            if (gameState.episode < 2) return null; const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 20); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], text: `${boldText(a.preferredName(gameState))} is on a panic spiral about the vote and ${boldText(b.preferredName(gameState))} talks them down without ever making it about themselves. Just listens until the spiral runs out. Nobody else sees it. Both of them remember.` };
        },
    },
    // pair (relationship)
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, true, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 15);
            return { category: "bonding", portraits: [...p], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} both reach for the last slice of pizza, freeze, then slooooowly split the thing in half. A couple of onlooking houseguests find the whole situation pretty funny.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, true, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 20); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Living Room", "Kitchen", "Backyard"], text: `When a group of houseguests turn on ${boldText(b.preferredName(gameState))}, ${boldText(a.preferredName(gameState))} shuts it down fast. The feeling of ${boldText(a.preferredName(gameState))} having {hgPronoun(b, 1)} back was a nice one, indeed.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, true, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 22); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "bonding", portraits: [...p], locations: ["Living Room"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} end up at the fire pit after the villa clears out. Nobody planned it. By the time they go back inside they are the most solid pair in this building.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, true, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 25); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "bonding", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} slip away to the backyard, unseen for nearly half an hour! Both of them return having made a promise, but nobody knows what kind.` };
        },
    },
    // trio
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; t.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, t, 12);
            return { category: "bonding", portraits: [...t], locations: ["Lounge"], text: `${boldText(a.preferredName(gameState))}, ${boldText(b.preferredName(gameState))} and ${boldText(c.preferredName(gameState))} build a fort in the lounge out of every blanket they can find. It manages to stay up, despite Big Brother's efforts.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; applyGroupRelationship(gameState, t, 10);
            return { category: "bonding", portraits: [...t], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))}, ${boldText(b.preferredName(gameState))} and ${boldText(c.preferredName(gameState))} turn on the speakers. About three songs in, a whole party builds in the kitchen. No one asked for it, but plenty seemed to love it.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; t.forEach(x => applyEventPopularity(x, 1)); applyGroupRelationship(gameState, t, 12);
            return { category: "bonding", portraits: [...t], text: `${boldText(a.preferredName(gameState))}, ${boldText(b.preferredName(gameState))}, and ${boldText(c.preferredName(gameState))} decide they can cook. They cannot cook. The smoke alarm goes off twice. The pasta is inedible. Nobody cares. Best hour of the week.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; t.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, t, 12);
            return { category: "bonding", portraits: [...t], text: `${boldText(a.preferredName(gameState))}, ${boldText(b.preferredName(gameState))}, and ${boldText(c.preferredName(gameState))} hijack the card table. It gets competitive. Then it gets messy. Then it gets genuinely fun. Two hours disappear. Nobody's mad about it.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; t.forEach(x => applyEventPopularity(x, 1)); applyGroupRelationship(gameState, t, 12);
            return { category: "bonding", portraits: [...t], text: `${boldText(a.preferredName(gameState))}, ${boldText(b.preferredName(gameState))}, and ${boldText(c.preferredName(gameState))} take over the speaker. Three songs in, the entire villa is dancing in the kitchen. Nobody planned this. It is the best the villa has felt all week.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; t.forEach(x => applyEventPopularity(x, 1)); applyGroupRelationship(gameState, t, 12);
            return { category: "bonding", portraits: [...t], text: `${boldText(a.preferredName(gameState))}, ${boldText(b.preferredName(gameState))}, and ${boldText(c.preferredName(gameState))} raid the kitchen at 3am for cereal and get caught red handed by the one camera nobody remembers is there. All three go down laughing.` };
        },
    },
    // group
    {
        category: "bonding", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 1)); applyGroupRelationship(gameState, g, 10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "bonding", portraits: [...g], locations: ["Backyard"], text: `${boldText(bold.join(', '))} and ${boldText(last!)} spend the night naming every constellation they can find.`, confessional: { houseguests: g, tags: ["late night"], type: "positive" } };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5), c => c.age >= 18); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, 10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "bonding", portraits: [...g], locations: ["Backyard"], text: `${boldText(bold.join(', '))} and ${boldText(last!)} end up in the hot tub for an hourly group session. It's a smash hit for everyone involved!` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, 10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "bonding", portraits: [...g], locations: ["Living Room", "Bedroom", "Backyard"], text: `${boldText(bold.join(', '))} and ${boldText(last!)} build a fort out of every cushion in the villa. It collapses twice. They rebuild it twice. Big Brother gives up asking them to stop.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, 10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "bonding", portraits: [...g], locations: ["Living Room", "Bedroom", "Backyard"], text: `${boldText(bold.join(', '))} and ${boldText(last!)} throw a birthday thing for someone whose birthday it is not, just to have something to celebrate. The cake is terrible. Everyone has seconds.` };
        },
    },
    {
        category: "bonding", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 1)); applyGroupRelationship(gameState, g, 15);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "bonding", portraits: [...g], text: `${boldText(bold.join(', '))} and ${boldText(last!)} make a pact that whatever happens at the vote, none of it follows them out the door. They actually mean it when they say it.` };
        },
    },
    // COMMUNAL
    // positive
    // solo
    {
        category: "communal", type: "positive", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 8); applyEventPopularity(a, 2);
            return { category: "communal", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} spends the afternoon cleaning out the pool. Nobody asked. By evening it is clear enough to see the bottom and the whole villa ends up out there.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 10); applyEventPopularity(a, 3);
            return { category: "communal", portraits: [a], locations: ["Living Room"], text: `${boldText(a.preferredName(gameState))} puts together a charcuterie board and sets up a charades game in the living room. The whole villa shows up. Nobody wants it to end.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 6); applyEventPopularity(a, 1);
            return { category: "communal", portraits: [a], text: `${boldText(a.preferredName(gameState))} goes room to room with baking soda and deodorises the entire villa. Nobody asked for it. Everyone notices immediately. The whole place feels different.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 8); applyEventPopularity(a, 2);
            return { category: "communal", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} does a full round of laundry for everyone before anyone is up. Clothes folded, sorted by person, left on their beds. Nobody says much but the mood in the villa is noticeably lighter.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 6); applyEventPopularity(a, 1);
            return { category: "communal", portraits: [a], locations: ["Bathroom"], text: `${boldText(a.preferredName(gameState))} quietly clears the bathroom drain that nobody wanted to deal with, cleans up without mentioning it, and goes back to what they were doing. The house notices anyway.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 8); applyEventPopularity(a, 2);
            return { category: "communal", portraits: [a], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} restocks the fridge and organises the kitchen before anyone else is awake. By the time the house is up, there is coffee made and everything is in order. It sets the whole day.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 10); applyEventPopularity(a, 3);
            return { category: "communal", portraits: [a], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} turns brunch into a full drag show. Wigs appear out of nowhere, someone lip-syncs on the kitchen island, and the whole villa is screaming by the second number. Big Brother keeps every second of it.` };
        },
    },
    {
        category: "communal", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 10); applyEventPopularity(a, 3);
            return { category: "communal", portraits: [a], locations: ["Living Room"], text: `${boldText(a.preferredName(gameState))} throws a full prom night with streamers, a disco ball, and a hand-drawn photo backdrop. Someone even gets crowned Big Brother Royalty with a paper tiara. It was an all-around blast!` };
        },
    },
    {
        category: "communal", type: "positive", timeOfDay: ["sunrise"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3); applyHouseRelationship(splitIndex, gameState, a, 8);
            return { category: "communal", portraits: [a], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} deep cleans the kitchen at 6am because they could not sleep and could not look at it any longer. The villa wakes up to a different room.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 2); applyHouseRelationship(splitIndex, gameState, a, 6);
            return { category: "communal", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} works out the washing machine actually has a second setting. The villa reacts like a discovery has been made.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 9); applyEventPopularity(a, 2);
            return { category: "communal", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} runs a full spa day on the terrace: cucumber eyes, clay masks, the works. The whole villa lies out in matching robes looking like a cult, and honestly nobody is complaining.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, 10); applyEventPopularity(a, 3);
            return { category: "communal", portraits: [a], locations: ["Living Room", "Backyard"], text: `${boldText(a.preferredName(gameState))} hosts a full villa awards ceremony with tinfoil trophies and categories like Most Likely To Cry On Camera. Every acceptance speech runs too long. The house eats it up.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.charisma >= 6); if (!a) return null; const g = validGroup(splitIndex, gameState, 5, c => c.id !== a.id); if (!g) return null; g.forEach(x => applyRelationship(gameState, a, x, 10)); applyEventPopularity(a, 3);
            return { category: "communal", portraits: [a, ...g], text: `${boldText(a.preferredName(gameState))} teaches several people a viral dance and drills it until everyone actually nails it. The group video goes up and it does numbers. For once the comments are nice.` };
        },
    },
    {
        category: "communal", type: "positive", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const rest = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(c => c.id !== a.id); rest.forEach(c => applyRelationship(gameState, a, c, 8)); applyEventPopularity(a, 2);
            return { category: "communal", portraits: [a], text: `${boldText(a.preferredName(gameState))} tips half a bottle of bubble bath into the pool jets and turns the afternoon into an accidental foam party. The pool is unusable for a day. The house decides it was worth it.` };
        },
    },
    // pair
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 15); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "communal", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} take over the cooking for the whole week without being asked. It is not restaurant standard. Nobody goes hungry.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 18); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "communal", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} rearrange the whole bedroom so the person who cannot sleep is away from the door. Took them an hour. They tell nobody.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 14); applyEventPopularity(a, 2); applyEventPopularity(b, 1);
            return { category: "communal", portraits: [...p], text: `${boldText(a.preferredName(gameState))} offers to cut hair and ${boldText(b.preferredName(gameState))} is the first to sit down. Some houseguests gather to watch and by god is it a good cut.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; const _flavs = ['red velvet', 'chocolate', 'strawberry', 'fruit']; const _flav = pickRandom(_flavs); applyRelationship(gameState, a, b, 20); applyEventPopularity(a, 3); applyEventPopularity(b, 2);
            return { category: "communal", portraits: [...p], text: `${boldText(a.preferredName(gameState))} bakes a ${_flav} cake for ${boldText(b.preferredName(gameState))}'s birthday. Properly decorated, candles and all. The villa gathers. ${b.preferredName(gameState)} was not expecting it.` };
        },
    },
    // trio
    {
        category: "communal", tags: ["kitchen"], type: "positive", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; t.forEach(x => applyEventPopularity(x, 1)); applyGroupRelationship(gameState, t, 10);
            return { category: "communal", portraits: [...t], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} starts cleaning the kitchen, with ${boldText(b.preferredName(gameState))} and ${boldText(c.preferredName(gameState))} joining not long after. It smells better already.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; applyRelationship(gameState, a, b, 10); applyRelationship(gameState, a, c, 10); applyEventPopularity(a, 2); applyEventPopularity(b, 1); applyEventPopularity(c, 1);
            return { category: "communal", portraits: [...t], text: `${boldText(a.preferredName(gameState))} mops every floor in the villa. ${boldText(b.preferredName(gameState))} and ${boldText(c.preferredName(gameState))} step in to help without being asked. The three of them do not say much but the house feels different after.` };
        },
    },
    {
        category: "communal", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; applyGroupRelationship(gameState, t, 12); t.forEach(x => applyEventPopularity(x, 2));
            return { category: "communal", portraits: [...t], text: `${boldText(a.preferredName(gameState))}, ${boldText(b.preferredName(gameState))}, and ${boldText(c.preferredName(gameState))} hold a midnight séance with a wine-glass ouija board. Something knocks a candle over at the worst possible moment and all three scream loud enough to wake the villa. Nobody sleeps. Everybody bonds.` };
        },
    },
    {
        category: "communal", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; applyGroupRelationship(gameState, t, 12); t.forEach(x => applyEventPopularity(x, 1));
            return { category: "communal", portraits: [...t], text: `${boldText(a.preferredName(gameState))}, ${boldText(b.preferredName(gameState))}, and ${boldText(c.preferredName(gameState))} build a blanket fort in the living room and refuse to sleep in their actual beds. Truth or dare runs until 4 AM. A couple of secrets come out that probably should not have.` };
        },
    },
    // group
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, 8);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "communal", portraits: [...g], text: `${bold.join(', ')} and ${last} build a chore rota and pin it to the fridge. They're hoping it manages to stay up for long enough, but in the Big Brother house, who really knows.` };
        },
    },
    {
        category: "communal", type: "positive", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 1)); applyGroupRelationship(gameState, g, 8);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "communal", portraits: [...g], text: `${bold.join(', ')} and ${last} strip the beds and get every sheet in the villa washed in one afternoon. Grim work. They put music on and get through it.` };
        },
    },
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            const text = gameState.houseguests.length > 30 ? "It's a valiant effort, but with the size of the house as is..." : "It works, and just about everyone appreciates it.";
            return { category: "communal", portraits: [...g], text: `${bold.join(', ')} and ${last} try to ration the last of the food so it stretches until the storage room is restocked with the stuff. ${text}` };
        },
    },
    // neutral
    // pair
    {
        category: "communal", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            const ok = a.traits[0] >= 0 || a.stats.temper >= 5; const aN = a.preferredName(gameState), bN = b.preferredName(gameState);
            applyRelationship(gameState, a, b, ok ? 16 : -8); applyEventPopularity(b, 2);
            const outcome = ok ? `and ends up being the exact comfort ${bN} needed.` : `though ${aN} makes things noticeably more awkward than helpful.`;
            return { category: "communal", portraits: [...p], locations: ["Living Room"], text: `${boldText(bN)} had a rough night and doesn't hide it very well. ${boldText(aN)} happens to be the one who sits with them, ${outcome}` };
        },
    },
    // group
    {
        category: "communal", run: (splitIndex, gameState) => {
            const size = randomInt(3, 5); const a = validSolo(splitIndex, gameState); if (!a) return null; const g = validGroup(splitIndex, gameState, size, c => c.id !== a.id); if (!g) return null;
            const ok = ((a.stats.temper + g.reduce((a, b) => a + b.stats.temper, 0)) / (g.length + 1) >= 4); applyEventPopularity(a, ok ? 2 : -2); g.forEach(x => { applyRelationship(gameState, a, x, ok ? 10 : -9); applyEventPopularity(x, ok ? 1 : -1); });
            const aN = a.preferredName(gameState); const text = ok ? `and soon everyone is laughing so hard that the game's completely on hold` : `and now ${aN}'s kind of pissed. Pissed enough to slam down on the table and leave`;
            return { category: "communal", portraits: [a, ...g], locations: ["Living Room"], text: `${boldText(aN)} is teaching a few of the other houseguests a game from ${a.hometown || `${a.pronoun("their")} hometown`}. Half the table cheats, ${text}.` };
        },
    },
    // negative
    // solo
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const aN = a.preferredName(gameState);
            applyHouseRelationship(splitIndex, gameState, a, -5); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [a], locations: ["Living Room"], text: `${boldText(aN)} spends the afternoon workshopping ${a.pronoun("their")} own catchphrases and trying to get the rest of the house to use them. Everyone plays along to be polite, though the secondhand embarrassment is palpable.` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, -8); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [a], locations: ["Kitchen"], text: `Everything looks better with edible glitter, thought a curious ${boldText(a.preferredName(gameState))} as they tip it onto everyone's food and drink without permission. Reactions... were not very pleasant, to say the least.` };
        },
    },
    {
        category: "communal", type: "negative", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, -9); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [a], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} remembers reading one article about microplastics and bins every plastic bottle, container, and utensil in the villa overnight. Nobody can find a cup. Nobody can find their leftovers. ${a.preferredName(gameState)} calls it a favour and will not let it go.` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, -8); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [a], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} replaces every snack in the villa with seed crackers and green powder and announces the house is going clean whether it likes it or not. The house does not like it. The chocolate was hidden. It has been found.` };
        },
    },
    {
        category: "communal", type: "negative", timeOfDay: ["breakfast"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const tgt = validTarget(splitIndex, gameState, a); if (!tgt) return null; applyRelationship(gameState, a, tgt, -12); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [a, tgt], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} corners ${boldText(tgt.preferredName(gameState))} at breakfast to explain, again, exactly how many microplastics are in the villa tap water. ${tgt.preferredName(gameState)} was just trying to make tea. The lecture outlasts the meal and most of the morning.` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -2); applyHouseRelationship(splitIndex, gameState, a, -7);
            return { category: "communal", portraits: [a], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} has not done a single dish and actively leaves whenever the sink fills up. This displeases just about everyone.` };
        },
    },
    {
        category: "communal", type: "negative", timeOfDay: ["breakfast"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, -4);
            return { category: "communal", portraits: [a], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} decides to make breakfast for everyone in the house. It tasted horrible, but, well, it's the thought that counts...?` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -3); applyHouseRelationship(splitIndex, gameState, a, -7);
            return { category: "communal", portraits: [a], text: `${boldText(a.preferredName(gameState))} eats the last of the shared snacks and puts the empty box back in the cupboard. Someone finds it. Word travels fast.` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyHouseRelationship(splitIndex, gameState, a, -9); applyEventPopularity(a, -3);
            return { category: "communal", portraits: [a], text: `${boldText(a.preferredName(gameState))} mixes bleach with a second cleaning product while doing the floors. The smell reaches every room within minutes. Big Brother evacuates the whole villa to the garden for two hours while it airs out.` };
        },
    },
    // solo + trio
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const t = validTrio(splitIndex, gameState); if (!t) return null; t.forEach(x => applyRelationship(gameState, a, x, -8)); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [a, ...t], text: `${boldText(a.preferredName(gameState))} cleans the bathroom and the hot water runs out for the rest of the house. They were in there thirty minutes. The villa decide it was two hours. The correction goes unheard.` };
        },
    },
    // solo + group
    {
        category: "communal", timeOfDay: ["morning"], run: (splitIndex, gameState) => {
            const size = randomInt(3, 5); const a = validSolo(splitIndex, gameState); if (!a) return null; const g = validGroup(splitIndex, gameState, size, c => c.id !== a.id); if (!g) return null;
            const aN = a.preferredName(gameState); const ok = a.stats.temper >= 5; const text = ok ? `yet everyone's already in a better mood` : `much to the detriment and disappointment of ${aN}`
            applyEventPopularity(a, ok ? 2 : -2); g.forEach(x => { applyRelationship(gameState, a, x, ok ? 14 : -14); applyEventPopularity(x, ok ? 1 : -1); });
            return { category: "communal", portraits: [a, ...g], locations: ["Living Room", "Backyard"], text: `${boldText(aN)} organizes a morning workout and gets a couple of houseguests to show up. Fifteen minutes in and no one is focused on finishing the circuit, ${text}.` };
        },
    },
    // pair
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null; applyRelationship(gameState, v, tgt, -16);
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            return { category: "communal", portraits: [v, tgt], locations: ["Kitchen"], text: `${boldText(vN)} thought it would be really funny if ${v.pronoun("they")} poured a bit of lemonade into ${boldText(tN)}'s cereal while {tgt.pronoun(4)} not looking. ${tN} ends up thinking someone genuinely pissed in ${tgt.pronoun("their")} cereal.` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const tgt = validTarget(splitIndex, gameState, a); if (!tgt) return null; applyRelationship(gameState, a, tgt, -12); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [a, tgt], locations: ["Living Room"], text: `${boldText(a.preferredName(gameState))} goes out of ${a.pronoun("their")} way to help around the house all day. ${boldText(tgt.preferredName(gameState))}, meanwhile, pulls someone aside and mentions how performative the whole act feels. Word eventually reaches {a.preferredName(gameState)}.` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -15); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "communal", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have a lengthy argument about whose turn it is to haul the trash over to the storage room. By the time the arguing's come to pass, the garbage bags are still there.` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -14); applyEventPopularity(b, -2);
            return { category: "communal", portraits: [...p], text: `${boldText(a.preferredName(gameState))} finds ${boldText(b.preferredName(gameState))} hiding a private stash of the good coffee under their bed. It comes up at breakfast. In front of everyone.` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -12); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [...p], text: `${boldText(a.preferredName(gameState))} runs a full load of laundry for the house. ${boldText(b.preferredName(gameState))}'s whites come out pink. The apology is sincere. The clothes are not recoverable.` };
        },
    },
    // pair (relationship)
    {
        category: "communal", type: "negative", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -14); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [...p], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} cooks up a scrumptious meal for all to enjoy. Most eat it without complaint... with the sole exception of ${b.preferredName(gameState)}, claiming to the entire table that ${a.preferredName(gameState)} was, quote unquote, "pushing an agenda" halfway through dinner.` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -12); applyEventPopularity(a, -2);
            return { category: "communal", portraits: [...p], text: `${boldText(a.preferredName(gameState))} works their way through every room in the Big Brother house with a cloth. Most people appreciate it... everyone but ${boldText(b.preferredName(gameState))}, who notes and whispers to someone it looked a lot more like eavesdropping from conversation to conversation.` };
        },
    },
    {
        category: "communal", type: "negative", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -15); applyEventPopularity(a, -3);
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState);
            return { category: "communal", portraits: [...p], text: `${boldText(aN)} serves dinner and tells the Big Brother house they cooked it from scratch. ${boldText(bN)} then turns to find some empty TV dinner tupperware in the bin and holds it up. ${aN} has zero comment.` };
        },
    },
    {
        category: "communal", type: "negative", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false, true); if (!p) return null; const [a, b] = p;
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState);

            const isDramaticOrBlunt =
                ["Karen", "Snob", "Primadonna", "Drama Queen", "Bully", "Chaos Agent", "Firecracker", "Pot Stirrer"].includes(b.archetype) ||
                ["Dramatic", "Aggressive", "Hostile", "Arrogant", "Sarcastic", "Callous", "Impulsive"].includes(b.personality) ||
                b.traits[4] <= -0.35 ||
                b.traits[7] >= 0.45;

            const isPoliteOrSweet =
                ["Den Mother", "Den Father", "Peacemaker", "Sweetheart", "Loyal Ally", "People Pleaser", "Girl Next Door", "Boy Next Door", "Person Next Door", "Homemaker"].includes(b.archetype) ||
                ["Respectful", "Passive", "Friendly", "Cooperative", "Empathetic", "Avoidant", "Timid"].includes(b.personality) ||
                (b.traits[0] >= 0.35 && b.traits[2] <= 0.2);

            const isTheatricalFaker =
                ["Schemer", "Manipulator", "Con Artist", "Spinmaster", "Wannabe Villain", "Pick-Me"].includes(b.archetype) ||
                ["Deceptive", "Manipulative", "Deceitful", "Superficial"].includes(b.personality);

            let delta = -10;
            let reaction = `${boldText(bN)} was certainly willing to make a face, however. The leftovers are secretly tossed in the bin when ${aN} isn't looking.`;

            if (isDramaticOrBlunt) {
                delta = -16;
                reaction = `${boldText(bN)} takes one bite, drops the fork loud enough for the whole table to hear, and asks ${aN} if this was meant as a punishment.`;
            } else if (isTheatricalFaker) {
                delta = -13;
                reaction = `${boldText(bN)} loudly praises the meal to ${aN}'s face, then immediately scrapes the entire plate into the bin the second ${aN} turns around—and gets caught.`;
            } else if (isPoliteOrSweet) {
                delta = -6;
                reaction = `${boldText(bN)} forces down every last bite with a strained smile to spare ${aN}'s feelings, though ${aN} can still clearly tell something is wrong.`;
            }

            applyRelationship(gameState, a, b, delta);
            applyEventPopularity(a, -2);
            return { category: "communal", portraits: [...p], text: `${boldText(aN)} cooks dinner for the house. It tasted horrendous, but nobody was willing to say that out loud. ${reaction}` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false, true); if (!p) return null; const [a, b] = p;
            applyRelationship(gameState, a, b, -14); applyEventPopularity(b, -2);
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState);
            return { category: "communal", portraits: [...p], text: `${boldText(aN)} gives ${boldText(bN)} a haircut they asked for. The result is so horrible that ${bN} might as well have requested to go bald entirely.` };
        },
    },
    // trio
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const _pPool = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(c => c.id !== a.id).sort((x, y) => x.relationshipWith(gameState, a) - y.relationshipWith(gameState, a));
            if (_pPool.length < 2) return null; const b = _pPool[0]; const c = _pPool[1];
            applyRelationship(gameState, a, b, -12); applyRelationship(gameState, a, c, -12); applyEventPopularity(a, -1);
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState), cN = c.preferredName(gameState);
            return { category: "communal", portraits: [a, b, c], text: `${boldText(aN)} offers to reorganise the shared pantry and then throws out ingredients that ${boldText(bN)} and ${boldText(cN)} were saving. Not on purpose. The explanation does not help.` };
        },
    },
    // group
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, -2)); applyGroupRelationship(gameState, g, -8);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "communal", portraits: [...g], locations: ["Kitchen"], text: `${bold.join(', ')} and ${last} decide, separately, that the mess in the kitchen is someone else's problem. This totally won't affect the cleanliness of the Big Brother house in any way.` };
        },
    },

    // CONFESSIONAL
    // positive
    // solo
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} says something in a confessional that nobody expected and it immediately becomes the quote of the week. Merch edits are already circulating. The editors make sure it opens the next episode.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `Big Brother accidentally airs a longer cut of ${boldText(a.preferredName(gameState))}'s confessional than intended. What was left in changes everything. ${a.preferredName(gameState)}'s popularity spikes because of what they said when they thought the cameras were off.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 5);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} talks about losing someone close to them in a confessional that Big Brother almost cuts. They keep it. The audience response is overwhelming. The fan account count doubles overnight.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} delivers a confessional monologue about their game theory that fans immediately dub the "${a.preferredName(gameState)} Doctrine." The think pieces are out by morning.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))}'s confessional this week makes the official highlights. They were just being honest. That is apparently what does it. The quote is everywhere before the episode is over.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} sits down for a producer interview and tells a rather private story ${a.pronoun("they")} wouldn't have otherwise. Unbeknownst to them, it was screenshotted, shared, and soon ${a.preferredName(gameState)}'s fanbase shoots up.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.charisma >= 7); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} turns a routine Diary Room check-in into an effortless stand-up routine roasting the entire house. Production leaves the whole bit in, and ${a.preferredName(gameState)}'s fanbase shoots up overnight.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} did something genuinely decent this week that nobody expected and the house doesn't know how to process it. The confessional makes clear they have been misjudged. Viewers start defending them online.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.mental >= 7); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} breaks down the social dynamics of the house with surgical precision in the Diary Room. Even casual viewers are impressed by how clearly they see the board.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.temper >= 7); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} snaps over a minor inconvenience in the Diary Room and delivers a theatrical, unhinged rant. Instead of hating it, fans immediately quote it everywhere.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.temper <= 3); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `While the rest of the house is stressed out, ${boldText(a.preferredName(gameState))} casually sips a drink in the Diary Room and shrugs off the chaos. Viewers love how completely unbothered they are.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.luck >= 7); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} makes a wild, offhand prediction in the Diary Room that ends up coming true almost immediately. Fans joke that ${a.preferredName(gameState)} has the script.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.stamina >= 7); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `Despite everyone else looking visibly drained, ${boldText(a.preferredName(gameState))} sits up straight in the Diary Room with full energy, talking about how mentally locked-in they are. Viewers respect the grit.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.charisma >= 7 && c.stats.mental <= 4); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} has zero clue what is actually happening in the house, yet delivers their confessional with so much charm that viewers decide to protect them at all costs.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} walks into the Diary Room clearly half-asleep and delivers a bizarre, philosophical monologue about cereal. By the next morning, the audio is trending as a sound on social media.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} tears up in the Diary Room talking about how much they want to make their family proud. Viewers who previously wrote them off suddenly start rooting for them.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `Instead of talking strategy, ${boldText(a.preferredName(gameState))} uses their Diary Room time to give a sweet, slightly awkward shoutout to their pet back home. The internet immediately falls in love with them.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} drops all pretense of being nice in the Diary Room and admits they are purely here to cause problems. Fans appreciate the rare honesty from a reality TV villain.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `Halfway through a dramatic confessional, ${boldText(a.preferredName(gameState))} bursts out laughing at how ridiculous the scripted line sounds. Leaving the blooper in makes them ten times more likable.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.charisma <= 3); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} is so visibly uncomfortable talking to a camera that it loops all the way back around to being endearing. Viewers immediately adopt them as their awkward favorite.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.traits[1] >= 0.25); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `When producers try to get ${boldText(a.preferredName(gameState))} to trash-talk the rest of the cast, they refuse and only say nice things about everyone. Fans crown them the heart of the season.` };
        },
    },
    // solo + solo
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null;
            const resp = nonEvictedHouseguests(gameState)
                .map((hg) => ({
                    hg: getHouseguestById(gameState, hg.id),
                    rel: a.relationshipWith(gameState, hg),
                }))
                .sort((a, b) => a.rel - b.rel)[0].hg; if (!resp) return null;
            const aN = a.preferredName(gameState), respN = resp.preferredName(gameState);
            applyEventPopularity(a, 2); applyEventPopularity(resp, 3);
            return { category: "confessional", portraits: [a, resp], locations: ["Diary Room"], text: `In a candid Diary Room session, ${boldText(aN)} says without hesitation that ${boldText(respN)} is the person ${a.pronoun("they")} respect most in the house. The clip goes viral with viewers overnight.` };
        },
    },
    // pair
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p[0].stats.temper >= 7 && p[1].stats.temper <= 3 ? p : [p[1], p[0]];
            if (a.stats.temper < 7 || b.stats.temper > 3) return null; applyEventPopularity(a, 2); applyEventPopularity(b, 3);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `Back-to-back confessionals show ${boldText(a.preferredName(gameState))} screaming into a pillow while ${boldText(b.preferredName(gameState))} calmly talks about how peaceful the house feels today. The comedic timing wins over the audience.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.charisma < 7 || b.stats.charisma < 7) return null; applyEventPopularity(a, 4); applyEventPopularity(b, 4);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `Editors splice together ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} roasting the exact same house quirk with effortless comedic timing. Fans demand they get their own podcast after the season.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.luck > 3 || b.stats.luck > 3) return null; applyEventPopularity(a, 3); applyEventPopularity(b, 3);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} spills water on themselves right before their confessional, and ${boldText(b.preferredName(gameState))} immediately walks in after stubbing their toe on the door. Viewers dub them the season's most cursed duo.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyEventPopularity(a, 3); applyEventPopularity(b, 3);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `In separate confessionals, both ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} admit they never expected to genuinely care about someone they met in this game. The edit plays soft music over both clips.` };
        },
    },
    // pair (attracted)
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.charisma > 3) return null; applyEventPopularity(a, 3); applyEventPopularity(b, 2);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `Producers ask ${boldText(a.preferredName(gameState))} about ${boldText(b.preferredName(gameState))}, and ${boldText(a.preferredName(gameState))} turns bright red, forgets how to form a sentence, and asks to restart the question. Viewers immediately start shipping them.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.mental < 7) return null; applyEventPopularity(a, 3); applyEventPopularity(b, 2);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} tries to list all the logical reasons why getting close to ${boldText(b.preferredName(gameState))} is a terrible game move, while smiling the entire time. Nobody watching is fooled.` };
        },
    },
    {
        category: "confessional", type: "positive", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.charisma < 7 || b.stats.charisma < 7) return null; applyEventPopularity(a, 4); applyEventPopularity(b, 4);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `In separate Diary Room sessions, ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} both pretend to be annoyed by each other's flirting, using the exact same smirk. Fan edits are already set to pop songs.` };
        },
    },
    // neutral
    // solo
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.luck <= 3); if (!a) return null; applyEventPopularity(a, 1);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `Right as ${boldText(a.preferredName(gameState))} starts making a serious point in the Diary Room, a studio light flickers out and ruins the take. Nothing ever goes smoothly for them.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.stamina <= 3); if (!a) return null; applyEventPopularity(a, 1);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} literally falls asleep mid-sentence on the Diary Room couch during a late-night session. Producers leave the snoring in the episode.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 1);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `Cabin fever clearly has a hold on ${boldText(a.preferredName(gameState))}, who spends an entire Diary Room session passionately ranking the house condiments. Nobody knows why it made the final edit, yet nobody is complaining.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 1);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} gets visibly annoyed when a producer asks them to repeat a line with "more energy," deadpanning the exact same sentence in a monotone voice. Editors keep the second take.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 0);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} uses a metaphor in the Diary Room that makes zero sense, pauses to think about it, and decides to just power through anyway.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.mental <= 3); if (!a) return null; applyEventPopularity(a, 2);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `Producers ask ${boldText(a.preferredName(gameState))} about their long-term game plan, and they admit they haven't thought past dinner. It's terrible gameplay, but the audience finds it weirdly refreshing.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.temper <= 3); if (!a) return null; applyEventPopularity(a, 1);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} spends an entire Diary Room session convinced that a random object on the living room table is a secret production clue. The camera zooms in on the object for comedic effect.` };
        },
    },
    // pair
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} are asked the same question in back-to-back confessionals. The answers directly contradict each other. Producers put them side by side and air them together.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p[0].stats.mental >= 7 && p[1].stats.mental <= 3 ? p : [p[1], p[0]];
            if (a.stats.mental < 7 || b.stats.mental > 3) return null; applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `Editors cut from ${boldText(a.preferredName(gameState))} drawing a complex mental map of the house to ${boldText(b.preferredName(gameState))} staring at the Diary Room ceiling trying to remember what day of the week it is.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p[0].stats.stamina >= 7 && p[1].stats.stamina <= 3 ? p : [p[1], p[0]];
            if (a.stats.stamina < 7 || b.stats.stamina > 3) return null; applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `During late-night Diary Room sessions, ${boldText(a.preferredName(gameState))} looks wide awake and ready to run a marathon, immediately followed by ${boldText(b.preferredName(gameState))} slumping sideways off the couch.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `Editors splice together footage of ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} making the exact same exhausted, dead-eyed face in the Diary Room before either of them even says a word.` };
        },
    },
    // pair (attracted)
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.mental > 3) return null; applyEventPopularity(a, 2); applyEventPopularity(b, 1);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} insists in the Diary Room that they have hidden their crush on ${boldText(b.preferredName(gameState))} completely. The edit cuts to ${boldText(a.preferredName(gameState))} staring at ${boldText(b.preferredName(gameState))} from across the room with their jaw open.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.stamina < 7 || b.stats.stamina < 7) return null; applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `Both ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} admit in the Diary Room that they keep losing sleep just to stay up talking to each other until sunrise.` };
        },
    },
    {
        category: "confessional", type: "neutral", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.luck > 3) return null; applyEventPopularity(a, 1); applyEventPopularity(b, 0);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} complains to producers that every single time they try to have a private moment with ${boldText(b.preferredName(gameState))}, someone randomly walks into the room.` };
        },
    },
    // negative
    // solo
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} mouths off at a producer during a confessional, pauses, then looks directly into the camera and says it better not air. It airs. The clip is up before the episode is even over.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.mental >= 7); if (!a) return null; applyEventPopularity(a, -2);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} invents a five-step contingency plan in the Diary Room for a scenario nobody else is even thinking about. Fans start calling them a total gamebot.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.mental <= 3); if (!a) return null; applyEventPopularity(a, -3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} confidently tries to do basic math to count the votes in the Diary Room and gets it completely wrong. Editors put a giant calculator graphic on screen.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.physical >= 7); if (!a) return null; applyEventPopularity(a, -2);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} flexes in the Diary Room mirror before sitting down and refers to themselves in the third person twice. The internet ruthlessly roasts the clip.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.charisma <= 3); if (!a) return null; applyEventPopularity(a, -3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} tries to tell a funny story in the Diary Room, completely botches the punchline, and stares at the camera in awkward silence.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.temper >= 7 && c.stats.charisma <= 4); if (!a) return null; applyEventPopularity(a, -4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} spends their entire Diary Room session bitter and complaining, without an ounce of charm to soften it. Fan accounts start campaigning for their eviction.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} spends their entire Diary Room session complaining about how nobody in the house is on their intellectual level. The audience immediately turns against them.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -2);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} is clearly reading off a mental script in the Diary Room, delivering rehearsed zingers that feel completely unnatural. Viewers call them out for faking a persona.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -4);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} confidently compares themselves to a legendary reality TV mastermind in the Diary Room. The edit immediately cuts to them struggling to open a basic door.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.mental <= 3); if (!a) return null; applyEventPopularity(a, -3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} confidently explains the rules of a game mechanic completely wrong in the Diary Room. The editors add a giant red buzzer sound effect over their face.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.charisma <= 3); if (!a) return null; applyEventPopularity(a, -3);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} tries to tell a funny story in the Diary Room, completely botches the punchline, and stares at the camera in awkward silence. Even the producers don't know what to say.` };
        },
    },
    // pair
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyEventPopularity(a, -2);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))}'s confessional contains a comment about ${boldText(b.preferredName(gameState))} that sounds like a compliment until you actually listen to it. Big Brother serves it exactly as delivered.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.temper < 7 || b.stats.temper < 7) return null; applyEventPopularity(a, -3); applyEventPopularity(b, -3);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} spend their separate confessionals yelling about how everyone else in the house is too emotional. Viewers are exhausted by both of them.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.physical < 7 || b.stats.physical < 7) return null; applyEventPopularity(a, -2); applyEventPopularity(b, -2);
            return { category: "confessional", portraits: [a, b], locations: ["Diary Room"], text: `Producers cut together a montage of ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} using the exact same tired sports metaphors in the Diary Room. The internet turns it into a drinking game.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p[0].stats.charisma >= 7 && p[1].stats.charisma <= 3 ? p : [p[1], p[0]];
            if (a.stats.charisma < 7 || b.stats.charisma > 3) return null; applyEventPopularity(a, -2); applyEventPopularity(b, 2);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} does a spot-on, ruthless impression of ${boldText(b.preferredName(gameState))} in the Diary Room. Instead of laughing along, viewers feel bad for ${boldText(b.preferredName(gameState))} and rally behind them.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; if (a.stats.temper < 7) return null; applyEventPopularity(a, -3);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} goes on a furious, unprompted rant about ${boldText(b.preferredName(gameState))} breathing too loudly. Viewers think ${boldText(a.preferredName(gameState))} is completely losing their mind.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyEventPopularity(a, -3);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} mocks ${boldText(b.preferredName(gameState))}'s laugh in the Diary Room. Instead of coming across as funny, it just looks mean-spirited to everyone watching at home.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyEventPopularity(a, -2);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} gushes in the Diary Room about the undeniable chemistry they have with ${boldText(b.preferredName(gameState))}, right before the show cuts to ${boldText(b.preferredName(gameState))} looking completely uninterested.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.temper > 3) return null; applyEventPopularity(a, -3);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} goes on a furious, unprompted rant about ${boldText(b.preferredName(gameState))} chewing too loudly. Viewers think ${boldText(a.preferredName(gameState))} is completely losing their mind.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.physical >= 7); if (!a) return null; applyEventPopularity(a, -2);
            return { category: "confessional", portraits: [a], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} flexes in the Diary Room mirror before sitting down and refers to themselves in the third person twice. The internet ruthlessly roasts the clip.` };
        },
    },
    // pair (attracted)
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `Something ${boldText(a.preferredName(gameState))} says about ${boldText(b.preferredName(gameState))} gets back to the audience out of context and ends up changing how they see the two of them.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.temper < 7) return null; applyEventPopularity(a, -3); applyEventPopularity(b, 0);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `${boldText(a.preferredName(gameState))} goes on a jealous rant in the Diary Room about ${boldText(b.preferredName(gameState))} laughing at someone else's joke. Viewers immediately flag it as a huge red flag.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.physical < 7) return null; applyEventPopularity(a, -3); applyEventPopularity(b, 1);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `When asked what draws them to ${boldText(b.preferredName(gameState))}, ${boldText(a.preferredName(gameState))} talks exclusively about their own gym routine and how good they would look together on camera. Audience cringe is off the charts.` };
        },
    },
    {
        category: "confessional", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            if (a.stats.charisma > 4 || a.stats.temper < 7) return null; applyEventPopularity(a, -2); applyEventPopularity(b, 1);
            return { category: "confessional", portraits: [...p], locations: ["Diary Room"], text: `Producers tease ${boldText(a.preferredName(gameState))} about crushing on ${boldText(b.preferredName(gameState))}, and ${boldText(a.preferredName(gameState))} gets weirdly defensive and snaps at the camera. It kills the vibe completely.` };
        },
    },

    // DRAMA
    // solo
    {
        category: "drama", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -2);
            return { category: "drama", portraits: [a], text: `${boldText(a.preferredName(gameState))} says something in the group that nobody asked for. The room goes quiet for four full seconds. Someone changes the subject. It still ends up in the recap.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -2);
            return { category: "drama", portraits: [a], text: `${boldText(a.preferredName(gameState))} has a moment in the villa that the cameras catch fully. The edit is careful. The comment section is not.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -2);
            return { category: "drama", portraits: [a], text: `${boldText(a.preferredName(gameState))} completely loses it in the backyard. Fully, dramatically, loudly. The villa clusters around them. Half of them are not helping.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -3);
            return { category: "drama", portraits: [a], locations: ["Bathroom"], text: `${boldText(a.preferredName(gameState))} clogs the only working toilet for the second time this week. The villa finds out before they can clean it up. The villa meeting that follows is not gentle.` };
        },
    },
    {
        category: "drama", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -2);
            return { category: "drama", portraits: [a], text: `${boldText(a.preferredName(gameState))} announces they are done with everybody and goes to sleep in the day room. They are back in the bedroom by midnight. Nobody says a word about it.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "drama", portraits: [a], text: `${boldText(a.preferredName(gameState))} finally says the thing everyone has been circling for a week. Room goes silent. Half of them are relieved somebody did.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 2);
            return { category: "drama", portraits: [a], text: `${boldText(a.preferredName(gameState))} walks out mid argument, sits by the pool for ten minutes, comes back and apologises to the room. Not the ending anyone expected.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -1);
            return { category: "drama", portraits: [a], text: `${boldText(a.preferredName(gameState))} answers a completely normal question like it was an accusation. The villa clocks how tightly wound they have got.` };
        },
    },
    // pair
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -2);
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState);
            return { category: "drama", portraits: [a], locations: ["Bathroom"], text: `${boldText(aN)} vents into the bathroom mirror about the Big Brother house, certain nobody can hear. {boldText(bN)} sure did.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} go at it in the kitchen loud enough for the whole Big Brother house to hear. It's not exactly the most pleasant background noise.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} catches their own name in a hallway conversation involving ${boldText(b.preferredName(gameState))}. Gets about five words. It is enough. The rest of the week is cold.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have a conversation in the garden that the mics do not catch. Both come back inside looking like they lost something. The villa knows something happened.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} makes a pointed comment about ${boldText(b.preferredName(gameState))}'s game in the group interview. Framed as just being honest. Nobody is buying it.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, 1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], locations: ["Storage Room"], text: `${boldText(a.preferredName(gameState))} pauses outside the storage room and hears ${boldText(b.preferredName(gameState))} brutally trashing them to other houseguests. ${a.preferredName(gameState)} walks out looking gutted, and the confrontation happens immediately.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], text: `The villa splits. ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} go at it and the villa has to pick a lane. The fallout lasts three days. Nobody is neutral about this one.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -1); applyEventPopularity(b, 1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} catches ${boldText(b.preferredName(gameState))} going through their corner of the room. The excuse does not land. Nobody in the villa is going to forget this happened.` };
        },
    },
    {
        category: "drama", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -2);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} loses it about ${boldText(b.preferredName(gameState))}'s snoring at three in the morning. Throws a pillow. Threatens to sleep in the kitchen. The villa is awake. The clip is brutal.` };
        },
    },
    {
        category: "drama", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            if (gameState.episode < 2) return null; const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -30); applyEventPopularity(a, -3);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} destroys ${boldText(b.preferredName(gameState))}'s snack stash in a rage when their name comes up in the vote chatter. Big Brother seizes the footage. The villa is silent for the rest of the night.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} gets up mid-conversation, pushes the chair back, and walks out of the room without a word. The door does not slam but everyone flinches anyway. ${boldText(b.preferredName(gameState))} is left mid-sentence.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} corners ${boldText(b.preferredName(gameState))} in the bathroom and accuses them of cheating in the last challenge. No proof. Just vibes. The villa overhears every word.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} spend twenty minutes arguing over whose turn it is to do the dishes. It escalates fast enough that neither of them remembers how it started.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} ruin a villa birthday party with a screaming match over the cake. Whoever the birthday was for is not even in the shot. The clip travels.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -3); applyEventPopularity(a, 1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} brings up something ${boldText(b.preferredName(gameState))} said back at the start, word for word. ${b.preferredName(gameState)} did not think anyone was keeping track. Somebody was.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} argue about who apologised last time. Neither can remember. They argue about that instead for another twenty minutes.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(b, 2);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} tries to make ${boldText(b.preferredName(gameState))} look small in front of the group. ${b.preferredName(gameState)} does not rise to it once. The room quietly picks a side.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 30); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have the blazing row everyone saw coming, then sit down twenty minutes later and sort it properly. Both look lighter for it.` };
        },
    },
    // pair (relationship)
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have not spoken in three days. The villa is not large enough for this to go unnoticed. The villa has started routing around them like traffic cones.` };
        },
    },
    {
        category: "drama", tags: ["clash"], run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false); if (!p) return null; const [a, b] = p;
            applyRelationship(gameState, a, b, -30); applyEventPopularity(a, 4); applyEventPopularity(b, 4);
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState);
            return { category: "drama", portraits: [...p], locations: ["Living Room"], text: `${boldText(aN)} and ${boldText(bN)} have been building toward this all week and it finally happens in the living room in front of everyone. It is LOUD. Both of them say things they absolutely mean. The house does not know whether to leave or pull up a chair. The clip becomes the most-shared moment of the week. Both of their fanbases go completely feral.`, confessional: { houseguests: p, tags: ["clash", "public"], type: "negative" } };
        },
    },
    {
        category: "drama", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} comes downstairs for dinner, sees ${boldText(b.preferredName(gameState))} is already seated, makes a plate to take upstairs. Does not explain. Does not look at them. The villa eats in complete silence.` };
        },
    },
    {
        category: "drama", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -30); applyEventPopularity(b, -2);
            return { category: "drama", portraits: [...p], text: `${boldText(b.preferredName(gameState))} blurts out a secret of ${boldText(a.preferredName(gameState))}'s out in the open at the dinner table, word for word. Everyone stops eating.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "drama", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} get assigned to laundry duty together and turn it into forty five minutes of pointed silence and aggressive folding. The villa notices. Nobody says anything.` };
        },
    },
    // group
    {
        category: "drama", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const size = randomInt(3, 5); const g = validGroup(splitIndex, gameState, size); if (!g) return null; const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const watchers = g.filter(c => c.id !== v.id && c.id !== tgt.id).slice(0, 3); if (!watchers.length) return null;
            applyRelationship(gameState, v, tgt, -20); watchers.forEach(w => { applyRelationship(gameState, w, v, -10); applyEventPopularity(v, -20); });
            const wBold = watchers.map(c => c.preferredName(gameState)); const wLast = wBold.pop();
            return { category: "drama", portraits: [v, tgt, ...watchers], locations: ["Kitchen"], text: `${boldText(v.preferredName(gameState))} goes at ${boldText(tgt.preferredName(gameState))} at the dinner table. Out loud. In front of everyone. ${boldText(wBold.join(', '))} and ${boldText(wLast!)} witness the whole thing. ${tgt.preferredName(gameState)} handles it better than they should have to. ${v.preferredName(gameState)} does not realise the room has turned until it is too late.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -1);
            return { category: "drama", portraits: [...t], text: `${boldText(a.preferredName(gameState))} makes a joke about ${boldText(b.preferredName(gameState))} in front of ${boldText(c.preferredName(gameState))} that gets a laugh from everyone except ${b.preferredName(gameState)}. ${b.preferredName(gameState)} leaves the room without a word. ${boldText(c.preferredName(gameState))} is left holding the silence.` };
        },
    },
    {
        category: "drama", timeOfDay: ["breakfast"], run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, -1)); applyGroupRelationship(gameState, g, -10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "drama", portraits: [...g], text: `${bold.join(', ')} and ${last} get into it over something that happened at breakfast. By the time it ends nobody can explain what breakfast had to do with it.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, randomInt(4, 6));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "drama", portraits: [...g], text: `${bold.join(', ')} and ${last} call a proper villa meeting and let everyone say the thing they have been sitting on. It is tense. It clears the air.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, -2)); applyGroupRelationship(gameState, g, -20);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "drama", portraits: [...g], text: `${bold.join(', ')} and ${last} split into two camps over a rumour none of them can source. The villa runs on it for three days anyway.` };
        },
    },
    {
        category: "drama", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 1));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "drama", portraits: [...g], text: `${bold.join(', ')} and ${last} all try to defuse the same argument at the same time and make it considerably worse. Eventually everyone just laughs.` };
        },
    },

    // EXERCISE
    // positive
    // solo
    {
        category: "exercise", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; a.addBuff({ stat: "physical", amount: 10, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} squeezes in a quick session before the house wakes up. Nothing flashy, just work. They head into the week feeling a step ahead.` };
        },
    },
    {
        category: "exercise", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.physical >= 6); if (!a) return null; a.addBuff({ stat: "physical", amount: 20, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} runs the villa through a training circuit out on the terrace. Half the house taps out early. ${a.preferredName(gameState)} does not.` };
        },
    },
    {
        category: "exercise", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; a.addBuff({ stat: "physical", amount: 30, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} puts themselves through a brutal session in the yard, the kind that leaves them shaking afterward. They walk away knowing exactly what they can do this week.` };
        },
    },
    {
        category: "exercise", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; a.addBuff({ stat: "physical", amount: 15, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} swims lengths until their arms give out, then sits on the steps working out how many they managed.` };
        },
    },
    {
        category: "exercise", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.stamina >= 6); if (!a) return null; a.addBuff({ stat: "physical", amount: 25, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} holds a wall sit against the garden fence for so long that people start timing it. They are still there when the timer stops.` };
        },
    },
    // pair
    {
        category: "exercise", type: "positive", timeOfDay: ["morning"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            a.addBuff({ stat: "physical", amount: 15, week: gameState.week }); b.addBuff({ stat: "physical", amount: 15, week: gameState.week });
            applyRelationship(gameState, a, b, 15);
            return { category: "exercise", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} start training together every morning. Neither will be the one who skips it first.` };
        },
    },
    {
        category: "exercise", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            a.addBuff({ stat: "physical", amount: 20, week: gameState.week });
            applyRelationship(gameState, a, b, 14); applyEventPopularity(a, 1);
            return { category: "exercise", portraits: [...p], locations: ["Backyard"], text: `${boldText(b.preferredName(gameState))} spots ${boldText(a.preferredName(gameState))} through a set they had no business finishing. ${a.preferredName(gameState)} finishes it.` };
        },
    },
    {
        category: "exercise", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            b.addBuff({ stat: "physical", amount: 20, week: gameState.week });
            applyRelationship(gameState, a, b, 16);
            return { category: "exercise", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} teaches ${boldText(b.preferredName(gameState))} how to actually breathe through a set instead of holding it. Small fix. Big difference.` };
        },
    },
    // group
    {
        category: "exercise", type: "positive", timeOfDay: ["morning"], run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => { x.addBuff({ stat: "physical", amount: 10, week: gameState.week }); });
            applyGroupRelationship(gameState, g, 10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "exercise", portraits: [...g], locations: ["Backyard"], text: `${bold.join(', ')} and ${last} run a circuit in the garden every morning this week. Half of them hate it. All of them keep turning up.` };
        },
    },
    {
        category: "exercise", type: "positive", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => { x.addBuff({ stat: "physical", amount: 15, week: gameState.week }); });
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "exercise", portraits: [...g], locations: ["Backyard"], text: `${bold.join(', ')} and ${last} set up a proper obstacle course out of garden furniture and run it until somebody's time is unbeatable.` };
        },
    },
    {
        category: "exercise", type: "positive", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => { x.addBuff({ stat: "physical", amount: 10, week: gameState.week }); applyEventPopularity(x, 1); });
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "exercise", portraits: [...g], locations: ["Backyard"], text: `${bold.join(', ')} and ${last} turn a stretching session into an hour of nonsense that somehow leaves all of them looser than when they started.` };
        },

    },
    // negative
    // solo
    {
        category: "exercise", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; a.addBuff({ stat: "physical", amount: -10, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} tweaks something small during a training session and spends the rest of the day favoring it. Nothing serious, just bad timing.` };
        },
    },
    {
        category: "exercise", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; a.addBuff({ stat: "physical", amount: -20, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} pushes past where they should have stopped and pulls something in the process. They will be competing at less than full strength this week.` };
        },
    },
    {
        category: "exercise", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; a.addBuff({ stat: "physical", amount: -30, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} goes too hard trying to prove something and comes away genuinely hurt. This week is going to be rough for them.` };
        },
    },
    {
        category: "exercise", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; a.addBuff({ stat: "physical", amount: -15, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} pulls something reaching for a bag of ice. Nothing dramatic. It just will not settle down all week.` };
        },
    },
    {
        category: "exercise", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; a.addBuff({ stat: "physical", amount: -20, week: gameState.week });
            return { category: "exercise", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} has not slept properly in four nights and has stopped pretending otherwise. They are running on nothing.` };
        },
    },
    // pair
    {
        category: "exercise", type: "negative", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            a.addBuff({ stat: "physical", amount: -15, week: gameState.week }); b.addBuff({ stat: "physical", amount: -15, week: gameState.week });
            applyRelationship(gameState, a, b, -12);
            return { category: "exercise", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} push each other into a competition neither should have entered. Both of them are wrecked for days.` };
        },
    },
    // group
    {
        category: "exercise", type: "negative", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => { x.addBuff({ stat: "physical", amount: -10, week: gameState.week }); });
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "exercise", portraits: [...g], locations: ["Backyard"], text: `${bold.join(', ')} and ${last} stay up until four for the third night running. Nobody is in any state to compete at anything.` };
        },
    },

    // RIVALRY
    // solo
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -2);
            return { category: "rivalry", portraits: [a], text: `${boldText(a.preferredName(gameState))} starts keeping a mental list of who has crossed them and is not subtle about the fact they are keeping it.` };
        },
    },
    // pair
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            return { category: "rivalry", portraits: [...p], locations: ["Bedroom"], text: `${boldText(a.preferredName(gameState))} calls ${boldText(b.preferredName(gameState))} a floater right in their face during a group conversation. ${boldText(b.preferredName(gameState))} tries defending ${b.pronoun("their")} game to everyone, to no avail of course.` };
        },
    },
    {
        category: "rivalry", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            const sA = a.stats.charisma + randomInt(-2, 2), sB = b.stats.charisma + randomInt(-2, 2);
            const win = sA >= sB ? a : b, lose = win.id === a.id ? b : a;
            const winN = win.preferredName(gameState), loseN = lose.preferredName(gameState);
            applyRelationship(gameState, a, b, -10); applyEventPopularity(win, 3); applyEventPopularity(lose, -1);
            return { category: "rivalry", portraits: [...p], locations: ["Backyard"], text: `During a lazy afternoon in the backyard, a playful debate turns into a head-to-head popularity poll between ${boldText(winN)} and ${boldText(loseN)}. ${winN} wins the room over effortlessly—and it's not even close. ${loseN} laughs it off on the couch, but clearly does not handle it very well...` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            const sA = a.stats.physical + a.stats.mental + randomInt(-2, 2), sB = b.stats.physical + b.stats.mental + randomInt(-2, 2);
            const win = sA >= sB ? a : b, lose = win.id === a.id ? b : a;
            applyRelationship(gameState, a, b, -10); applyEventPopularity(win, 3); applyEventPopularity(lose, -1);
            return { category: "rivalry", portraits: [...p], locations: ["Living Room", "Backyard"], text: `What started as a house activity becomes a competition between ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))}. {win.preferredName(gameState)} wins it by a <i>landslide</i> and {lose.preferredName(gameState)} is forced to smile through it. The clip goes online and shit happens.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} mentions to the group that they and ${boldText(b.preferredName(gameState))} are basically playing the same game. ${b.preferredName(gameState)} hears about it. That comparison is now a problem for them.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, 1); applyEventPopularity(b, -1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} tells the group that ${boldText(b.preferredName(gameState))} had an easy run this week and they are willing to say it to their face. ${b.preferredName(gameState)} is in the next room. They heard all of it.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1); applyEventPopularity(b, 1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} accuses ${boldText(b.preferredName(gameState))} of running the exact same strategy they were using first. ${b.preferredName(gameState)} says that's not a strategy, that's just common sense. ${a.preferredName(gameState)} is not satisfied with this answer.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "rivalry", portraits: [...p], text: `Both ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} try to be first to tell the group what happened. It turns into both of them talking at the same time in front of a very entertained audience. Nobody gets the full story. Everyone enjoys it.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            const sA = (a.stats?.charisma) + randomInt(-2, 2), sB = (b.stats.charisma) + randomInt(-2, 2);
            const win = sA >= sB ? a : b, lose = win.id === a.id ? b : a;
            applyRelationship(gameState, a, b, -10); applyEventPopularity(win, 2); applyEventPopularity(lose, -2);
            return { category: "rivalry", portraits: [...p], text: `An online ranking of the villa contestants drops. ${boldText(win.preferredName(gameState))} is well ahead of ${boldText(lose.preferredName(gameState))}. Both of them see the same list. The next twelve hours in the villa are chilly.` };
        },
    },
    {
        category: "rivalry", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} both want to take charge of dinner and neither will back down. The chicken is overcooked. The villa eats cold pasta. Both keep insisting they were right.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, 2); applyEventPopularity(b, -2);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} calls ${boldText(b.preferredName(gameState))} a floater to their face during a group chat. ${b.preferredName(gameState)} tries to defend their game. The defence is not convincing. The room knows it.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} both want the only mirror in the bathroom and both refuse to give. The standoff lasts forty-five minutes. The villa starts placing bets.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, 1); applyEventPopularity(b, -1);
            if (gameState.episode < 2) return null; return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have been quietly pitching opposite vote plans to the same person all week. The person finally tells them. Now they have to deal with each other.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            const sA = a.stats.mental + randomInt(-2, 2), sB = b.stats.mental + randomInt(-2, 2);
            const win = sA >= sB ? a : b, lose = win.id === a.id ? b : a;
            applyRelationship(gameState, a, b, -10); applyEventPopularity(win, 2); applyEventPopularity(lose, -1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} get into a genuine argument about villa trivia neither of them can actually prove. ${boldText(win.preferredName(gameState))} wins on confidence alone. ${lose.preferredName(gameState)} is still thinking of a comeback an hour later.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            const sA = a.stats.physical + randomInt(-2, 2), sB = b.stats.physical + randomInt(-2, 2);
            const win = sA >= sB ? a : b, lose = win.id === a.id ? b : a;
            applyRelationship(gameState, a, b, -10); applyEventPopularity(win, 2); applyEventPopularity(lose, -1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} challenge each other to a push-up contest that spirals out of control. ${boldText(win.preferredName(gameState))} wins by a mile. ${lose.preferredName(gameState)} insists it does not count.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -30); applyEventPopularity(a, -1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} starts copying ${boldText(b.preferredName(gameState))} back at them, tone and all, whenever they speak. It gets old fast.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} turn a normal pool game into something with genuine edge. Everyone stops to watch. Neither will call it.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(b, -2);
            return { category: "rivalry", portraits: [...p], text: `${boldText(b.preferredName(gameState))} tells the group ${boldText(a.preferredName(gameState))} has not won anything yet. ${a.preferredName(gameState)} hears it secondhand within the hour, which is how these things go.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have been at each other for weeks and then end up on the same side of a stupid argument. Neither of them knows what to do with that.` };
        },
    },
    // pair (relationship)
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false, true); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "rivalry", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} arrive at the backyard at nearly the exact same time. They're both looking - glaring? - at each other like it's a staring contest...` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false, true); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} throws shade at ${boldText(b.preferredName(gameState))} in the group interview. Deniable. Subtle. The kind you could technically call a compliment. ${b.preferredName(gameState)} fires back immediately. The internet picks a winner before the episode is even over.` };
        },
    },
    {
        category: "rivalry", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false, true); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))}'s passive-aggressive comment at breakfast earlier made it to a full argument at dinner now. Both look worse for it.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false, true); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, 3); applyEventPopularity(b, 3);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} both go for the same villa game and neither backs down. The villa pulls chairs over and watches. It becomes the moment of the week.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false, true); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, 2); applyEventPopularity(b, -1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} calls out ${boldText(b.preferredName(gameState))} directly in front of the group. No buildup, no warning. Just: "I think you should hear this from me directly." The villa goes so quiet you can hear the pool filter. ${b.preferredName(gameState)} does not flinch.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false, true); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "rivalry", portraits: [...p], text: `Big Brother moves things around and ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} are now sharing a room. Neither agrees to it. Neither moves out. The tension is physically visible to everyone in the villa.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const p = validRelationshipPair(splitIndex, gameState, false, true); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "rivalry", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} both claim credit for the group's win in a task neither of them actually led. The rest of the villa remembers it differently than either of them.` };
        },
    },
    // trio
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; applyRelationship(gameState, a, b, -10); applyRelationship(gameState, a, c, -10); applyEventPopularity(b, 1); applyEventPopularity(c, 1);
            return { category: "rivalry", portraits: [...t], text: `${boldText(a.preferredName(gameState))} sees ${boldText(b.preferredName(gameState))} and ${boldText(c.preferredName(gameState))} laughing in the corner and assumes it is about them. Storms over. It was not. It is now.` };
        },
    },
    {
        category: "rivalry", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t; applyRelationship(gameState, a, b, -10); applyEventPopularity(c, 1);
            return { category: "rivalry", portraits: [...t], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} both try to pull ${boldText(c.preferredName(gameState))} aside for a one on one the same afternoon. ${boldText(c.preferredName(gameState))} has to awkwardly juggle both. Neither ${a.preferredName(gameState)} nor ${b.preferredName(gameState)} appreciates finding out about the other.` };
        },
    },
    // group
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, -1)); applyGroupRelationship(gameState, g, -20);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "rivalry", portraits: [...g], text: `${bold.join(', ')} and ${last} spend the whole week comparing who has done more in here. Nobody wins. Everyone comes out of it smaller.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 1)); applyGroupRelationship(gameState, g, -10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "rivalry", portraits: [...g], text: `${bold.join(', ')} and ${last} turn a garden game into a genuine grudge match. It is very entertaining and slightly concerning.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, -2)); applyGroupRelationship(gameState, g, -10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "rivalry", portraits: [...g], text: `${bold.join(', ')} and ${last} all quietly decide the others are coasting. None of them say it out loud. All of them act like it.` };
        },
    },
    {
        category: "rivalry", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, -10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "rivalry", portraits: [...g], text: `${bold.join(', ')} and ${last} argue for an hour about who would actually win in a final. Nobody changes their mind. Everybody enjoys it.` };
        },
    },

    // ROMANCE
    // positive
    // solo
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 2);
            return { category: "romance", portraits: [a], text: `${boldText(a.preferredName(gameState))} admits out loud that ${a.pronoun("they")} caught feelings for someone and immediately regrets saying it. It's too late now.` };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "romance", portraits: [a], text: `${boldText(a.preferredName(gameState))} decides they are not doing any of this in here and says so plainly. Half the villa respects it. The other half does not believe it.` };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 1);
            return { category: "romance", portraits: [a], text: `${boldText(a.preferredName(gameState))} gets asked who they would pick if they had to and takes a very long time not answering.` };
        },

    },
    // pair (attracted)
    {
        category: "romance", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, 15); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} end up talking on the loungers long after everyone else has gone to bed. Nothing is said outright. Neither of them moves to leave.`, confessional: { houseguests: p, tags: ["late night"], type: "positive" } };
        },
    },
    {
        category: "romance", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} keeps finding reasons to sit next to ${boldText(b.preferredName(gameState))} tonight. ${b.preferredName(gameState)} keeps making room. The villa clocks it before either of them says a word.` };
        },
    },
    {
        category: "romance", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, 25); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `An inside joke from dinner turns into ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} whispering to each other across the room for the rest of the night. Big Brother is very interested.`, confessional: { houseguests: p, tags: ["late night", "romance"], type: "positive" } };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, randomInt(18, 22)); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} sneak off during the group's downtime and come back looking very pleased with themselves. Nobody buys the "just talking" line.` };
        },
    },
    {
        category: "romance", type: "positive", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, 15); applyEventPopularity(b, 2);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} brings ${boldText(b.preferredName(gameState))} a plate at dinner, and sticks around just a tad too long doing it...` };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} get caught matching outfits by complete accident and lean into the bit all day. It reads as more than a bit to everyone watching.` };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, 15); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} end up paired for a challenge rehearsal and neither of them is in a hurry to stop practicing after time's called.` };
        },
    },
    {
        category: "romance", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} end up alone in the hot tub, after everyone else has called it a night. The conversation goes places neither of them planned.`, confessional: { houseguests: p, tags: ["late night"], type: "positive" } };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, 25);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} pulls ${boldText(b.preferredName(gameState))} aside for what was supposed to be a strategy talk. Strategy does not really happen.` };
        },
    },
    {
        category: "romance", type: "positive", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, 15); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], locations: ["Kitchen"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} get stuck cleaning up after a chaotic group dinner together and somehow make it the best part of both their days.` };
        },
    },
    {
        category: "romance", type: "positive", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, 15);
            return { category: "romance", portraits: [...p], locations: ["Living Room"], text: `During a lazy afternoon in the living room, ${boldText(a.preferredName(gameState))} cannot stop looking at ${boldText(b.preferredName(gameState))}. A couple of housemates clock it. ${a.preferredName(gameState)} pretends not to notice.` };
        },
    },
    {
        category: "romance", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `A 2 AM snack run turns into ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} sitting on the kitchen floor talking until the sun comes up.`, confessional: { houseguests: p, tags: ["late night"], type: "positive" } };
        },
    },
    {
        category: "romance", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} end up loitering about in the backyard even after everyone else has clocked out for the night. Neither of them seem intent on heading to bed.`, confessional: { houseguests: p, tags: ["late night"], type: "positive" } };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, randomInt(4, 6)); applyEventPopularity(a, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} saves ${boldText(b.preferredName(gameState))} a seat at every single meal this week without ever mentioning it.` };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, randomInt(18, 22)); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} get caught out in the rain moving the garden furniture and end up laughing so hard neither of them moves anything.` };
        },
    },
    // group
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "romance", portraits: [...g], text: `${bold.join(', ')} and ${last} sit up ranking everyone's chances of finding something real in here. Brutal, funny, and nobody rates themselves.` };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, 9); if (!g) return null; g.forEach(x => applyEventPopularity(x, 1)); applyGroupRelationship(gameState, g, randomInt(4, 6));
            const bold = g.map(c => c.preferredName(gameState)).slice(0, 4); const last = bold.pop();
            return { category: "romance", portraits: [...g.slice(0, 4)], locations: ["Living Room", "Bedroom", "Backyard", "Kitchen"], text: `${boldText(bold.join(', '))} and ${last} start a house match-making session. The pairings they suggest range from {boldText(hgPreferredName(g[5]))} and {boldText(hgPreferredName(g[6]))} to {boldText(hgPreferredName(g[7]))} and {boldText(hgPreferredName(g[8]))}. It's a hilarious time.` };
        },
    },
    {
        category: "romance", type: "positive", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, randomInt(4, 6));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "romance", portraits: [...g], text: `${bold.join(', ')} and ${last} stage a villa wedding for two people who are not together. There are vows. There is a bin liner veil.` };
        },
    },
    // negative
    // solo
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -1);
            return { category: "romance", portraits: [a], text: `${boldText(a.preferredName(gameState))} spends the whole day thinking of how to start a conversation with someone... and never does.` };
        },
    },
    // pair (attracted)
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRomance(gameState, a, b, -20); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have the where is this going conversation far too early and it does not land well for either of them.` };
        },
    },
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20); applyEventPopularity(a, -2);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} makes a move on ${boldText(b.preferredName(gameState))} and gets gently, unmistakably shut down. ${a.preferredName(gameState)} plays it off in front of the house. The house doesn't buy it.` };
        },
    },
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -25); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have a real fight, over something neither of them will name later. Cold shoulders across the villa for the rest of the day.` };
        },
    },
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => !hasActiveShowmance(gameState, c.id)); if (!a) return null; const alive = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(c => c.id !== a.id && !hasActiveShowmance(gameState, c.id) && showmanceAttractionMatches(a, c)); if (alive.length < 2) return null;
            const b = randomPlayer(alive); const jealous = alive.filter(c => c.id !== b.id); const j = randomPlayer(jealous); if (!j) return null;
            applyRelationship(gameState, a, b, randomInt(4, 6)); applyRelationship(gameState, a, j, -20); applyEventPopularity(a, -1);
            return { category: "romance", portraits: [a, b, j], text: `${boldText(a.preferredName(gameState))} is caught flirting with ${boldText(b.preferredName(gameState))} by ${boldText(j.preferredName(gameState))}, who very clearly thought something was building there too. It is not a fun conversation later.` };
        },
    },
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -15);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} tries to plan a "just the two of us" moment with ${boldText(b.preferredName(gameState))} and it falls completely flat. Wrong timing, wrong mood, wrong everything. Both of them agree, silently, to pretend it didn't happen.` };
        },
    },
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} finds out ${boldText(b.preferredName(gameState))} has been downplaying whatever is going on between them to another housemate. It stings more than ${a.preferredName(gameState)} expected.` };
        },
    },
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -15); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} end up on opposite sides of a competition and the trash talk gets a little too real for two people who are supposedly just flirting.` };
        },
    },
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20);
            return { category: "romance", portraits: [...p], text: `The whole backyard can hear ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} bickering about who said what to whom. They don't look like they're backing down any time soon.` };
        },
    },
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const p = validAttractedPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -25); applyEventPopularity(b, -1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} overhears ${boldText(b.preferredName(gameState))} laughing off whatever is going on between them to another housemate. It is not a good look.` };
        },
    },
    {
        category: "romance", type: "negative", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, -1)); applyGroupRelationship(gameState, g, -10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "romance", portraits: [...g], text: `${bold.join(', ')} and ${last} get into it over whether anything in here counts as real. It gets sharper than any of them meant it to.` };
        },
    },
    // SABOTAGE
    // solo
    {
        category: "sabotage", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -3);
            return { category: "sabotage", portraits: [a], text: `${boldText(a.preferredName(gameState))} sets an alarm for 4am on somebody else's side of the room and goes back to sleep. Someone's gonna be zonked out all day...` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 2);
            return { category: "sabotage", portraits: [a], text: `${boldText(a.preferredName(gameState))} gets handed an easy chance to stitch somebody up and just does not take it. Tells nobody. It still gets around.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, -1);
            return { category: "sabotage", portraits: [a], text: `${boldText(a.preferredName(gameState))} starts a rumour so vague it cannot be traced and so specific it definitely came from them.` };
        },
    },
    // pair
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -25); applyEventPopularity(a, -2);
            return { category: "sabotage", portraits: [...p], text: `${boldText(a.preferredName(gameState))} uses ${boldText(b.preferredName(gameState))}'s toothbrush to clean the bathroom drain as a joke. It is not a joke. ${b.preferredName(gameState)} finds out an hour later. The villa hears the scream.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -22); applyEventPopularity(a, -2);
            return { category: "sabotage", portraits: [...p], text: `${boldText(a.preferredName(gameState))} tells ${boldText(b.preferredName(gameState))} the vote is going one way when they know full well it is going the other. ${b.preferredName(gameState)} finds out on the night.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -15); applyEventPopularity(a, -1); applyEventPopularity(b, 1);
            return { category: "sabotage", portraits: [...p], text: `${boldText(a.preferredName(gameState))} moves ${boldText(b.preferredName(gameState))}'s things into the worst bed in the villa while they are outside, then acts confused about it.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -18); applyEventPopularity(b, -1);
            return { category: "sabotage", portraits: [...p], text: `${boldText(a.preferredName(gameState))} gets ${boldText(b.preferredName(gameState))} to repeat something unwise in front of exactly the wrong person. Waits. Says nothing.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 15); applyEventPopularity(a, 2);
            return { category: "sabotage", portraits: [...p], text: `${boldText(a.preferredName(gameState))} warns ${boldText(b.preferredName(gameState))} that somebody is working against them, knowing it costs them to say it. ${b.preferredName(gameState)} does not forget that.` };
        },
    },
    // trio
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [v, r, tgt] = t;
            applyRelationship(gameState, r, tgt, -12); applyEventPopularity(v, -10);
            return { category: "sabotage", portraits: [...t], text: `${boldText(v.preferredName(gameState))} tells ${boldText(r.preferredName(gameState))} that ${boldText(tgt.preferredName(gameState))} called them a floater behind closed doors. ${tgt.preferredName(gameState)} did not. ${r.preferredName(gameState)} believes it anyway. The damage is real.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [v, a, b] = t;
            applyRelationship(gameState, a, b, -18); applyEventPopularity(v, -20);
            return { category: "sabotage", portraits: [...t], text: `${boldText(v.preferredName(gameState))} tells ${boldText(a.preferredName(gameState))} that ${boldText(b.preferredName(gameState))} has a final-two with someone else. Total fabrication. By the time the truth comes out, ${a.preferredName(gameState)} and ${b.preferredName(gameState)} have already cooled.` };
        },
    },
    // group
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, 4); if (!g) return null; g.forEach(x => applyEventPopularity(x, -2)); applyGroupRelationship(gameState, g, 8);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "sabotage", portraits: [...g], text: `${bold.join(', ')} and ${last} agree to feed one person a completely different version of the week. It works. It is also deeply unpleasant to watch.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, 4); if (!g) return null; g.forEach(x => applyEventPopularity(x, -1)); applyGroupRelationship(gameState, g, -15);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "sabotage", portraits: [...g], text: `${bold.join(', ')} and ${last} each try to set the others up in the same week. All of it lands at once. None of it works.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, 4); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, 10);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "sabotage", portraits: [...g], text: `${bold.join(', ')} and ${last} work out somebody has been playing them off each other and compare notes instead of turning on one another.` };
        },
    },
    {
        category: "sabotage", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, 4); if (!g) return null; g.forEach(x => applyEventPopularity(x, -1)); applyGroupRelationship(gameState, g, -5);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "sabotage", portraits: [...g], text: `${bold.join(', ')} and ${last} spend the night trying to work out who moved the nomination whiteboard. It was one of them. Nobody confesses.` };
        },
    },
    // villain
    {
        category: "sabotage", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -20); applyEventPopularity(tgt, -3); applyEventPopularity(v, -4);
            return { category: "sabotage", portraits: [v, tgt], locations: ["Backyard"], text: `${boldText(vN)} floats a rumor in the backyard that ${boldText(tN)}'s backstory isn't entirely true. It spreads through every room in the house before dinner. By the end of the afternoon, ${tN} compares notes with everyone and traces the lie straight back to ${vN}. ${vN}'s frantic damage-control tour only makes them look guiltier.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null; const third = validSolo(splitIndex, gameState, c => c.id !== v.id && c.id !== tgt.id); if (!third) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState), thN = third.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -15); applyRelationship(gameState, third, tgt, -12);
            return { category: "sabotage", portraits: [v, tgt, third], text: `${boldText(vN)} gets ${boldText(tN)} alone and spends fifteen deliberate minutes on a very specific breakdown of everything ${boldText(tN)} is and is not in this villa. ${thN} files it away. Relationships shift without anyone knowing why.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const tN = tgt.preferredName(gameState); applyRelationship(gameState, v, tgt, -18); applyEventPopularity(tgt, -8); applyEventPopularity(v, -2);
            return { category: "sabotage", portraits: [v, tgt], text: `${boldText(v.preferredName(gameState))} repeats something ${boldText(tgt.preferredName(gameState))} said but in a completely different context. ${tN} finds out from the villa's reaction, not from being told directly. The damage is already done.` };
        },
    },
    {
        category: "sabotage", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const tN = tgt.preferredName(gameState); applyRelationship(gameState, v, tgt, -8); applyEventPopularity(v, -1);
            return { category: "sabotage", portraits: [v, tgt], text: `${boldText(v.preferredName(gameState))} corners ${boldText(tgt.preferredName(gameState))} the night before a big day and delivers a detailed, sincere-sounding breakdown of every mistake ${tN} is making. It is framed as support. ${tN} goes to bed overthinking everything.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -18); applyEventPopularity(v, -3); applyEventPopularity(tgt, -1);
            return { category: "sabotage", portraits: [v, tgt], text: `${boldText(vN)} makes a big public point of questioning ${boldText(tN)}'s motives in front of the group. The move is too obvious. The villa sees it. Viewers see it. Both numbers drop.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null; const ally = validSolo(splitIndex, gameState, c => c.id !== v.id && c.id !== tgt.id); if (!ally) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState), aN = ally.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -10); applyRelationship(gameState, ally, tgt, -15); applyRelationship(gameState, v, ally, 5);
            return { category: "sabotage", portraits: [v, tgt, ally], text: `${boldText(vN)} works on ${boldText(aN)} quietly all week. Small comments, selective edits on the truth. By the end of it ${aN} is keeping distance from ${boldText(tN)} without knowing exactly why.` };
        },
    },
    {
        category: "sabotage", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const ok = Math.random() < 0.45; const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            applyRelationship(gameState, v, tgt, ok ? -15 : -8);
            if (!ok) applyEventPopularity(v, -4);
            return {
                category: "sabotage", portraits: [v, tgt], locations: ["Lounge"], text: ok
                    ? `${boldText(vN)} keeps ${boldText(tN)} talking in the lounge until well past 2am. Question after question. ${tN} eventually clocks the game but the damage is done.`
                    : `${boldText(vN)} tries to run out ${boldText(tN)}'s night. ${tN} wraps it up early with a smile: "early start tomorrow." ${vN} sits there alone.`
            };
        },
    },
    {
        category: "sabotage", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -20); applyEventPopularity(tgt, -2); applyEventPopularity(v, -4);
            return { category: "sabotage", portraits: [v, tgt], locations: ["Kitchen"], text: `${boldText(vN)} plants an unflattering story about ${boldText(tN)} during a late-night kitchen hangout—knowing the live feeds will pick up every word. The house reaction is cold, and the source is obvious to anyone paying attention. Nobody comes out of it well.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null; const ally = validSolo(splitIndex, gameState, c => c.id !== v.id && c.id !== tgt.id); if (!ally) return null;
            const tN = tgt.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -12); applyRelationship(gameState, ally, tgt, -6);
            return { category: "sabotage", portraits: [v, tgt, ally], text: `${boldText(v.preferredName(gameState))} walks directly into a conversation between ${boldText(tN)} and ${boldText(ally.preferredName(gameState))} and does not stop talking until the other person leaves. ${tN} watches the whole thing happen in real time.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null; const third = validSolo(splitIndex, gameState, c => c.id !== v.id && c.id !== tgt.id); if (!third) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState), thN = third.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -18); applyRelationship(gameState, third, tgt, -12); applyEventPopularity(tgt, -2);
            return { category: "sabotage", portraits: [v, tgt, third], text: `${boldText(vN)} casually drops into conversation that ${boldText(tN)} said something they absolutely did not say about ${boldText(thN)}. It gets back to everyone within the hour. ${tN} is furious and the denial just makes it worse.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -14); applyEventPopularity(v, -1);
            return { category: "sabotage", portraits: [v, tgt], text: `${boldText(vN)} makes a "joke" at ${boldText(tN)}'s expense in the group setting. The delivery is light. The actual content is not. The villa laughs nervously. ${tN} smiles through it. The confessional tells a different story.`, confessional: { houseguests: [tgt, v], speaker: tgt, type: "negative", tags: ["sabotage", "shade", "clash"] } };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -8); applyEventPopularity(tgt, -1);
            return { category: "sabotage", portraits: [v, tgt], text: `${boldText(vN)} is reportedly asleep when ${boldText(tN)} has a conversation in the room. ${vN} is not asleep. What they hear becomes currency for the rest of the week.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            if (gameState.episode < 2) return null;
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -16); applyEventPopularity(v, -3);
            return { category: "sabotage", portraits: [v, tgt], text: `${boldText(vN)} tries to move votes against ${boldText(tN)} in a group setting. It is too aggressive and everyone in the room can see the machinery. ${vN} loses ground instead of gaining it. ${tN} says nothing and lets it happen.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            applyRelationship(gameState, v, tgt, -24); applyEventPopularity(v, -2);
            return { category: "sabotage", portraits: [v, tgt], text: `${boldText(vN)} hides ${boldText(tN)}'s comp gear before the next competition, then claims ${v.pronoun("they")} can help ${v.pronoun("them")} look for them. ${tN} later finds it themselves under ${vN}'s pillow.` };
        },
    },
    {
        category: "sabotage", timeOfDay: ["morning"], run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            applyRelationship(gameState, v, tgt, -8); applyEventPopularity(tgt, -1);
            return { category: "sabotage", portraits: [v, tgt], text: `${boldText(v.preferredName(gameState))} resets the only clock in the villa an hour early and says nothing. ${boldText(tgt.preferredName(gameState))} wakes up thinking they slept in and spends the morning apologizing for a mistake they never made.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null; const third = validSolo(splitIndex, gameState, c => c.id !== v.id && c.id !== tgt.id); if (!third) return null;
            applyRelationship(gameState, tgt, third, -12); applyRelationship(gameState, v, tgt, -4);
            return { category: "sabotage", portraits: [v, tgt, third], text: `${boldText(v.preferredName(gameState))} swaps the name tags on the snack shelf so ${boldText(tgt.preferredName(gameState))}'s hidden stash reads as ${boldText(third.preferredName(gameState))}'s. ${third.preferredName(gameState)} gets blamed for eating it first. ${v.preferredName(gameState)} watches the fallout from the couch.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null;
            applyRelationship(gameState, v, tgt, -6); applyEventPopularity(tgt, -1);
            return { category: "sabotage", portraits: [v, tgt], locations: ["Living Room", "Bedroom", "Kitchen", "Backyard"], text: `${boldText(v.preferredName(gameState))} swaps ${boldText(tgt.preferredName(gameState))}'s drink with flat seltzer right before a confessional. ${tgt.preferredName(gameState)} takes a huge sip mid-sentence, tries to play it cool, and never quite figured out why it tasted so weird.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validTarget(splitIndex, gameState, v); if (!tgt) return null; const scape = validSolo(splitIndex, gameState, c => c.id !== v.id && c.id !== tgt.id); if (!scape) return null;
            applyRelationship(gameState, tgt, scape, -18); applyRelationship(gameState, v, tgt, -4); applyEventPopularity(v, -1);
            return { category: "sabotage", portraits: [v, tgt, scape], text: `${boldText(v.preferredName(gameState))} tells ${boldText(tgt.preferredName(gameState))} that ${boldText(scape.preferredName(gameState))} was talking trash about them to the cameras when no one else was around. It was actually ${v.preferredName(gameState)}. ${tgt.preferredName(gameState)} confronts the wrong person entirely.` };
        },
    },
    {
        category: "sabotage", run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const tgt = validFrameTarget(splitIndex, gameState, v); if (!tgt) return null;
            const vN = v.preferredName(gameState), tN = tgt.preferredName(gameState);
            const _ch = v.stats.charisma;
            const _ok = Math.random() < Math.max(0.15, Math.min(0.85, 0.3 + (_ch / 10) * 0.55));
            if (_ok) {
                applyHouseRelationship(splitIndex, gameState, tgt, -12); applyRelationship(gameState, v, tgt, -8); applyEventPopularity(tgt, -2);
                const text = Math.random() < 0.5
                    ? `${boldText(vN)} carefully repositions ${boldText(tN)} as the problem in every conversation this week. By the end nobody can point to a single moment — but the feeling is there.`
                    : `${boldText(vN)} drops just enough about ${boldText(tN)} to the right people. No one source, no one conversation. The house just collectively cools on ${tN} without knowing why.`;
                return { category: "sabotage", portraits: [v, tgt], text: text };
            } else {
                applyHouseRelationship(splitIndex, gameState, v, -12); applyRelationship(gameState, v, tgt, -12); applyEventPopularity(v, -3);
                const text = Math.random() < 0.5
                    ? `${boldText(vN)} pushes too hard to make ${boldText(tN)} the villain. The villa starts wondering why ${vN} is so invested. The framing falls apart. ${vN} ends the week worse off than ${tN}.`
                    : `${boldText(vN)}'s attempt to quietly turn the house against ${boldText(tN)} gets back to too many people. The villa loses trust in ${vN} faster than it ever would have in ${tN}.`;
                return { category: "sabotage", portraits: [v, tgt], text: text };
            }
        },
    },

    // SHOWMANCE (STATUS)
    // positive
    // pair (showmance)
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} are the couple everyone in the villa is rooting for this week. It shows.` };
        },
    },
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 25);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have an earnest talk about where things stand between them. Thanks to that, their bond grows ever stronger.`, confessional: { houseguests: p, tags: "heart-to-heart" } };
        },
    },
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 15); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} publicly has ${boldText(b.preferredName(gameState))}'s back in a Big Brother house disagreement, no hesitation. ${b.preferredName(gameState)} notices.` };
        },
    },
    {
        category: "showmance", type: "positive", timeOfDay: ["morning"], run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(18, 22)); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "romance", portraits: [...p], locations: ["Living Room", "Kitchen", "Bedroom", "backyard"], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} spend the whole morning being disgustingly sweet to each other. Nobody has the heart to interrupt them.` };
        },
    },
    {
        category: "showmance", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(10, 12));
            return { category: "romance", portraits: [...p], text: `Late at night in the pantry, ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} start a running inside joke that only the two of them get. It becomes the highlight of both their weeks.` };
        },
    },
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 25); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} vouches hard for ${boldText(b.preferredName(gameState))} the moment their name comes up as a target. The house notices how far they're willing to go.` };
        },
    },
    {
        category: "showmance", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `A slow song comes on during a group hangout and ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} do not let go of each other for the rest of the night.` };
        },
    },
    {
        category: "showmance", type: "positive", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 15);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} get stuck cooking a chaotic group dinner together and somehow make it feel like a date.` };
        },
    },
    {
        category: "showmance", type: "positive", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(4, 6)); applyEventPopularity(a, 2);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} spends the whole afternoon defending the showmance to people who did not ask. ${b.preferredName(gameState)} has no idea.` };
        },
    },
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} gives up their spot in a villa game so ${boldText(b.preferredName(gameState))} can play instead. Makes nothing of it.` };
        },
    },
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyEventPopularity(a, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} gets asked whether it is real and answers honestly instead of doing the bit. It is a decent answer.` };
        },
    },
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, 25); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} work out they have been planning the same thing for after all this without ever having said it out loud.` };
        },
    },
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} spend a whole day apart on purpose and both admit afterwards it was probably good for them.` };
        },
    },
    // pair (showmance) + group
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; const g = validGroup(splitIndex, gameState, randomInt(3, 5), c => p.every(hg => c.id !== hg.id)); if (!g) return null; applyRelationship(gameState, a, b, 15); g.forEach(x => applyEventPopularity(x, 1));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "romance", portraits: [a, b, ...g], text: `${bold.join(', ')} and ${last} corner ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} for a full interrogation about the showmance. Both of them hold up well.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; const g = validGroup(splitIndex, gameState, randomInt(3, 5), c => p.every(hg => c.id !== hg.id)); if (!g) return null; applyRelationship(gameState, a, b, -15); g.forEach(x => applyEventPopularity(x, 1));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "romance", portraits: [a, b, ...g], text: `${bold.join(', ')} and ${last} start openly taking bets on how long ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} last. It gets back to both of them.` };
        },
    },
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; const g = validGroup(splitIndex, gameState, randomInt(3, 5), c => p.every(hg => c.id !== hg.id)); if (!g) return null; applyRelationship(gameState, a, b, randomInt(10, 12)); applyEventPopularity(a, 1); applyEventPopularity(b, 1);
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "romance", portraits: [a, b, ...g], text: `${bold.join(', ')} and ${last} throw ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} a villa anniversary for no particular milestone. There is a certificate.` };
        },
    },
    {
        category: "showmance", type: "positive", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; const g = validGroup(splitIndex, gameState, randomInt(3, 5), c => p.every(hg => c.id !== hg.id)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 1));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "romance", portraits: [a, b, ...g], text: `${bold.join(', ')} and ${last} spend an evening arguing about whether ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} would have found each other on the outside. No conclusion.` };
        },

    },
    // neutral
    {
        category: "showmance", type: "neutral", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} keep doing what they're doing. Nothing new to report. Still very much a thing.` };
        },
    },
    {
        category: "showmance", type: "neutral", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have settled into a routine. Comfortable, unremarkable, steady.` };
        },
    },
    {
        category: "showmance", type: "neutral", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            return { category: "romance", portraits: [...p], text: `Quiet time for ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))}. They're around each other as usual. Nothing to flag either way.` };
        },
    },
    {
        category: "showmance", type: "neutral", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} sit through another full house dinner together, hands linked under the table. Business as usual.` };
        },
    },
    {
        category: "showmance", type: "neutral", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} split the chore list like it's nothing. Same routine, same each other, week after week.` };
        },

    },
    // negative
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -25); applyEventPopularity(a, -1); applyEventPopularity(b, -1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} have the same argument for the third time this week. Neither of them is even angry any more.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} realise they have completely different ideas about what happens to this on the outside.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -15); applyEventPopularity(a, -1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} goes quiet on ${boldText(b.preferredName(gameState))} for a full day and will not say what it is about. It is about something.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} snap at each other over something small. It blows over, but it was there in front of everyone.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -25); applyEventPopularity(a, -1);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} spends the day glued to the rest of the house instead of ${boldText(b.preferredName(gameState))}. ${b.preferredName(gameState)} clocks it and says nothing. For now.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -30);
            return { category: "romance", portraits: [...p], text: `Game talk turns into a real argument between ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} about who's actually running their partnership. Neither backs down.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -15);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} barely speak today. Nothing happened, exactly. It just feels different.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -25);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} disagree about who to target next and it turns into something bigger than either of them intended.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20);
            return { category: "romance", portraits: [...p], text: `${boldText(b.preferredName(gameState))} campaigns against someone ${boldText(a.preferredName(gameState))} actually likes and {a.preferredName(gameState)} cannot let it go. The tension follows them for the rest of the day.` };
        },
    },
    {
        category: "showmance", type: "negative", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -15);
            return { category: "romance", portraits: [...p], text: `${boldText(a.preferredName(gameState))} spends a whole afternoon deep in strategy talk with someone else while ${boldText(b.preferredName(gameState))} watches from across the room.` };
        },
    },
    {
        category: "showmance", type: "negative", run: (splitIndex, gameState) => {
            const p = validShowmancePair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -20);
            return { category: "romance", portraits: [...p], text: `A joke ${boldText(a.preferredName(gameState))} makes about their showmance gets back to ${boldText(b.preferredName(gameState))} out of context. It does not land the way {a.preferredName(gameState)} meant it.` };
        },
    },

    // SPOTLIGHT
    // solo
    {
        category: "spotlight", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 2);
            return { category: "spotlight", portraits: [a], text: `${boldText(a.preferredName(gameState))} gets openly written off by half the villa this week and says nothing. Just gets on with it. It reads well.` };
        },
    },
    {
        category: "spotlight", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "spotlight", portraits: [a], text: `${boldText(a.preferredName(gameState))} refuses to pile on when the group turns on somebody. Stands there and says they are not doing this. The room shifts.` };
        },
    },
    {
        category: "spotlight", type: "neutral", timeOfDay: ["afternoon"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 5);
            return { category: "spotlight", portraits: [a], text: `A clip of ${boldText(a.preferredName(gameState))} just being themselves in the villa goes out without warning. No setup, no staging. By afternoon it has more engagement than the official show account. Nobody manufactured it.` };
        },
    },
    {
        category: "spotlight", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const swing = Math.random() < 0.6 ? 4 : -3; applyEventPopularity(a, swing);
            return {
                category: "spotlight", portraits: [a], text: swing > 0
                    ? `An old post from ${boldText(a.preferredName(gameState))} resurfaces. Fans dig it up and the response is overwhelmingly warm.`
                    : `An old post from ${boldText(a.preferredName(gameState))} resurfaces. Some fans are charmed. A louder group is not.`
            };
        },
    },
    {
        category: "spotlight", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.charisma >= 7); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "spotlight", portraits: [a], text: `A fan account posts a supercut of every ${boldText(a.preferredName(gameState))} moment from the season so far. Four and a half minutes. Quarter million views by morning. Nobody in the villa knows yet.` };
        },
    },
    {
        category: "spotlight", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const swing = Math.random() < 0.65 ? 5 : -2; applyEventPopularity(a, swing);
            return {
                category: "spotlight", portraits: [a], text: swing > 0
                    ? `A message from home for ${boldText(a.preferredName(gameState))} airs in the recap. Viewer response is immediate and warm.`
                    : `A message from home for ${boldText(a.preferredName(gameState))} airs. The intention was sweet. The execution was slightly off. The comment section is not entirely unkind but they are comments.`
            };
        },
    },
    {
        category: "spotlight", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "spotlight", portraits: [a], text: `${boldText(a.preferredName(gameState))}'s reaction to the week's events is caught on camera and goes instantly viral. Not meanly. They have become a meme but the affection behind it is real. ${a.preferredName(gameState)} does not know yet.` };
        },
    },
    {
        category: "spotlight", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null;
            const others = g.filter(c => c.id !== a.id); applyEventPopularity(a, 3); others.forEach(x => { applyEventPopularity(x, 1); applyRelationship(gameState, a, x, randomInt(4, 6)); });
            return { category: "spotlight", portraits: [a, ...others], text: `${boldText(a.preferredName(gameState))} does an impression of someone in the villa. The villa loses it. The person being impersonated is also laughing. It is the loosest, most human the villa has felt all week.` };
        },
    },
    {
        category: "spotlight", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "spotlight", portraits: [a], text: `${boldText(a.preferredName(gameState))} has been counted out all week. The moment they stop managing that perception is the moment the cameras find something worth filming. The villa votes them their favourite person of the week.` };
        },
    },
    {
        category: "spotlight", type: "neutral", run: (splitIndex, gameState) => {
            const size = randomInt(3, 5); const a = validSolo(splitIndex, gameState); if (!a) return null; const g = validGroup(splitIndex, gameState, size); if (!g) return null;
            const others = g.filter(c => c.id !== a.id); applyEventPopularity(a, 3); others.forEach(x => applyEventPopularity(x, 1));
            return { category: "spotlight", portraits: [a, ...others], text: `${boldText(a.preferredName(gameState))} says something completely throwaway in a group conversation. The villa repeats it back within the hour. By end of the week it is the villa's catchphrase and ${a.preferredName(gameState)} cannot explain how.` };
        },
    },
    {
        category: "spotlight", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "spotlight", portraits: [a], text: `A celebrity fan account posts a viral shoutout praising ${boldText(a.preferredName(gameState))}, causing ${a.pronoun("their")} online following to skyrocket overnight while ${a.pronoun("they")} remain completely oblivious inside the house.` };
        },
    },
    {
        category: "spotlight", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.stats.charisma >= 7); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "spotlight", portraits: [a], text: `${boldText(a.preferredName(gameState))} improvises a full toast at a random villa dinner and it is somehow the most quotable thing said all season. Clips of just the toast start circulating on their own.` };
        },
    },
    {
        category: "spotlight", timeOfDay: ["evening"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "spotlight", portraits: [a], text: `${boldText(a.preferredName(gameState))} tells a story at dinner that has the entire table gone. Perfect timing, perfect ending. They know exactly what they just did.` };
        },
    },
    {
        category: "spotlight", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null;
            applyHouseRelationship(splitIndex, gameState, a, -2); applyEventPopularity(a, -2);
            return { category: "spotlight", portraits: [a], text: `${boldText(a.preferredName(gameState))} tries to steer a room conversation onto ${a.pronoun("themselves")} with a dramatic story. The room's tuning ${a.pronoun("them")} out.` };
        },
    },
    {
        category: "spotlight", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 2);
            return { category: "spotlight", portraits: [a], text: `${boldText(a.preferredName(gameState))} says one line about why they are still here that lands harder than anything else said this week.` };
        },
    },
    {
        category: "spotlight", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; applyEventPopularity(a, 3);
            return { category: "spotlight", portraits: [a], text: `${boldText(a.preferredName(gameState))} has been quiet for days and then says exactly the right thing at exactly the right moment. Everyone turns.` };
        },
    },
    // pair
    {
        category: "spotlight", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(4, 6)); applyEventPopularity(a, 3); applyEventPopularity(b, 3);
            return { category: "spotlight", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} are caught having a genuinely funny unscripted moment by the pool. Nobody planned it. It is the most-shared clip of the week.` };
        },
    },
    {
        category: "spotlight", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(4, 6)); applyEventPopularity(a, 3); applyEventPopularity(b, 3);
            return { category: "spotlight", portraits: [...p], text: `${boldText(a.preferredName(gameState))} pranks ${boldText(b.preferredName(gameState))} with a fake elimination announcement that fools the whole villa for ninety seconds. ${b.preferredName(gameState)}'s reaction is the clip of the season. Both of them are everywhere.` };
        },
    },
    {
        category: "spotlight", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            const success = a.stats.mental >= 5 && b.stats.mental >= 5; applyRelationship(gameState, a, b, randomInt(4, 6)); applyEventPopularity(a, success ? 15 : randomInt(18, 22)); applyEventPopularity(b, success ? 10 : randomInt(18, 22));
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState);
            return {
                category: "spotlight", portraits: [...p], text: success
                    ? `${boldText(aN)} and ${boldText(bN)} sing their hearts out at movie night and realize they make for a pretty good duet.`
                    : `${boldText(aN)} and ${boldText(bN)} attempt a duet at movie night - which, funny enough, they couldn't sing. It's not like the two particularly mind, anyhow.`
            };
        },
    },
    {
        category: "spotlight", timeOfDay: ["breakfast"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p;
            const success = a.stats.charisma >= 4 && b.stats.charisma >= 4; applyRelationship(gameState, a, b, success ? 10 : -10); applyEventPopularity(a, success ? 20 : -10); applyEventPopularity(b, success ? 20 : -10);
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState);
            return {
                category: "spotlight", portraits: [...p], text: success
                    ? `${boldText(aN)} and ${boldText(bN)} do a bit together at breakfast that ends up being a hit amongst the table. The two could not be happier.`
                    : `${boldText(aN)} and ${boldText(bN)} try doing a bit together at breakfast. ${aN} messes one thing up, then ${bN} screws over another, and the entire routine inevitably falls flat on its face. It was an overall humiliating way to start the day.`
            };
        },
    },
    {
        category: "spotlight", type: "neutral", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyEventPopularity(a, 3); applyEventPopularity(b, -1);
            return { category: "spotlight", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} tell the same story at the same table an hour apart. Only one version is getting repeated.` };
        },
    },
    {
        category: "spotlight", type: "positive", run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, randomInt(10, 12)); applyEventPopularity(b, 3);
            return { category: "spotlight", portraits: [...p], text: `${boldText(a.preferredName(gameState))} steps back mid conversation and lets ${boldText(b.preferredName(gameState))} finish the point. ${b.preferredName(gameState)} lands it. {a.preferredName(gameState)} did that on purpose.` };
        },
    },
    {
        category: "spotlight", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const p = validPair(splitIndex, gameState); if (!p) return null; const [a, b] = p; applyRelationship(gameState, a, b, -10); applyEventPopularity(a, 2); applyEventPopularity(b, 2);
            return { category: "spotlight", portraits: [...p], text: `${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} spend the whole night trying to outdo each other in front of the group. Both of them come out of it looking good.` };
        },
    },
    // trio
    {
        category: "spotlight", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const t = validTrio(splitIndex, gameState); if (!t) return null; const [a, b, c] = t;
            const success = (a.stats.mental + b.stats.mental + c.stats.mental / 3) >= 4; t.forEach(x => applyEventPopularity(x, success ? 2 : -1.5));
            const text1 = success ? `finishing the final note perfectly on a song that they hadn't even heard about until now.` : `fumbling the entire song - from start to finish, no less. This likely won't go over well with fans...`
            return { category: "spotlight", portraits: [...t], locations: ["Lounge", "Bedroom"], text: `${boldText(a.preferredName(gameState))}, ${boldText(b.preferredName(gameState))}, and ${boldText(c.preferredName(gameState))} stage an impromptu karaoke night that ends with all three of them ${text1}` };
        },
    },
    // group
    {
        category: "spotlight", type: "positive", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "spotlight", portraits: [...g], text: `${bold.join(', ')} and ${last} put on a talent show with no talent involved. It goes on far too long. It is the best thing that happens all week.` };
        },
    },
    {
        category: "spotlight", type: "positive", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, randomInt(4, 6));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "spotlight", portraits: [...g], text: `${bold.join(', ')} and ${last} get the whole villa doing a routine they made up in about nine minutes. Somehow it is word perfect by the end.` };
        },
    },
    {
        category: "spotlight", type: "neutral", run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, -1));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "spotlight", portraits: [...g], locations: ["Living Room", "Backyard"], text: `${bold.join(', ')} and ${last} all try to have a conversation while speaking at the same time. No one can get a full sentence out, and it ends up becoming a pain to sit through.` };
        },
    },
    {
        category: "spotlight", type: "positive", timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const g = validGroup(splitIndex, gameState, randomInt(3, 5)); if (!g) return null; g.forEach(x => applyEventPopularity(x, 2)); applyGroupRelationship(gameState, g, randomInt(4, 6));
            const bold = g.map(c => c.preferredName(gameState)); const last = bold.pop();
            return { category: "spotlight", portraits: [...g], locations: ["Living Room", "Backyard"], text: `${bold.join(', ')} and ${last} all stay up doing impressions of each other until somebody's laughter is loud enough to wake the house up.` };
        },
    },

    // special
    // age-restricted
    {
        category: "spotlight", type: "neutral", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.age >= 18); if (!a) return null; applyEventPopularity(a, 4);
            return { category: "spotlight", portraits: [a], locations: ["Backyard"], text: `${boldText(a.preferredName(gameState))} hops in the pool fully clothed for a dare. The thirst comments alone could fuel a small city.` };
        },
    },

    // phases
    // preVetoComp
    {
        category: "drama", tags: ["preVetoComp"], run: (splitIndex, gameState) => {
            const nom = validSolo(splitIndex, gameState, c => c.nominee.isNominated); if (!nom) return null;
            const latestNom = nom.nominee.nominatedBy[nom.nominee.nominatedBy.length - 1]; if (!latestNom?.nominatorId) return null;
            const hoh = getHouseguestById(gameState, latestNom.nominatorId); if (!hoh || hoh.isEvicted || hoh.id === nom.id || !hoh.hoh.isHoH) return null;
            const nN = nom.preferredName(gameState), hN = hoh.preferredName(gameState); applyRelationship(gameState, nom, hoh, -15);
            return { category: "drama", portraits: [nom, hoh], locations: ["Living Room", "Kitchen", "Backyard"], text: `Still fuming from the Nomination Ceremony, ${boldText(nN)} confronts ${boldText(hN)} for blindsiding them. It's not a fun time for the several who happened to witness it.` };
        },
    },
    {
        category: "communal", tags: ["preVetoComp"], run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState); if (!a) return null; const nom = validSolo(splitIndex, gameState, c => c.id !== a.id && c.nominee.isNominated); if (!nom) return null;
            const aN = a.preferredName(gameState), nN = nom.preferredName(gameState); applyRelationship(gameState, a, nom, 5);
            return { category: "communal", portraits: [a, nom], locations: ["Living Room", "Kitchen", "Bedroom", "Backyard"], text: `${boldText(aN)} consoles ${boldText(nN)} in the bedroom while secretly celebrating that they aren't on the block.` };
        },
    },
    {
        category: "exercise", tags: ["preVetoComp"], timeOfDay: ["night"], run: (splitIndex, gameState) => {
            const nom = validSolo(splitIndex, gameState, c => c.nominee.isNominated); if (!nom) return null;
            const nN = nom.preferredName(gameState); nom.addBuff({ stat: "mental", amount: 15, week: gameState.week });
            return { category: "exercise", portraits: [nom], locations: ["Living Room", "Kitchen", "Bedroom", "Backyard"], text: `${boldText(nN)} spends all night quizzing themselves on past evictions and competition days ahead of the Veto draw.` };
        },
    },

    // preEviction
    {
        category: "sabotage", tags: ["preVetoComp"], run: (splitIndex, gameState) => {
            const v = validVillain(splitIndex, gameState); if (!v) return null; const scape = validFrameTarget(splitIndex, gameState, v); if (!scape) return null; const nom = validSolo(splitIndex, gameState, c => c.id !== v.id && c.id !== scape.id && c.nominee.isNominated); if (!nom) return null;
            const vN = v.preferredName(gameState), nN = nom.preferredName(gameState), sN = scape.preferredName(gameState);
            return { category: "sabotage", portraits: [v, nom, scape], locations: ["Living Room", "Kitchen", "Backyard"], text: `${boldText(vN)} considers tossing a rogue "sympathy vote" to ${boldText(nN)} just to frame ${boldText(sN)} and stir paranoia after the live show.` };
        },
    },

    // HoH
    // solo
    {
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null;
            const hN = hoh.preferredName(gameState);
            return { category: "head of household", portraits: [hoh], locations: ["HoH Room"], text: `${boldText(hN)} curls up on the HoH bed re-reading ${hoh.pronoun("their")} letter from home with a huge smile, wiping away a few tears while listening to ${hoh.pronoun("their")} favorite album.` };
        },
    },
    {
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null;
            const hN = hoh.preferredName(gameState);
            return { category: "head of household", portraits: [hoh], locations: ["HoH Room"], text: `${boldText(hN)} takes full advantage of the private bathroom, relaxing in a bubble bath in ${hoh.pronoun("their")} HoH robe without having to share showers.` };
        },
    },
    {
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null;
            const hN = hoh.preferredName(gameState);
            return { category: "head of household", portraits: [hoh], locations: ["HoH Room"], text: `${boldText(hN)} dumps out ${hoh.pronoun("their")} HoH basket on the bed, sorting through ${hoh.pronoun("their")} favorite candy, snacks, and photos from home.` };
        },
    },
    {
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null;
            const hN = hoh.preferredName(gameState);
            return { category: "head of household", portraits: [hoh], locations: ["HoH Room"], text: `${boldText(hN)} stands by the HoH balcony railing looking down at the living room, knowing very well that everyone has to come to ${hoh.pronoun("them")} this week.` };
        },
    },
    // solo + pair
    {
        category: "head of household", timeOfDay: ["night"], tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null; const guest = validSolo(splitIndex, gameState, c => !c.hoh.isHoH && c.id !== hoh.id); if (!guest) return null;
            const hN = hoh.preferredName(gameState), gN = guest.preferredName(gameState);
            return { category: "head of household", portraits: [hoh, guest], locations: ["HoH Room"], text: `${boldText(hN)} invites ${boldText(gN)} up to the HoH room after everyone goes to sleep, leading to a genuine heart-to-heart over leftover snacks.`, confessional: { houseguests: [hoh, guest], tags: ["late night"], type: "positive" } };
        },
    },
    {
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null; const guest = validSolo(splitIndex, gameState, c => !c.hoh.isHoH && c.id !== hoh.id); if (!guest) return null;
            const hN = hoh.preferredName(gameState), gN = guest.preferredName(gameState); applyRelationship(gameState, hoh, guest, -10);
            return { category: "head of household", portraits: [hoh, guest], locations: ["HoH Room"], text: `${boldText(gN)} stays in the HoH room for two hours talking nonstop about themselves, leaving ${boldText(hN)} incredibly exhausted the second the door closes.` };
        },
    },
    {
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null; const guest = validSolo(splitIndex, gameState, c => !c.hoh.isHoH && c.id !== hoh.id); if (!guest) return null;
            const hN = hoh.preferredName(gameState), gN = guest.preferredName(gameState);
            return { category: "head of household", portraits: [hoh, guest], locations: ["HoH Room"], text: `${boldText(hN)} casually asks ${boldText(gN)} who they think the biggest threat in the house is, watching closely to see if ${gN} would throw ${guest.pronoun("their")} own allies under the bus.` };
        },
    },
    // solo + trio
    {
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null; const p = validGroup(splitIndex, gameState, 2, c => !c.hoh.isHoH && c.id !== hoh.id); if (!p) return null; const [a, b] = p;
            const hN = hoh.preferredName(gameState), gaN = a.preferredName(gameState), gbN = b.preferredName(gameState);
            return { category: "head of household", portraits: [hoh, ...p], locations: ["HoH Room"], text: `${boldText(hN)} shares their HoH headphones with ${boldText(gaN)} and ${boldText(gbN)}, laughing and dancing on the bed while listening to ${hoh.pronoun("their")} music.` };
        },
    },
    // solo + group
    {
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null; const t = validGroup(splitIndex, gameState, 3, c => !c.hoh.isHoH && c.id !== hoh.id); if (!t) return null; const [a, b, c] = t;
            const hN = hoh.preferredName(gameState);
            return { category: "head of household", portraits: [hoh, ...t], locations: ["HoH Room"], text: `${boldText(hN)} invites ${boldText(a.preferredName(gameState))} and ${boldText(b.preferredName(gameState))} upstairs to share their HoH snacks... conveniently forgetting to invite ${boldText(c.preferredName(gameState))}, who notices from downstairs.` };
        },
    },
    {
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null; const t = validGroup(splitIndex, gameState, 3, c => !c.hoh.isHoH && c.id !== hoh.id); if (!t) return null; const [a, b, c] = t;
            const hN = hoh.preferredName(gameState); const bold = t.map(c => c.preferredName(gameState)); const last = bold.pop(); applyGroupRelationship(gameState, t, randomInt(4, 6));
            return { category: "head of household", portraits: [hoh, ...t], locations: ["HoH Room"], text: `${boldText(hN)} gathers ${boldText(bold.join(", "))} and ${boldText(last!)} behind the locked HoH door to map out the eviction votes for the rest of the jury phase.` };
        },
    },
    // other
    {
        // this might have to be the most effort ive put in a... single house event
        category: "head of household", tags: ["HoH"], run: (splitIndex, gameState) => {
            const hoh = validSolo(splitIndex, gameState, c => c.hoh.isHoH); if (!hoh) return null;
            const hN = hoh.preferredName(gameState), [text, others] = generateTVMonitoring(splitIndex, gameState, [hoh]);
            return { category: "head of household", portraits: [hoh, ...others], locations: ["HoH Room"], text: `${boldText(hN)} kicks back with some snacks and watches the spy screen in the HoH room. ${text}` };
        },
    },

    // (ARCHETYPE-EXCLUSIVES)
    // goth exclusive. people are NOT getting tarot cards / doing "sunrise manifestations" in their daily lives
    {
        category: "communal", type: "positive", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.archetype === "Goth"); if (!a) return null; const b = validSolo(splitIndex, gameState, c => c.id !== a.id); if (!b) return null;
            const charisma = a.stats.charisma >= 5, mental = b.stats.mental <= 4; applyRelationship(gameState, a, b, charisma && mental ? 10 : -10); applyEventPopularity(a, charisma && mental ? 20 : -10); applyEventPopularity(b, charisma && mental ? 10 : -20);
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState);
            const text1 = charisma ? `gives ${boldText(bN)}` : `stumbles a bit in trying to give ${boldText(bN)}`, text2 = mental ? `One of the selected cards reveals The Tower, resulting in ${aN} gasping for the cameras and ${bN} pretending not to be rattled (they are incredibly rattled).` : `${bN} thinks of it as nothing more than a hoax, and leaves.`;
            return { category: "communal", portraits: [a, b], text: `${boldText(aN)} sets up a tarot table and ${text1} a reading. ${text2}` };
        },
    },
    {
        category: "communal", type: "negative", run: (splitIndex, gameState) => {
            const a = validSolo(splitIndex, gameState, c => c.archetype === "Goth"); if (!a) return null; const tgt = validTarget(splitIndex, gameState, a); if (!tgt) return null;
            applyRelationship(gameState, a, tgt, -10); applyEventPopularity(a, -1);
            return { category: "communal", portraits: [a, tgt], text: `${boldText(a.preferredName(gameState))} leads a sunrise manifestation circle with crystals and a gratitude journal. ${boldText(tgt.preferredName(gameState))} loudly asks the universe for a bacon sandwich instead. Half the circle laughs. The moment is gone.` };
        },
    },

    // (TWIST-EXCLUSIVES)
    // secret twin twist
    {
        category: "communal", type: "neutral", tags: ["secretTwin"], run: (splitIndex, gameState) => {
            if (gameState.week <= 1) return null; const a = validSolo(splitIndex, gameState); if (!a) return null;
            const twin = validSolo(splitIndex, gameState, c => c.id !== a.id && !c.isHidden && (c.secretTwin.isTwin || c.secretTwin.isPrimaryTwin) && !c.secretTwin.twinEntryCancelled); if (!twin) return null;
            const aN = a.preferredName(gameState), tN = twin.preferredName(gameState);
            return { category: "communal", portraits: [a, twin], text: `${boldText(aN)} noticed that ${boldText(tN)}'s been getting called to the Diary Room for abnormally long periods of time, right before the sudden changes in mood.` };
        },
    },
    {
        category: "communal", type: "neutral", tags: ["secretTwin"], run: (splitIndex, gameState) => {
            if (gameState.week <= 1) return null; const a = validSolo(splitIndex, gameState); if (!a) return null;
            const twin = validSolo(splitIndex, gameState, c => c.id !== a.id && !c.isHidden && (c.secretTwin.isTwin || c.secretTwin.isPrimaryTwin) && !c.secretTwin.twinEntryCancelled); if (!twin) return null;
            const aN = a.preferredName(gameState), tN = twin.preferredName(gameState);
            return { category: "communal", portraits: [a, twin], locations: ["Living Room", "Kitchen", "Bedroom"], text: `${boldText(aN)} squints at ${boldText(tN)} from across the room, swearing that something about ${twin.pronoun("them")} looked slightly different than before.` };
        },
    },
    {
        category: "communal", type: "neutral", tags: ["secretTwin"], run: (splitIndex, gameState) => {
            if (gameState.week <= 1) return null; const p = validRelationshipPair(splitIndex, gameState, true); if (!p) return null; const [a, b] = p;
            const twin = validSolo(splitIndex, gameState, c => p.every(hg => c.id !== hg.id) && !c.isHidden && (c.secretTwin.isTwin || c.secretTwin.isPrimaryTwin) && !c.secretTwin.twinEntryCancelled); if (!twin) return null;
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState), tN = twin.preferredName(gameState);
            return { category: "communal", portraits: [...p, twin], locations: ["Living Room", "Kitchen", "Bedroom"], text: `${boldText(aN)} tells ${boldText(bN)} that ${boldText(tN)}'s voice sounds noticeably different every few days.` };
        },
    },
    {
        category: "communal", type: "neutral", tags: ["secretTwin"], run: (splitIndex, gameState) => {
            if (gameState.week <= 1) return null; const p = validRelationshipPair(splitIndex, gameState, true); if (!p) return null; const [a, b] = p;
            const twin = validSolo(splitIndex, gameState, c => p.every(hg => c.id !== hg.id) && !c.isHidden && (c.secretTwin.isTwin || c.secretTwin.isPrimaryTwin) && !c.secretTwin.twinEntryCancelled); if (!twin) return null;
            const aN = a.preferredName(gameState), bN = b.preferredName(gameState), tN = twin.preferredName(gameState); applyRelationship(gameState, a, b, 5);
            return { category: "communal", portraits: [...p, twin], locations: ["Living Room", "Kitchen", "Bedroom"], text: `After watching ${boldText(tN)}'s wildly different performance in this week's competition compared to last week, ${boldText(aN)} whispered to ${boldText(bN)} that something isn't adding up.` };
        },
    },
    {
        category: "communal", type: "negative", tags: ["secretTwin"], run: (splitIndex, gameState) => {
            if (gameState.week <= 1) return null; const a = validSolo(splitIndex, gameState); if (!a) return null;
            const twin = validSolo(splitIndex, gameState, c => c.id !== a.id && !c.isHidden && (c.secretTwin.isTwin || c.secretTwin.isPrimaryTwin) && !c.secretTwin.twinEntryCancelled); if (!twin) return null;
            const aN = a.preferredName(gameState), tN = twin.preferredName(gameState); applyRelationship(gameState, a, twin, -5); applyEventPopularity(a, -1.5);
            return { category: "communal", portraits: [a, twin], locations: ["Living Room", "Kitchen", "Bedroom"], text: `${boldText(tN)} got completely blank when ${boldText(aN)} brought up their late-night chat from a few days ago, causing ${a.pronoun("them")} to raise an eyebrow.` };
        },
    },
];

function generateTVMonitoring(
    splitIndex: number | null | undefined,
    gameState: GameState,
    HoHs: Houseguest[]
): [string, Houseguest[]] {
    const fallback: [string, Houseguest[]] = ["Nothing very interesting is happening right now, unfortunately.", []];
    if (!HoHs || HoHs.length === 0) return fallback;

    const hNs = listNames(HoHs.map(hoh => hoh.preferredName(gameState)));
    const isPluralHoH = HoHs.length > 1;

    const getNonHoHPair = (): [Houseguest, Houseguest] | null => {
        const pair = validPair(splitIndex, gameState);
        if (!pair) return null;
        const filtered = pair.filter(c => !HoHs.some(h => h.id === c.id));
        return filtered.length >= 2 ? [filtered[0], filtered[1]] : null;
    };

    const getSingleNonHoH = (): Houseguest | null => {
        const pair = getNonHoHPair();
        return pair ? pair[0] : null;
    };

    const roll = Math.random();

    if (roll < 0.01) {
        const p = getNonHoHPair();
        if (!p) return fallback;
        const [a, b] = p;
        if (a.age < 18 || b.age < 18) return fallback;

        const verb = isPluralHoH ? "catch" : "catches";
        const decides = isPluralHoH ? "decide" : "decides";
        return [
            `${hNs} ${verb} ${a.preferredName(gameState)} and ${b.preferredName(gameState)} making out somewhere in the garage, and promptly ${decides} that's enough viewing for now.`,
            [a, b]
        ];
    }

    if (roll < 0.05) {
        const snooper = getSingleNonHoH();
        if (!snooper) return fallback;

        const sees = isPluralHoH ? "see" : "sees";
        return [
            `${hNs} ${sees} ${snooper.preferredName(gameState)} nervously rifling through drawers in the Have-Not room while everyone else is in the backyard.`,
            [snooper]
        ];
    }

    // 3. Uncommon: Catching an active alliance scheming (10% chance)
    if (roll < 0.15) {
        // Filter out alliances that include any of the current HoHs so they aren't spying on themselves
        const validAlliances = gameState.alliances.filter(
            al => al.isActive && !al.isShowmance && !al.members.some(mId => HoHs.some(h => h.id === mId))
        );
        if (validAlliances.length === 0) return fallback;

        const chosenAlliance = pickRandom(validAlliances);
        const mems = chosenAlliance.members
            .map(id => getHouseguestById(gameState, id))
            .filter((m): m is Houseguest => m !== undefined);

        if (mems.length < 2) return fallback;

        const mNs = listNames(mems.map(m => m.preferredName(gameState)));
        const whoSwore = mems.length > 2 ? "who all swore" : "who swore";
        const cant = isPluralHoH ? "can't" : "can't";
        return [
            `${hNs} ${cant} help but notice ${mNs}, ${whoSwore} they never talked to each other, whispering furiously in the kitchen.`,
            mems
        ];
    }

    // 4. Uncommon: Strategic whisper session between two players (15% chance)
    if (roll < 0.30) {
        const p = getNonHoHPair();
        if (!p) return fallback;
        const [a, b] = p;
        const rel = a.relationshipWith(gameState, b) ?? 0;

        const watches = isPluralHoH ? "watch" : "watches";
        if (rel > 30) {
            return [
                `${hNs} ${watches} ${a.preferredName(gameState)} and ${b.preferredName(gameState)} huddled together in the bathroom, clearly running through voting scenarios.`,
                [a, b]
            ];
        } else if (rel < -30) {
            return [
                `${hNs} ${watches} ${a.preferredName(gameState)} and ${b.preferredName(gameState)} having a surprisingly civil, quiet conversation in the lounge. Are they burying the hatchet?`,
                [a, b]
            ];
        } else {
            return [
                `${hNs} ${watches} ${a.preferredName(gameState)} corner ${b.preferredName(gameState)} by the memory wall for a quick, hushed check-in.`,
                [a, b]
            ];
        }
    }

    // 5. Common: Paranoia / Cam-talking (15% chance)
    if (roll < 0.45) {
        const target = getSingleNonHoH();
        if (!target) return fallback;

        const spots = isPluralHoH ? "spot" : "spots";
        return [
            `${hNs} ${spots} ${target.preferredName(gameState)} pacing alone in the living room, muttering game scenarios under their breath to the cameras.`,
            [target]
        ];
    }

    // 6. Common: Petty argument or tension (10% chance)
    if (roll < 0.55) {
        const p = getNonHoHPair();
        if (!p) return fallback;
        const [a, b] = p;
        const rel = a.relationshipWith(gameState, b) ?? 0;

        // Only trigger a spat if they actually dislike each other
        if (rel < -15) {
            const tunesIn = isPluralHoH ? "tune in" : "tunes in";
            return [
                `${hNs} ${tunesIn} just in time to see ${a.preferredName(gameState)} and ${b.preferredName(gameState)} bickering over unwashed dishes in the sink.`,
                [a, b]
            ];
        }
    }

    // 7. Common: Mundane / Wholesome house moment (15% chance)
    if (roll < 0.70) {
        const p = getNonHoHPair();
        if (!p) return fallback;
        const [a, b] = p;

        const sees = isPluralHoH ? "see" : "sees";
        const activities = [
            `playing an intense game of chess in the lounge`,
            `trying to make a late-night snack without waking up the rest of the house`,
            `inventing a ridiculous handshake in the hallway`,
            `working out together in the backyard`
        ];
        const chosenActivity = pickRandom(activities);

        return [
            `${hNs} ${sees} ${a.preferredName(gameState)} and ${b.preferredName(gameState)} ${chosenActivity}.`,
            [a, b]
        ];
    }

    return fallback;
}
