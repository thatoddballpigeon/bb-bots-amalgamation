import { excludeHouseguests, GameState, getHouseguestById, Houseguest, inJury, randomPlayer } from "../../../model";
import { HouseEventsSceneOptions } from "../scenes/houseEventsScene";
import { HouseEvent } from "./houseEvents";
import { pickRandom } from "../../../utils";
import { listNames } from "../../../utils/listStrings";
import { CONFESSIONAL_CONFIGS, ConfessionalContext } from "./confessionals/confessionals";
import { getPersonalityClass } from "../../playerPortrait/personalities";

export interface HouseConfessional {
    houseguests: Houseguest[];
    speaker?: Houseguest;
    type: string;
    tags: string[];
}

export const UNHINGED = new Set(["Erratic", "Unstable", "Impulsive", "Unpredictable", "Chaos Agent", "Hot Mess", "Train Wreck", "Wild Card", "Firecracker", "Pot Stirrer", "Overplayer"]);
export const VILLAIN = new Set(["Deceptive", "Deceitful", "Manipulative", "Callous", "Hostile", "Aggressive", "Thievish", "Schemer", "Manipulator", "Con Artist", "Dictator", "Bully", "Karen", "Iron Fist", "Iron Matron", "Toxic Partner", "Opportunist"]);
export const ROYALTY = new Set(["Arrogant", "Egocentric", "Superficial", "Beauty Queen", "Snob", "Heiress", "Heir", "Primadonna", "Idol", "Showmance Queen", "Chad", "Alpha", "Golden Child", "Clique Leader"]);
export const CLUELESS = new Set(["Absentminded", "Confused", "Foolish", "Naive", "Innocent", "Airhead", "Bimbo", "Himbo", "Burnout", "First Boot", "Goat", "Wanderer", "Rookie", "Goofy"]);
export const NEUROTIC = new Set(["Neurotic", "Emotional", "Avoidant", "Weak-willed", "Paranoid", "Crybaby", "Scapegoat", "Wallflower", "Confessor"]);
export const BRAINY = new Set(["Intelligent", "Logical", "Strategic", "Skeptical", "Analyst", "Scientist", "Tech Guru", "Mastermind", "Logician", "Philosopher", "Bookworm", "Nerd", "Attorney", "Spinmaster"]);
export const GLOOMY = new Set(["Gloomy", "Cynical", "Aloof", "Stoic", "Mysterious", "Ascetic", "Goth", "Brooder", "Cynic", "Lone Wolf", "Enigma", "Pariah"]);
export const SWEET = new Set(["Friendly", "Optimistic", "Respectful", "Cooperative", "Den Mother", "Den Father", "Healer", "Sunshine", "Peacemaker", "Sweetheart", "Girl Next Door", "Boy Next Door", "Person Next Door", "Loyal Ally", "Trustworthy"]);
export const WANNABE = new Set(["Delusional", "Wannabe Villain", "Pick-Me", "Stan", "Gambler", "Drama Queen", "Showman"]);

export function getSemanticTags(evictee: Houseguest, normTraits: number[]) {
    const pClass = getPersonalityClass(evictee.personality);
    const arch = evictee.archetype;
    const pers = evictee.personality;

    const [
        warmth,
        loyalty,
        authenticity,
        cooperation,
        composure,
        ego,
        trust,
        intensity,
    ] = normTraits;

    const { physical, mental, stamina, charisma, luck, temper } = evictee.stats;
    const hasTag = (...tags: string[]) => tags.includes(arch) || tags.includes(pers);

    const isHotHeaded =
        temper <= 3 ||
        hasTag(
            "Aggressive", "Hostile", "Impulsive", "Karen", "Bully", "Dictator",
            "Firecracker", "Rebel", "Renegade", "Pot Stirrer", "Toxic Partner"
        );

    const isDramatic =
        hasTag(
            "Dramatic", "Emotional", "Neurotic", "Unstable", "Crybaby",
            "Drama Queen", "Hot Mess", "Train Wreck", "Paranoid", "Possessive",
            "Wannabe Villain"
        );

    const isDivaOrSnob =
        (ego > 0.65 && warmth < 0) ||
        hasTag(
            "Arrogant", "Egocentric", "Superficial", "Envious", "Greedy",
            "Heiress", "Heir", "Beauty Queen", "Snob", "Primadonna",
            "Pick-Me", "Clique Leader", "Golden Child", "Idol", "Showmance Queen"
        );

    const isMastermind =
        mental >= 7 ||
        (authenticity < -0.5 && mental >= 5) ||
        hasTag(
            "Intelligent", "Logical", "Strategic", "Deceptive", "Deceitful",
            "Manipulative", "Cynical", "Skeptical", "Mastermind", "Schemer",
            "Analyst", "Scientist", "Tech Guru", "Logician", "Bookworm",
            "Attorney", "Con Artist", "Manipulator", "Spinmaster", "Opportunist",
            "Gambler", "Overplayer", "Dark Horse", "Cynic"
        );

    const isPhysicalThreat =
        physical >= 7 ||
        stamina >= 7 ||
        hasTag(
            "Competitive", "Physical Threat", "Tank", "Athlete", "Challenge Beast",
            "Meat Shield", "Workhorse", "Alpha", "Chad", "Total Package", "Tomboy"
        );

    const isChaotic =
        hasTag(
            "Unpredictable", "Eccentric", "Erratic", "Mischievous",
            "Iconoclastic", "Wild Card", "Chaos Agent", "Free Spirit", "Enigma"
        );

    const isGoofy =
        hasTag("Goofy", "Funny", "Playful", "Creative", "Jester", "Party Animal");

    const isClueless =
        hasTag(
            "Absentminded", "Confused", "Foolish", "Naive", "Innocent",
            "Careless", "Airhead", "Bimbo", "Himbo", "Ingenue", "Rookie",
            "First Boot", "Untapped Potential", "Wanderer"
        );

    const isSweetOrHeart =
        (warmth > 0.55 && (loyalty > 0.4 || cooperation > 0.5)) ||
        hasTag(
            "Friendly", "Cooperative", "Optimistic", "Respectful", "Reliable",
            "Supererogatory", "Sweetheart", "Sunshine", "Girl Next Door",
            "Boy Next Door", "Person Next Door", "Southern Belle", "Den Mother",
            "Den Father", "Healer", "Peacemaker", "Loyal Ally", "Trustworthy",
            "Homemaker", "Hero", "Backbone", "Devotee", "Stan", "Sidekick"
        );

    const isStoicOrCool =
        composure > 0.65 ||
        (cooperation < -0.5 && composure > 0.2) ||
        hasTag(
            "Cool", "Calm", "Stoic", "Reserved", "Aloof", "Mysterious",
            "Ascetic", "Balanced", "Adaptable", "Casual", "Iron Fist",
            "Iron Matron", "Lone Wolf", "Veteran", "Reality Veteran",
            "Under-the-Radar", "Free Agent", "Old Soul", "Philosopher"
        );

    const isGloomyOrOutcast =
        (warmth < -0.2 && intensity < -0.2) ||
        hasTag(
            "Gloomy", "Avoidant", "Passive", "Weak-willed", "Awkward", "Dull",
            "Goth", "Brooder", "Pariah", "Scapegoat", "Wallflower", "Burnout",
            "Blank Slate", "Follower", "Goat", "Parasite", "Stalker"
        );

    const isOrderlyOrLeader =
        hasTag(
            "Rigid", "Conservative", "Stubborn", "Busy", "Courageous", "Ambitious",
            "Leader", "Fixer", "Bureaucrat", "Schoolteacher", "Neat Freak",
            "Activist", "Preacher", "Reporter", "Confessor", "Farmhand"
        );

    const isCharmerOrRomantic =
        charisma >= 7 ||
        hasTag(
            "Charismatic", "Witty", "Outgoing", "Energetic", "Sarcastic",
            "Hedonistic", "Adventurous", "Charmer", "Showman",
            "Social Butterfly", "Flirt", "Romantic", "Lover"
        );

    const isParanoid = hasTag("Paranoid", "Suspicious");

    const isBluntOrReal =
        authenticity > 0.65 ||
        hasTag("Blunt", "Honest", "Direct", "Candid", "Truth Teller", "Realist");

    const isLucky = luck >= 8;
    const isCursed = luck <= 2;

    return {
        pClass,
        isHotHeaded,
        isDramatic,
        isDivaOrSnob,
        isMastermind,
        isPhysicalThreat,
        isChaotic,
        isGoofy,
        isClueless,
        isSweetOrHeart,
        isStoicOrCool,
        isGloomyOrOutcast,
        isOrderlyOrLeader,
        isCharmerOrRomantic,
        isParanoid,
        isBluntOrReal,
        isLucky,
        isCursed
    };
}

export function generateHouseConfessional(
    gameState: GameState,
    options: HouseEventsSceneOptions,
    confessional: HouseConfessional
): HouseEvent | null {
    const confessionalists = confessional.houseguests;
    const speaking = confessional.speaker ?? randomPlayer(confessionalists);
    if (!speaking) return null;

    const other = randomPlayer(confessionalists, [speaking]) ?? speaking;
    const othersNames = listNames(
        excludeHouseguests(confessionalists, [speaking]).map(hg => hg.preferredName(gameState))
    ) || other.preferredName(gameState);

    const ctx: ConfessionalContext = {
        gameState,
        options,
        confessional,
        speaking,
        other,
        othersNames,
    };

    const matchingConfigs = CONFESSIONAL_CONFIGS.filter(cfg => {
        if (cfg.type && cfg.type !== confessional.type) return false;
        if (cfg.phases && !cfg.phases.includes(options.phase ?? "")) return false;
        if (cfg.tags && !cfg.tags.some(t => confessional.tags?.includes(t))) return false;
        return true;
    });

    const validEvents: HouseEvent[] = [];
    for (const cfg of matchingConfigs) {
        const result = cfg.run(ctx);
        if (result) {
            const weight = cfg.weight ?? 1;
            for (let i = 0; i < weight; i++) validEvents.push(result);
        }
    }

    if (validEvents.length > 0) return pickRandom(validEvents);

    return {
        category: "confessional",
        locations: ["Diary Room"],
        portraits: [speaking],
        text: `My interaction with ${othersNames} today definitely gave me a lot to think about moving forward.`
    };
}

/*
function hhGenFinalistSpeech(finalist) {
    const mental   = finalist.stats?.mental   || 5;
    const charisma = finalist.stats?.charisma || 5;
    const r  = hhBuildFinaleResume(finalist);
    const mk = pool => pool[Math.floor(Math.random() * pool.length)];
    const parts = [];

    // Opening: establish who they are this season.
    if (r.compWins >= 4) parts.push(mk([
        `Let me start with the scoreboard. I won ${r.hhWins} Head Hasbeen comps and ${r.vetoWins} vetoes in that house.`,
        `I did not coast into this seat. ${r.compWins} competition wins is how I got here, and I want that on the record.`,
    ]));
    else if (r.timesNom >= 3) parts.push(mk([
        `You all put me on the block ${r.timesNom} times, and I am still sitting in this chair.`,
        `I was the easiest target in that house. ${r.timesNom} nominations, and I survived every single one.`,
    ]));
    else if (mental >= 7) parts.push(mk([
        `I played this game with a plan from the first night, and I want to walk you through it.`,
        `Nothing I did in that villa was an accident. Every vote I cast had a reason behind it.`,
    ]));
    else if (charisma >= 7) parts.push(mk([
        `The way I see it, this game comes down to people, and I never lost sight of that.`,
        `I built real relationships in that villa, and that is what carried me to this seat.`,
    ]));
    else parts.push(mk([
        `Nobody had me winning this when we walked in, and I understand that.`,
        `I am not the loudest player you sat with this summer, but I am the one still standing.`,
    ]));

    // Specific middle beats, drawn from actual game data.
    const mids = [];
    if (r.evictedJurors.length) {
        const e = r.evictedJurors[0];
        mids.push(e.asHoH
            ? `When I had the power, I used it. I sent ${e.juror.preferredName(gameState).split(' ')[0]} home in cycle ${e.week}, because letting that game stay in the house beats me at the end.`
            : `I cast the vote that sent ${e.juror.preferredName(gameState).split(' ')[0]} out the door, and I would make that call again tonight.`);
        if (r.evictedJurors.length >= 2) mids.push(`Look around this jury. I had a hand in sending a lot of you home, and I am not going to stand here and apologize for it.`);
    }
    if (r.alliances.length) {
        const a = r.alliances[0];
        const who = _hhAllyList(a.partners);
        if (a.preferredName(gameState) && a.ranHouse) mids.push(`${who} built ${a.preferredName(gameState)}, and for a long stretch in there that group ran the house.`);
        else if (a.preferredName(gameState)) mids.push(`${who} built ${a.preferredName(gameState)}, and that alliance had my back when the votes got tight.`);
        else mids.push(`${who} had each other's backs from early on, and that trust is a big part of why I am sitting here.`);
    }
    if (r.nominatedJurors.length && !r.evictedJurors.length) {
        const n = r.nominatedJurors[0];
        mids.push(`I put ${n.juror.preferredName(gameState).split(' ')[0]} on the block in cycle ${n.week}. It was never personal. It was the move the game asked me to make.`);
    }
    if (r.timesNom >= 2 && r.compWins < 4) mids.push(`Every time my name went up on that wall, I found a way to win my way to safety or talk myself off the block.`);
    if (r.duelWins >= 1) mids.push(`I went to the eviction duel and fought my way back into this game ${r.duelWins === 1 ? 'when it mattered most' : `${r.duelWins} separate times`}. That is not luck. That is refusing to go home.`);
    if (r.botbWins >= 1) mids.push(`I won the Battle of the Block with my safety on the line, and that one comp kept my whole game breathing.`);
    if (r.bbSaves >= 1) mids.push(`The house threw me in a Blockbuster to get me out, and I won my way off the block anyway.`);
    if (r.twists.length) mids.push(`${r.twists[0].text}.`);
    if (r.twists.length >= 2) mids.push(`${r.twists[1].text}.`);
    if (!mids.length) mids.push(`I adapted week to week, I read the room, and I made the right call when it actually counted.`);

    const firstMid = mk(mids);
    parts.push(firstMid);
    const others = mids.filter(m => m !== firstMid);
    if (others.length && Math.random() < 0.6) parts.push(mk(others));

    // Close: the ask.
    parts.push(mk([
        `So when you vote tonight, vote for the game that actually got somebody to this seat. I believe that game is mine.`,
        `I am not asking you to like the way I played. I am asking you to respect that it worked.`,
        `That is my game, start to finish. I am proud of it, and I am asking for your vote.`,
    ]));

    return parts.join(' ');
}
*/