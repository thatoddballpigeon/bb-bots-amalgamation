import { Houseguest } from "../../model";

export interface Personality {
    name: string;
    class: string;
    description: string;
    traits?: number[];
}

export const PERSONALITIES: Personality[] = [
    // literally first
    {
        "name": "Balanced",
        "class": "Neutral",
        "description": ""
    },
    // positive traits
    {
        "name": "Witty",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Outgoing",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Cool",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Adventurous",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Intelligent",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Reliable",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Energetic",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Dramatic",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Adaptable",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Charismatic",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Calm",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Rigid",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Creative",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Courageous",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Optimistic",
        "class": "Lawful",
        "description": ""
    },
    {
        "name": "Respectful",
        "class": "Lawful",
        "description": ""
    },
    // neutral
    {
        "name": "Deadpan",
        "class": "Neutral",
        "description": "",
    },
    {
        "name": "Passive",
        "class": "Neutral",
        "description": ""
    },
    { "name": "Awkward", "class": "Neutral", "description": "The one who often has a hard time with social interaction, fumbling a bit with meanings and making cringey confessions. However, those who can look past that, can see a fairly kind and loyal person there.", "traits": [0.5, 0.7, 0.6, 0.3, -0.4, -0.4, 0.1, -0.2] },
    {
        "name": "Avoidant",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Weak-willed",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Aloof",
        "class": "Neutral",
        "description": ""
    },
    { "name": "Superficial", "class": "Neutral", "description": "They're nothing but a delight to be with, making this house feel like an actual home. However, they can also read everyone's character within a single conversation.", traits: [0.85, -0.35, -0.75, 0.65, 0.80, 0.45, -0.60, -0.40] },
    {
        "name": "Logical",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Absentminded",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Ambitious",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Sarcastic",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Mysterious",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Deceptive",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Ascetic",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Busy",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Casual",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Competitive",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Cooperative",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Unpredictable",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Innocent",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Iconoclastic",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Friendly",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Skeptical",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Conservative",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Stoic",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Emotional",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Strategic",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Reserved",
        "class": "Neutral",
        "description": ""
    },
    {
        "name": "Playful",
        "class": "Neutral",
        "description": ""
    },
    { "name": "Stubborn", "class": "Neutral", "description": "Very quick to latch onto their thoughts and goals, and takes a while to back down from reaching them." },

    // chaotic
    {
        "name": "Funny",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Neurotic",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Delusional",
        "class": "Chaotic",
        "description": "",
    },
    {
        "name": "Goofy",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Aggressive",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Hostile",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Deceitful",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Manipulative",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Narrow-minded",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Impulsive",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Mischievous",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Erratic",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Callous",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Arrogant",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Egocentric",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Envious",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Hedonistic",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Greedy",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Possessive",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Confused",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Unstable",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Careless",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Dull",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Unreliable",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Foolish",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Eccentric",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Gloomy",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Cynical",
        "class": "Chaotic",
        "description": ""
    },
    {
        "name": "Supererogatory",
        "class": "Chaotic",
        "description": "While quite skilled at the task at hand, they often overprovide, leading to a result that's far beyond what was asked."
    },
    { "name": "Naive", "class": "Chaotic", "description": "Very loveable, and easy to trick. They're quite friendly, but they just can't take a hint." },
    {
        "name": "Thievish",
        "class": "Chaotic",
        "description": "Has the irresistible urge to walk out of a room with a little more than they walked in with, just to see how many times they can get away with it.",
    },
];

export const PERSONALITY_CLASS_MAP = Object.fromEntries(PERSONALITIES.map(a => [a.name, a.class]));

export function getPersonalityClass(personality: string) {
    return PERSONALITY_CLASS_MAP[personality] ?? null;
}

export const PERSONALITY_EXITS: Record<string, string[]> = {
    "Balanced": [
        "takes the vote with grace, thanking everyone for both the highs and the lows before stepping out",
        "offers a warm, grounded smile, keeping their emotions perfectly in check as they exit"
    ],
    "Witty": [
        "fires off a razor-sharp one-liner at the doorway that gets one last laugh out of the room",
        "delivers a clever parting quip that leaves half the house chuckling and the other half thinking"
    ],
    "Outgoing": [
        "insists on hugging every single person in the room twice before finally heading out the door",
        "chats cheerfully all the way down the hallway, treating their eviction like a wrap party"
    ],
    "Cool": [
        "gives a casual chin-nod, slides their hands into their pockets, and strolls out completely unbothered",
        "shrugs off the blindside like it's no big deal, keeping their effortless composure to the very end"
    ],
    "Adventurous": [
        "grins like they're already onto their next big thrill and bounds out the front door",
        "calls the game a wild ride, excited to see whatever happens next outside the house"
    ],
    "Intelligent": [
        "analyzes the exact turning point of their game out loud before offering a sharp nod and exiting",
        "leaves behind a remarkably perceptive read on the house dynamics that makes several people squirm"
    ],
    "Reliable": [
        "checks in on their allies one last time to make sure they're set before walking out",
        "keeps their word to stay classy no matter what, exiting with steady dependability"
    ],
    "Energetic": [
        "bounces up from the couch, high-fives the whole living room, and practically sprints out the door",
        "keeps their infectious energy at maximum volume right up until the front door clicks shut"
    ],
    "Dramatic": [
        "gasps as if betrayed by their own flesh and blood, clutching their chest before sweeping out",
        "delivers a theatrical farewell worthy of a soap opera finale before slamming the door"
    ],
    "Adaptable": [
        "pivots seamlessly from player to juror, wishing everyone luck with zero bitterness",
        "takes the sudden shift in stride, rolling with the punches right out the front door"
    ],
    "Charismatic": [
        "flashes a magnetic smile that somehow makes the people who just evicted them feel guilty",
        "commands the entire room's attention one final time before exiting with effortless charm"
    ],
    "Calm": [
        "takes one slow, even breath, offers a peaceful nod, and walks out without a ripple of panic",
        "remains the most tranquil person in a tense living room as they quietly step outside"
    ],
    "Rigid": [
        "stiffens at the result, refusing to bend their principles or offer fake pleasantries on the way out",
        "marches straight toward the exit in a sharp, unyielding line without looking back"
    ],
    "Creative": [
        "leaves behind a bizarrely poetic metaphor about the game that leaves the room pondering",
        "turns their walk out the door into an abstract little performance piece before vanishing"
    ],
    "Courageous": [
        "stares down the people who took the shot at them with fearless pride and walks out tall",
        "doesn't flinch for a second, facing their eviction head-on with bold determination"
    ],
    "Optimistic": [
        "insists the best is yet to come, beaming brightly as they step out into the unknown",
        "looks on the bright side of getting evicted, cheering everyone on with genuine hope"
    ],
    "Respectful": [
        "bows politely to the room, thanking the cast for a fair fight before making a dignified exit",
        "makes sure to shake everyone's hand and wish them well with sincere courtesy"
    ],
    "Passive": [
        "accepts their fate without a single word of protest, quietly slipping out the front door",
        "offers a faint, non-confrontational nod and lets the house usher them out peacefully"
    ],
    "Awkward": [
        "goes in for a hug when someone offers a handshake, laughs nervously, and bolts out the door",
        "trips slightly over the threshold, waves stiffly at nobody in particular, and hurries outside"
    ],
    "Avoidant": [
        "avoids making eye contact with anyone in the living room, practically speed-walking to the exit",
        "grabs their bag before the votes have even settled, eager to escape the awkwardness"
    ],
    "Weak-willed": [
        "looks around helplessly as if hoping someone will change their mind before shuffling out",
        "slumps their shoulders in immediate defeat, whispering 'I knew I couldn't handle this' as they leave"
    ],
    "Aloof": [
        "looks mildly bored by the whole ceremony, offering a distant wave before stepping out",
        "acts like they barely even remember half the cast's names as they drift out the door"
    ],
    "Logical": [
        "nods in rational agreement with the house's decision—admitting they would have evicted themselves too",
        "lays out the cold, objective facts of why the vote happened before walking out cleanly"
    ],
    "Absentminded": [
        "walks halfway out the door before realizing they forgot their bag, coming back with a sheepish grin",
        "looks slightly confused about how eviction night works before wandering out into the hallway"
    ],
    "Ambitious": [
        "vows that this isn't the last the world will see of them before striding out with fierce drive",
        "looks frustrated at leaving unfinished business on the table, exiting with hunger in their eyes"
    ],
    "Sarcastic": [
        "claps slowly and thanks everyone for their 'overwhelming loyalty' before rolling their eyes out the door",
        "gives a deadpan 'wow, what a shocking twist' and saunters out with dripping irony"
    ],
    "Mysterious": [
        "offers a faint, unreadable smile and exits without ever revealing what they were really thinking",
        "leaves the living room in complete silence, taking all their secrets straight out the front door"
    ],
    "Deceptive": [
        "drops one final fabricated bombshell on the way out just to watch the house tear itself apart",
        "acts heartbroken while secretly smirking at the chaos their lies are about to cause"
    ],
    "Ascetic": [
        "leaves behind most of their luxury items without a care, content to walk away with nothing",
        "shows complete detachment from the prize money, exiting with serene self-discipline"
    ],
    "Busy": [
        "already looks like they're mentally checking their calendar for tomorrow as they hurry out the door",
        "gives a brisk, no-nonsense goodbye like someone late for their next big appointment"
    ],
    "Casual": [
        "gives a lazy two-finger wave and says 'catch you guys at the finale' on their way out",
        "acts like they're just stepping out to grab groceries, keeping things totally low-key"
    ],
    "Competitive": [
        "looks visibly annoyed at losing, muttering about what they should have done differently in the last comp",
        "tips their cap to the players who outmaneuvered them, already itching for a rematch"
    ],
    "Cooperative": [
        "tells their allies to stick together and keep working as a unit before stepping out",
        "wishes the house harmony and teamwork, hoping everyone finds a way to work together"
    ],
    "Unpredictable": [
        "laughs out loud, hugs their biggest rival, flips off a camera, and skips out the door",
        "starts to cry, suddenly bursts into laughter, and vanishes before anyone can process it"
    ],
    "Innocent": [
        "looks genuinely bewildered that people were plotting behind their back before softly exiting",
        "offers a pure, trusting goodbye, completely unaware of how cutthroat the house actually was"
    ],
    "Iconoclastic": [
        "mocks the sacred traditions of the game on their way out, refusing to play by anyone's rules",
        "delivers a rebellious parting shot aimed straight at the status quo of the house"
    ],
    "Friendly": [
        "beams warmly at everyone, promising to stay in touch with the entire cast after the show",
        "leaves behind nothing but good vibes, making sure every single person gets a warm goodbye"
    ],
    "Skeptical": [
        "squints suspiciously at everyone's sudden tears, clearly not buying a single goodbye hug",
        "questions the house's logic out loud with a raised eyebrow before stepping out the door"
    ],
    "Conservative": [
        "keeps their exit traditional, modest, and strictly by the book without making a scene",
        "offers a polite, restrained farewell and exits with quiet, old-school decorum"
    ],
    "Stoic": [
        "shows zero outward reaction to the vote, walking out with an immovable expression",
        "endures the eviction without blinking, giving a single firm nod before shutting the door"
    ],
    "Emotional": [
        "lets the tears flow freely, hugging everyone tightly while pouring their heart out at the door",
        "gets completely choked up trying to say goodbye, overwhelmed by the intensity of the moment"
    ],
    "Strategic": [
        "instantly pivots to jury management, planting seeds in people's heads on their way out",
        "gives a knowing nod to the masterminds behind the move, appreciating the gameplay as they exit"
    ],
    "Reserved": [
        "offers a quiet, understated wave from across the room and slips out without drawing attention",
        "keeps their parting words brief and private, exiting cleanly with minimal fuss"
    ],
    "Playful": [
        "does a silly little hop at the threshold and shoots finger guns at the living room before leaving",
        "teases the people who voted them out with a cheeky grin, keeping things light until the end"
    ],
    "Stubborn": [
        "crosses their arms and insists the house is making a massive mistake right up until the door closes",
        "refuses to admit any fault in their game, standing their ground all the way out"
    ],
    "Funny": [
        "turns their eviction speech into a stand-up bit, leaving the whole living room roaring with laughter",
        "cracks one last absurd joke at the front door so nobody has to sit in awkward silence"
    ],
    "Neurotic": [
        "rapid-fires three different apologies while triple-checking they didn't leave anything behind",
        "anxiously overanalyzes the vote count out loud all the way down the exit corridor"
    ],
    "Delusional": [
        "genuinely believes they just pulled off a brilliant 4D-chess move by getting evicted",
        "tells everyone they'll see them at the finale—completely convinced they're still in the running"
    ],
    "Goofy": [
        "makes a ridiculous face at the doorway, trips on air, and laughs hysterically on the way out",
        "does an exaggerated robot walk straight out the front door to break the tension"
    ],
    "Aggressive": [
        "slams their hands on their knees, glares daggers at the room, and storms out aggressively",
        "charges toward the front door like they're ready to fight, yanking it open with force"
    ],
    "Hostile": [
        "refuses every single hug, spits a bitter curse at the living room, and slams the door shut",
        "glares with pure venom at their former allies, making it clear they won't forgive this"
    ],
    "Deceitful": [
        "fakes a tearful, heartfelt goodbye while secretly planning how to poison the jury against them",
        "whispers two completely contradictory promises to rival allies on their way out the door"
    ],
    "Manipulative": [
        "plants a subtle seed of paranoia in the HOH's ear during their goodbye hug to ruin their game",
        "guilt-trips the entire room with a masterclass performance before calmly walking out"
    ],
    "Narrow-minded": [
        "refuses to see any perspective other than their own, muttering that everyone else played it wrong",
        "dismisses the entire house's strategy as completely backwards before marching out"
    ],
    "Impulsive": [
        "stands up before the final vote is even read and bolts out the door on pure instinct",
        "blurts out every secret alliance in the house on a whim right before stepping outside"
    ],
    "Mischievous": [
        "hides a random household item in their bag with a wicked grin and slips out undetected",
        "stirs the pot one last time at the doorway just to watch the chaos unfold as they leave"
    ],
    "Erratic": [
        "hugs one person, yells at another, laughs wildly, and bolts out the door without warning",
        "changes their mood three times on the walk to the exit, leaving the room totally bewildered"
    ],
    "Callous": [
        "shrugs indifferently at the people crying over their eviction and walks out without looking back",
        "shows zero empathy for the allies they're leaving behind, exiting with cold detachment"
    ],
    "Arrogant": [
        "scoffs that the house just voted out the only person worth watching and struts out proudly",
        "tells the remaining cast they're welcome for carrying the season before making a grandiose exit"
    ],
    "Egocentric": [
        "makes their entire exit speech strictly about themselves, barely acknowledging anyone else exists",
        "waves to the cameras like a celebrity leaving a premiere, convinced the show ends with them"
    ],
    "Envious": [
        "shoots a bitter glare at the comp beasts and showmances still sitting comfortably on the couch",
        "mutters under their breath about how unfair it is that everyone else gets to stay"
    ],
    "Hedonistic": [
        "grins at the thought of real food, a soft bed, and a hot shower as they happily stroll out",
        "celebrates getting out of slop and hard mattresses, eager to indulge in the outside world"
    ],
    "Greedy": [
        "looks genuinely pained at walking away from the grand prize, clutching their bag tightly",
        "grumbles about missing out on the cash before reluctantly stepping out the front door"
    ],
    "Possessive": [
        "clings tightly to their closest ally, warning everyone else to stay away from them before leaving",
        "acts like the house still belongs to them, glaring at anyone sitting in their favorite spot"
    ],
    "Confused": [
        "blinks in total bewilderment at the vote count, asking 'wait, did I get evicted?' on the way out",
        "looks around the room trying to figure out who flipped before wandering out in a daze"
    ],
    "Unstable": [
        "oscillates wildly between furious yelling and sudden sobbing as they stumble out the door",
        "leaves the living room walking on eggshells, delivering a volatile, shaky farewell"
    ],
    "Careless": [
        "shrugs off the obvious mistake that got them evicted and saunters out without a second thought",
        "leaves half their belongings scattered by the couch as they breezily walk out the door"
    ],
    "Dull": [
        "delivers a monotone 'goodbye everyone' that practically puts the living room to sleep",
        "walks out with such flat, unremarkable energy that people almost forget they were just evicted"
    ],
    "Unreliable": [
        "promises to root for three different people on the way out, clearly meaning none of it",
        "bails on their final speech halfway through and just wanders out the front door"
    ],
    "Foolish": [
        "proudly brags about the exact terrible move that got them evicted before skipping out",
        "laughs cluelessly, still completely missing the obvious trap they walked straight into"
    ],
    "Eccentric": [
        "tips an invisible top hat, bows to the houseplant, and skips sideways out the front door",
        "delivers a wonderfully bizarre farewell speech that makes zero sense to anyone else"
    ],
    "Gloomy": [
        "sighs heavily, mutters 'I knew this would happen,' and trudges out under a dark cloud",
        "offers a bleak, joyless farewell before dragging their feet out the front door"
    ],
    "Cynical": [
        "scoffs at everyone's fake sympathy, saying 'save the tears for the cameras' on their way out",
        "shakes their head at the predictability of human greed before stepping outside"
    ],
    "Supererogatory": [
        "goes completely above and beyond—fluffing the couch pillows and tidying the table before leaving",
        "insists on doing everyone's dishes and giving personalized pep talks before finally exiting"
    ],
    "Naive": [
        "thanks the very people who blindsided them for being such loyal friends all season",
        "walks out beaming, genuinely believing every single lie they were told on the way out"
    ],
    "Thievish": [
        "quietly pockets a souvenir from the living room table before slipping swiftly out the door",
        "glances around to make sure nobody is watching before swiping an extra snack for the road"
    ]
};

export const BETRAYAL_EXITS: Record<string, string[]> = {
    "Lawful": [
        `Before stepping out, they lock eyes with {betrayer} and say calmly, "My word meant something in this game. Yours didn't."`,
        `They pause at the doorway, shaking their head in disappointment at {betrayer} without raising their voice.`,
        `They offer {betrayer} a stiff, formal nod—making it crystal clear the alliance is dead forever.`,
        `Looking straight at {betrayer}, they remind the room that integrity lasts longer than a cash prize.`
    ],
    "Chaotic": [
        `At the threshold, they blow a theatrical kiss to {betrayer} and shout, "Have fun surviving the target I just painted on your back!"`,
        `They burst out laughing in {betrayer}'s face, muttering, "Oh, you just blew up your own game—enjoy the fireworks!"`,
        `Before leaving, they wink at {betrayer} and loudly announce every secret deal {betrayer} ever made.`,
        `They point finger guns at {betrayer} from the doorway, grinning maniacally as they whisper, "See you in jury."`
    ],
    "Neutral": [
        `Before stepping out, they lock eyes with {betrayer} and mutter, "I won't forget that."`,
        `They shoot one final, ice-cold glare directly at {betrayer} as they reach for the door handle.`,
        `Even after {betrayer}'s betrayal, they offer a sad, forgiving sigh before walking out.`,
        `They pause beside {betrayer}, whispering, "Good move—just hope it was worth burning my jury vote."`
    ],
    "Villain": [
        `They smirk darkly at {betrayer} from the doorway, promising, "You just handed me the keys to poison the entire jury against you."`,
        `Leaning in close to {betrayer} during a fake goodbye hug, they hiss, "Watch your back. You're next."`,
        `They slow-clap directly at {betrayer}, saying, "Well played, snake. Hope you sleep well tonight."`,
        `With a venomous grin aimed squarely at {betrayer}, they vow to make their remaining days in the house miserable.`
    ]
};

export function personalityRelMulti(houseguest: Houseguest, amount: number): number {
    const personality = getPersonalityClass(houseguest.personality);
    if ((personality === "Lawful" && amount > 0) || (personality === "Chaotic" && amount < 0)) return 1.15;
    if (personality === "Chaotic" && amount > 0) return 0.8;
    return 1;
}