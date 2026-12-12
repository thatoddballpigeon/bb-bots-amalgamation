import { calculateThreatScore, GameState, getHouseguestById, Houseguest, nonEvictedHouseguestsSplit } from "../../model";
import { getRelationshipStrength, StatsMap } from "../../utils";
import { getAllianceCount } from "../../utils/alliances";

export interface Archetype {
    name: string;
    class: string | null;
    description: string;
    gender?: string[];
    stats?: StatsMap;
}

export const ARCHETYPES: Archetype[] = [
    { "name": "Blank Slate", "class": null, "description": "Has a moderate set of skills across the board that gives them neither an edge nor a disadvantage in any situation.", },
    { "name": "Airhead", "class": "Jesters", "description": "Ditzy, if not downright oblivious to things. Others may find it difficult to be angry at them, however.", },
    { "name": "Den Mother", "class": "Homemakers", "gender": ["Female"], "description": "An older or more experienced contestant, one that can make anyone feel a bit better about themselves when things get rough. Often knowing more than they should as consequence though." },
    { "name": "Den Father", "class": "Homemakers", "gender": ["Male"], "description": "An older or more experienced contestant, one that can make anyone feel a bit better about themselves when things get rough. Often knowing more than they should as consequence though." },
    { "name": "Leader", "class": "Strategists", "description": "Very composed, and quick to act when others cannot. Others find it easy to follow them, but there will always be some opposing party for them to overcome." },
    { "name": "Fixer", "class": "Homemakers", "description": "Usually the one to mend things between other contestants in secrecy, but even if caught in the act, they rarely get the credit for it." },
    { "name": "Karen", "class": "Villains", "gender": ["Female"], "description": "The typical entitled, demanding brat. They WILL demand to speak to the manag - er, Big Brother." },
    { "name": "Pariah", "class": "Outcasts", "description": "Quickly singled out by the House upon arrving, they are more often than not excluded by the others for some supposed shortcoming. They do their best not to hear the gossiping." },
    { "name": "Bully", "class": "Villains", "description": "The one who plays rough to win, attempting to be the one in charge at all times. However, under the pressure of someone else, they quickly crumble their demeanor." },
    {
        "name": "Analyst",
        "class": "Strategists",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    {
        "name": "Devotee",
        "class": "Comp Beasts",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    {
        "name": "Scientist",
        "class": "Strategists",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    {
        "name": "Tech Guru",
        "class": "Strategists",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    {
        "name": "Bureaucrat",
        "class": "Strategists",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    { "name": "Jester", "class": "Jesters", "description": "Someone with not a single serious bone in their body, they wholeheartedly make people laugh at the expense of others, more often than not earning them very scary enemies, but they don't even care." },
    { "name": "Burnout", "class": "Superfans", "description": "Already getting tired of games, and only agreed to join for the end prize. Has dealt with all of the drama before, doesn't want to bother using their experience to win though." },
    { "name": "Healer", "class": "Homemakers", "description": "Always there to help heal broken spirits, and aid in fixing the disruptions within the house. They're on everyone's good side, but is often underestimated." },
    { "name": "Follower", "class": "Homemakers", "description": "Someone who can only follow in the footsteps of the best player, and quick to move onto someone else if they prove to be even better." },
    { "name": "Sidekick", "class": "Homemakers", "description": "Right behind a leader of the pack at all times, they try their best to be in the leader's image when others think of them, even following their every vote." },
    { "name": "Wanderer", "class": "Floaters", "description": "A loyalty bound to no one, they're usually deemed trustworthy by virtue of that alone. They'll make sure they're on the good side of those in power that week." },
    { "name": "Scapegoat", "class": "Underdogs", "description": "The easy pick for those attempting to avoid blame or responsibility, they always explain themselves in the end, but their forced honesty usually reveals more bait to take the blame again." },
    {
        "name": "Beauty Queen",
        "class": "Showmances",
        "gender": ["Female"],
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    { "name": "Schemer", "class": "Strategists", "description": "The one with the most diabolical of plans, ones which can be rather catastrophic for everyone else, yet leave them and their allies thriving." },
    { "name": "Loyal Ally", "class": "Homemakers", "description": "Always there to back up their friends, often times to the edge of the world. Even if their friends end up being in the wrong." },
    {
        "name": "Wild Card",
        "class": "Confessionalists",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    { "name": "Activist", "class": "Social Butterflies", "description": "Vocal and passionate for what they believe in, they are often the first to speak up in a round and tries to convince the Household of their point, to varying success." },
    { "name": "Old Soul", "class": "Homemakers", "description": "Whether someone actually aged, or a mind far more wise than it should be, they're a rather calm and steady contestant. While they may not speak up often, the house always lends an ear when they do." },
    { "name": "Paranoid", "class": "Strategists", "description": "Overthinks about everything, convincing themselves that there's always more than there seems to be. What's worse, is that they aren't always wrong." },
    { "name": "Parasite", "class": "Floaters", "description": "Quickly latches onto the best player they can get their hands on, and doesn't attempt to help in any meaningful way. Usually drags down their target." },
    { "name": "Gambler", "class": "Strategists", "description": "They rely on Lady Luck like a partner in crime. Even when the odds are clearly against them, they aren't afraid to risk it all for the win." },
    { "name": "Attorney", "class": "Strategists", "description": "Able to see every angle of the issue, and uses it to dominate just about any argument. Every discussion becomes a trial when they're involved.", },
    {
        "name": "Dictator",
        "class": "Villains",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    { "name": "Physical Threat", "class": "Comp Beasts", "description": "The house's powerhouse, an unstoppable force in physical competitions, and one that makes the entire household feel unsafe.", },
    {
        "name": "Tank",
        "class": "Comp Beasts",
        "description": "Excels in physical activities, but often struggles with mind games and social cues."
    },
    { "name": "Wannabe Villain", "class": "Comp Beasts", "description": "Obsessed with the idea of being the enemy, yet more often than not, fails miserably." },
    { "name": "Bookworm", "class": "Superfans", "description": "More intrigued by books than people, they seldom prefer to go out and engage with the Household, unless they can find someone who shares their passion. Smart, but weary of others." },
    {
        "name": "Charmer",
        "class": "Social Butterflies",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    { "name": "Preacher", "class": "Homemakers", "description": "Always stepping forward to guide the house with traditional morals, believing it the best way to keep peace in the house. Whether the house bothers to listen or not." },
    { "name": "Reporter", "class": "Confessionalists", "description": "Constantly trying to get the full story out of the others in the house, being an addict for gossip and drama. They want every moment to be a big hit for those at home, and in the house." },
    { "name": "Pick-Me", "class": "Confessionalists", "description": "They crave attention and affirmation, doing just about anything to keep at least a single pair of eyes on them." },
    { "name": "Dark Horse", "class": "Underdogs", "description": "A contestant that must always be under watch, as everyone could tell from the very first day, that they will use every chance they get to ready something big. It's just a matter of time." },
    { "name": "First Boot", "class": "Underdogs", "description": "Despite being relatively below average, they've already ended up under everyone's radar. Likely invited here to show the stakes of the show." },
    { "name": "Sunshine", "class": "Production Pets", "description": "Someone who always sees the good in things, whether deeply appreciated or seen as extremely insensitive." },
    { "name": "Rebel", "class": "Confessionalists", "description": "Constantly defying the rules of the game and circumventing the expectations of those around them in sharply divisive ways" },
    { "name": "Meat Shield", "class": "Comp Beasts", "description": "They can take anything that comes at them, and they will always make it out alive. One can only wonder if they can even falter to begin with." },
    { "name": "Athlete", "class": "Comp Beasts", "description": "Excels in physical activities, but often struggles with mind games and social cues." },
    { "name": "Crybaby", "class": "Production Pets", "description": "Well intentioned, but breaks down easily under stress. Makes anyone feel a tinge of regret for setting them off.", stats: { physical: 2, mental: 10, stamina: 5, charisma: 3, temper: 5, luck: 5 } },
    { "name": "Wallflower", "class": "Floaters", "description": "Prefers social isolation over any form of communal interaction within the House. They prefer it this way, and it keeps them out of the public eye." },
    { "name": "Backbone", "class": "Floaters", "description": "The one who usually keeps their group in the game, but doesn't get all that much recognition for it." },
    { "name": "Chaos Agent", "class": "Villains", "description": "Thrives in creating havoc. While they can be fun, they can also be a massive thorn in the side." },
    { "name": "Hot Mess", "class": "Confessionalists", "description": "Someone who somehow always rocks up an hour late, with frizzy hair, and their shirt inside out. Clumsy, easy to forget, laid back, and easy to get along with." },
    { "name": "Snob", "class": "Outcasts", "description": "Everything is either a problem or just below their status quo. Often loved by those on the trend bandwagon, but can quickly act harsh onto anyone, no matter the circumstances." },
    {
        "name": "Workhorse",
        "class": "Homemakers",
        "description": "Thrives in creating havoc. While they can be fun, they can also be a massive thorn in the side.",
    },
    { "name": "Hero", "class": "Strategists", "description": "A shining knight who does their best to protect those who get treated unfairly, and who adheres to a personal code of conduct. Loved by their friends and a constant threat to their enemies." },
    { "name": "Mastermind", "class": "Strategists", "description": "Terrifyingly keen, they always seem to be a few steps above the rest. All according to their plan, naturally." },
    {
        "name": "Untapped Potential",
        "class": "Underdogs",
        "description": "...",
    },
    { "name": "Stan", "class": "Superfans", "description": "They already knew who they wanted to team up with as soon as the game started, sporting a rather amusing yet troublesome devotion to their idols." },
    { "name": "Overplayer", "class": "Strategists", "description": "They're a fairly talented person, one you'd normally try and get on your side at all times. Unfortunately, they often try and reach for something bigger than required for the task, and end up crashing down even harder." },
    { "name": "Nerd", "class": "Underdogs", "description": "Highly educated with a brain comparable to an encyclopaedia, but struggles immensely with social interactions and physical challenges." },
    { "name": "Farmhand", "class": "Homemakers", "description": "A strong, honest, and hard-working member of the house. Hosts a strong sense of genuine sportsmanship and responsibility." },
    { "name": "Party Animal", "class": "Jesters", "description": "Always the one to make every night after voting the party of a lifetime, but usually doesn't have much going for them outside of that." },
    { "name": "Stalker", "class": "Outcasts", "description": "They're genuinely obsessed with another contestant, and while they may see it as just a showing of adoration or hate, it leaves their obsession horribly uneasy on a regular basis." },
    { "name": "Goat", "class": "Outcasts", "description": "Literally not a threat, and somehow only makes it near the end from either luck, or by being carried all this way." },
    { "name": "Brooder", "class": "Outcasts", "description": "Lamenting over something on a regular basis, the air around them always seems sluggish. However, their words easily catch the attention of others when they speak up." },
    { "name": "Bimbo", "class": "Jesters", "gender": ["Female"], "description": "The one with good looks, good talent, and a huge heart. All of which compensate for their lack of insight and general wits." },
    { "name": "Himbo", "class": "Jesters", "gender": ["Male", "Non-binary"], "description": "The one with good looks, good talent, and a huge heart. All of which compensate for their lack of insight and general wits." },
    { "name": "Iron Fist", "class": "Strategists", "description": "Quickly compels others into alliances, citing necessity, but rules them despotically, and is always pressuring the others to keep the herd mentality or face their wrath." },
    {
        "name": "Iron Matron",
        "class": "Villains",
        "gender": ["Female"],
        "description": "Thrives in creating havoc. While they can be fun, they can also be a massive thorn in the side."
    },
    { "name": "Veteran", "class": "Superfans", "description": "Someone who's been through this entire schtick before, and has an understanding of all the tricks that get thrown around.", },
    { "name": "Drama Queen", "class": "Confessionalists", "description": "Everything is taken far more seriously than it actually is, and has a hard time believing things weren't masterfully set up." },
    { "name": "Free Agent", "class": "Floaters", "description": "Everything they do is within their own terms, rarely ever effected by others thoughts or opinions." },
    {
        "name": "Free Spirit",
        "class": "Floaters",
        "description": "Someone who's been through this entire schtick once or twice before, and basically has an understanding of all the tricks that get thrown around."
    },
    { "name": "Enigma", "class": "Floaters", "description": "No one in the house could possibly guess what they're thinking, and their decisions only lead to more confusion." },
    { "name": "Lone Wolf", "class": "Outcasts", "description": "They're the one who's doing things on their own, rarely seen with anyone at their side. However, whether an actual loner, or someone finding peace in the quiet, they're prone to being cornered easily." },
    { "name": "Social Butterfly", "class": "Social Butterflies", "description": "Tries to be friends with anyone within the household, even to those who seem like a bad friend in general. Their vote is often hard to predict, as they likely just picked one at random." },
    { "name": "Reality Veteran", "class": "Social Butterflies", "description": "Has been through these sorts of things before, already knows how it'll end for the most part. Though very easily targeted, they still enjoy making things more interesting for the love of the game." },
    {
        "name": "Peacemaker",
        "class": "Homemakers",
        "description": "Someone who's been through this entire schtick once or twice before, and basically has an understanding of all the tricks that get thrown around."
    },
    { "name": "Flirt", "class": "Showmances", "description": "The one that can make almost anybody go red, they often use their sweet-talk and charming vibe to get through to the end. Everyone knows they're not trustworthy, but some just can't resist." },
    { "name": "Pot Stirrer", "class": "Villains", "description": "Suffering from constant boredom, this person seeks to create discord where there was none and bring despair to a peaceful Household. All just to make it all the more entertaining." },
    { "name": "Challenge Beast", "class": "Comp Beasts", "description": "Born for the thrill of competition, every weekly challenge is but another game for them to go toe-to-toe with others." },
    { "name": "Philosopher", "class": "Superfans", "description": "They always reach for the deeper meanings of the game's events, which sometimes leads to strokes of genius, and other times showcasing pointless overthinking." },
    { "name": "Trustworthy", "class": "Homemakers", "description": "They're a player that anyone wants on their team, playing the game with pure honesty. Which is exactly why they nearly always get a say during voting." },
    { "name": "Schoolteacher", "class": "Homemakers", "description": "Sometimes strict, but ultimately caring, trying to help others achieve success and teach them the game, even if they end up getting left in the dust down the road." },
    { "name": "Manipulator", "class": "Strategists", "description": "With alluring words of false promises, and relationships built on lies, they can easily make anyone their pawn." },
    { "name": "Idol", "class": "Production Pets", "description": "A people-pleaser whose worth is measured by the shine of their spotlight. They are amiable, charming, and above all, utterly exhausted trying to win the audience." },
    { "name": "Con Artist", "class": "Villains", "description": "Maker of deals, ones so irresistible for those desperate. No matter how much you pre-plan for an eventual fraud by them, their trap could already be dragging you under." },
    { "name": "Train Wreck", "class": "Strategists", "description": "Extremely anxious and overthinking every single comment that comes their way. Quickly leaves alliances out of a sense of uselessness and wonders if their friends will vote them off soon." },
    { "name": "Heiress", "class": "Production Pets", "gender": ["Female"], "description": "That one girl that always gets what they want, and usually gets it unfortunately due to her skill or fortune. However, if she fails to get what she desires, it's a problem for the whole house." },
    { "name": "Heir", "class": "Production Pets", "gender": ["Male", "Non-binary"], "description": "That one guy that always gets what they want, and usually gets it unfortunately due to his skill or fortune. However, if he fails to get what he desires, it's a problem for the whole house." },
    {
        "name": "Tomboy",
        "class": "Floaters",
        "gender": ["Female"],
        "description": "Someone who's been through this entire schtick once or twice before, and basically has an understanding of all the tricks that get thrown around."
    },
    { "name": "Spinmaster", "class": "Strategists", "description": "A master of manipulation, they can twist anyone's view of their actions to their own benefit." },
    { "name": "Firecracker", "class": "Confessionalists", "description": "They're always in the middle of some kind of meaningless trouble, often times creating a whole spin-off of insanity for others to watch in amusement. Though, people forget that they're still a real opponent." },
    { "name": "Homemaker", "class": "Confessionalists", "description": "Whether finding charm in many different day-to-day things, or nagging others for not meeting the standard, everyone can tell they'd make an unfortunately great parent." },
    { "name": "Opportunist", "class": "Strategists", "description": "They'll never act first, always waiting for someone else to mess up before taking initiative right after." },
    { "name": "Clique Leader", "class": "Social Butterflies", "description": "A rather stereotypical leading figure, their attitude and forced formality creates an air of experience that convinces others to follow. Even if they sometimes lead people to a catastrophic failure." },
    { "name": "Southern Belle", "class": "Floaters", "gender": ["Female"], "description": "A sweetness so strong it could ruin your blood sugar, everyone can't help but feel heard by them. However, underneath that kindness is but another contestant trying to win." },
    { "name": "Girl Next Door", "class": "Production Pets", "gender": ["Female"], "description": "A house favorite, a loving person who genuinely only wants the best for everyone. Others will make sure they'll last for as long as possible, a payment for their kindness." },
    { "name": "Boy Next Door", "class": "Production Pets", "gender": ["Male"], "description": "A house favorite, a loving person who genuinely only wants the best for everyone. Others will make sure they'll last for as long as possible, a payment for their kindness." },
    { "name": "Person Next Door", "class": "Production Pets", "gender": ["Non-binary"], "description": "A house favorite, a loving person who genuinely only wants the best for everyone. Others will make sure they'll last for as long as possible, a payment for their kindness." },
    {
        "name": "Primadonna",
        "class": "Confessionalists",
        "gender": ["Female"],
        "description": "Someone who's been through this entire schtick once or twice before, and basically has an understanding of all the tricks that get thrown around."
    },
    { "name": "Ingenue", "class": "Underdogs", "gender": ["Female"], "description": "Soft and loving on the outside, but actually a ruthless gamechanger on the inside. Hard to predict, but often avoids cutting down those who are kinder to them.", stats: { physical: 2, mental: 3, stamina: 4, charisma: 7, temper: 6, luck: 8 } },
    { "name": "Chad", "class": "Comp Beasts", "gender": ["Male", "Non-binary"], "description": "They're way too cool for their own good, and it leaves everyone stunned. It's hard not to get along with them, but trying to strategize with them is a different thing entirely." },
    { "name": "Renegade", "class": "Villains", "description": "Refuses to take orders, and always finds a way to do their own thing. Despite this, they never really seem to be other's main target." },
    { "name": "Toxic Partner", "class": "Showmances", "description": "A thorn of love or partnership to someone's side, they're easily envious or spiteful to those who takes their special someone's attention or winnings, which just makes it harder for that someone to actually win." },
    { "name": "Total Package", "class": "Comp Beasts", "description": "They're a player with insane skills in about every competition, which goes unnoticed until the point where they've shown a clean record in every challenge put in front of them." },
    { "name": "Lover", "class": "Showmances", "description": "A romantic with their head in the clouds, believing in love at first sight (Which happens constantly). May or may not have the charm to back up their many \"one true loves,\" but does cause a lot of unintentional trouble." },
    { "name": "Under-the-Radar", "class": "Floaters", "description": "A silent but deadly player, they play the long game of mediocracy until the reach a position of absolute power." },
    { "name": "Cynic", "class": "Outcasts", "description": "Unashamedly confident everyone here is working only for themselves, and scornfully looks at those they interact with as trying to manipulate them." },
    { "name": "Confessor", "class": "Confessionalists", "description": "Usually the one to accidently start rumors or unveil secrets, they're known to be quite a blabbermouth. Though some may find their info-dumping worthwhile to winning." },
    { "name": "Alpha", "class": "Confessionalists", "description": "Do you need a description for this kind of character...?" },
    {
        "name": "Goth",
        "class": "Outcasts",
        "description": "Someone who's been through this entire schtick once or twice before, and basically has an understanding of all the tricks that get thrown around."
    },
    { "name": "Logician", "class": "Strategists", "description": "A player who's never caught up in their own feelings, using the most logical points for their actions. Morality is sometimes an afterthought.", stats: { physical: 2, mental: 10, stamina: 5, charisma: 3, temper: 5, luck: 5 } },
    {
        "name": "Showmance Queen",
        "class": "Showmances",
        "gender": ["Female"],
        "description": "Someone who's been through this entire schtick once or twice before, and basically has an understanding of all the tricks that get thrown around."
    },
    { "name": "Sweetheart", "class": "Production Pets", "description": "The super kind one that everyone trusts, always trying their best to make everyone's day just a little brighter. However, that doesn't mean they've forgotten the point of the game." },
    { "name": "Rookie", "class": "Underdogs", "description": "New to the unspoken rules of competition, they came here expecting just a fun vacation with some possible new friends. An easy target for those with experience." },
    { "name": "Neat Freak", "class": "Homemakers", "description": "Obsessively preoccupied with cleanliness and order, you'll never find them very far from the dust pan or broom." },
    { "name": "Romantic", "class": "Showmances", "description": "Believing that they'll find their true love here, they often act based on that ideal. Love comes first, even if they should be more reasonable." },
    { "name": "Showman", "class": "Production Pets", "description": "All they do is done for the viewers and attention, but quickly loses composure when they aren't given that." },
    { "name": "Golden Child", "class": "Production Pets", "description": "Someone who's been through this entire schtick once or twice before, and basically has an understanding of all the tricks that get thrown around." },
    {
        "name": "Mystic",
        "class": "Outcasts",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    {
        "name": "Klutz",
        "class": "Jesters",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    {
        "name": "Mimic",
        "class": "Jesters",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    {
        "name": "Homewrecker",
        "class": "Villains",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
    {
        "name": "Snake",
        "class": "Villains",
        "description": "Excels in physical activities, but often struggles with mind games and social cues.",
    },
];

export const ARCHETYPE_CLASS_MAP = Object.fromEntries(ARCHETYPES.map(a => [a.name, a.class]));

export const EVICTION_SPEECHES: Record<string, string[]> = {
    "Activist": [
        "{name} delivers a passionate plea, urging the houseguests to stand up to the majority and protect the underdogs.",
        "{name} frames their stay as a fight for fairness in the house, challenging voters to make the courageous choice.",
        "{name} calls out the current power structure and asks the house to keep a fearless advocate in the game."
    ],
    "Airhead": [
        "{name} rambles cheerfully through their speech, seemingly forgetting who nominated them before thanking everyone anyway.",
        "{name} admits they barely understand the game's strategy, arguing that keeping them around poses zero threat to anyone.",
        "{name} gives a scatterbrained, upbeat plea focused mostly on snacks, house vibes, and wishing everyone luck."
    ],
    "Alpha": [
        "{name} stands tall and challenges the house to keep strong competitors around rather than taking the easy way out.",
        "{name} reminds the room of their loyalty and strength, pitching themselves as an asset who will protect their allies.",
        "{name} delivers a confident, no-nonsense speech asserting that strong players keep shields like them in the game."
    ],
    "Analyst": [
        "{name} breaks down the house numbers, arguing logically that keeping them lowers everyone else's target probability next week.",
        "{name} pitches their sharp read on house dynamics, offering to share their strategic insights with anyone who votes to save them.",
        "{name} lays out a calm, calculated case showing why evicting them is a statistical mistake for the majority."
    ],
    "Athlete": [
        "{name} emphasizes their competitive grit, promising to win upcoming challenges to keep their supporters safe.",
        "{name} treats the speech like a halftime huddle, rallying the house to keep a proven team player on the roster.",
        "{name} makes the case that taking out a strong competitor too early leaves the house vulnerable in future competitions."
    ],
    "Attorney": [
        "{name} delivers a sharp closing argument, laying out the facts of their loyalty and cross-examining the logic of their nomination.",
        "{name} urges the voters to weigh the evidence rather than house rumors before casting their ballots.",
        "{name} methodically argues why their eviction only benefits a select few players in the room."
    ],
    "Backbone": [
        "{name} reminds their allies how often they have absorbed pressure and held the group together during tough weeks.",
        "{name} makes a steady, grounded appeal, asking the houseguests to finally return the loyalty they have shown since Day 1.",
        "{name} argues that removing a reliable pillar of the house will cause everyone's game to crumble."
    ],
    "Beauty Queen": [
        "{name} delivers a poised, polished speech, balancing southern charm with a firm reminder of their fierce loyalty.",
        "{name} flashes a confident smile and promises to fight hard for anyone who keeps them in the running.",
        "{name} addresses the room with effortless grace, making it clear they aren't ready to give up their spot yet."
    ],
    "Bimbo": [
        "{name} giggles through a lighthearted plea, insisting they are way too focused on having fun to ever mastermind a blindside.",
        "{name} promises to keep the house vibes cute and drama-free if the houseguests vote to keep them around.",
        "{name} breezily argues that evicting someone so harmless would be a total waste of an HOH reign."
    ],
    "Blank Slate": [
        "{name} points out that they have no rigid ties in the house, offering their open vote to whoever saves them tonight.",
        "{name} pitches themselves as a clean slate with zero blood on their hands and plenty of room to work with anyone.",
        "{name} asks why the house would target someone who hasn't even aligned against them yet."
    ],
    "Bookworm": [
        "{name} references classic Big Brother history, arguing that evicting them right now is a textbook strategic blunder.",
        "{name} highlights their quiet observation skills, offering to share everything they have noticed from the sidelines.",
        "{name} asks the houseguests not to close the book on their game before the second half even begins."
    ],
    "Boy Next Door": [
        "{name} gives a humble, relatable speech about playing an honest game and valuing the friendships they have built.",
        "{name} keeps things simple and sincere, promising zero drama and complete loyalty to anyone who votes to keep them.",
        "{name} expresses genuine gratitude for the experience while asking for one more week with the group."
    ],
    "Brooder": [
        "{name} keeps their remarks brief and intense, reminding the room that their quiet loyalty speaks louder than empty promises.",
        "{name} skips the theatrics and simply states that anyone who saves them will have a fierce ally in their corner.",
        "{name} stares down the room with quiet resolve, refusing to beg while making it clear they won't forget who keeps them."
    ],
    "Bully": [
        "{name} delivers an intimidating speech, warning the houseguests that voting against them will come with heavy consequences.",
        "{name} dares the room to actually make the move, insisting none of them have the nerve to follow through.",
        "{name} pitches themselves as an enforcer willing to do the house's dirty work if kept around."
    ],
    "Bureaucrat": [
        "{name} cites previous house agreements and alliance protocols, arguing that their eviction violates the established plan.",
        "{name} pitches themselves as a predictable, orderly voting partner in an otherwise chaotic house.",
        "{name} methodically outlines why following proper strategic procedure means keeping them over their co-nominee."
    ],
    "Burnout": [
        "{name} gives a low-energy shrug of a speech, insisting they are far too tired to scheme against anyone.",
        "{name} casually asks to be kept around as an easy, low-maintenance number who won't rock the boat.",
        "{name} barely hides a yawn while promising never to nominate anyone if allowed to stay and relax."
    ],
    "Chad": [
        "{name} hypes up the living room, pitching themselves as an ultra-loyal bro who will crush comps for the squad.",
        "{name} argues that the house energy will tank if they leave, urging everyone to keep the good times rolling.",
        "{name} keeps things upbeat and high-energy, promising to be a ride-or-die team player if saved."
    ],
    "Challenge Beast": [
        "{name} leans into their competitive reputation, promising to use their challenge wins to protect the people who save them.",
        "{name} warns the house that taking out a strong competitor now leaves them defenseless against the other side.",
        "{name} pitches themselves as both a shield and a weapon ready to win power for their allies."
    ],
    "Chaos Agent": [
        "{name} warns the room that the house will become painfully boring without them around to shake things up.",
        "{name} pitches their unpredictability as an asset, arguing that nobody can plan around them—including the majority's enemies.",
        "{name} grins through an erratic plea, daring the houseguests to keep a wildcard in the mix."
    ],
    "Charmer": [
        "{name} works the room effortlessly, leaning on their personal bonds and humor to remind everyone how much fun they bring.",
        "{name} gives a warm, charismatic speech aimed at pulling on the heartstrings of every ally in the living room.",
        "{name} promises to keep lifting spirits and making everyone laugh if given another week in the house."
    ],
    "Clique Leader": [
        "{name} addresses their inner circle directly, reminding them to stick to the plan and protect their core numbers.",
        "{name} projects authority from the block, warning allies that letting outsiders dictate the vote will unravel their group.",
        "{name} urges the majority to hold the line and keep their leadership intact."
    ],
    "Con Artist": [
        "{name} smoothly spins their past deception as a useful skill, offering to put their persuasion to work for whoever saves them.",
        "{name} delivers a slick, convincing pitch tailored to make every voter feel like they are getting the better end of the deal.",
        "{name} argues that having a master talker in their pocket is far safer than sending them out the door."
    ],
    "Confessor": [
        "{name} hints at all the house secrets they have been told, offering to share that intel with anyone who votes to keep them.",
        "{name} reminds the houseguests how often they have served as a trusted sounding board and asks for that grace in return.",
        "{name} subtly makes it clear they know where all the alliances stand and are ready to talk if saved."
    ],
    "Crybaby": [
        "{name} chokes back tears throughout their plea, expressing how deeply they care about everyone in the house.",
        "{name} gets visibly emotional on the block, begging for one more chance while promising complete loyalty.",
        "{name} wipes away tears as they tell the room they aren't ready for their dream experience to end."
    ],
    "Cynic": [
        "{name} skips the sentimental clichés, dryly noting that everyone has already made up their minds anyway.",
        "{name} points out that at least they don't fake their feelings like half the house, pitching honesty over flattery.",
        "{name} delivers a blunt, unvarnished assessment of why evicting them won't actually solve anyone's problems."
    ],
    "Dark Horse": [
        "{name} reminds the room that they have quietly survived every obstacle so far and are just hitting their stride.",
        "{name} makes an understated, confident case that they still have plenty of untapped value to offer as a clutch vote.",
        "{name} urges the houseguests not to overlook them, promising to step up when it matters most."
    ],
    "Den Father": [
        "{name} speaks with paternal warmth, reminding the houseguests how much they have looked out for everyone like family.",
        "{name} offers steady, grounding words, asking for one more week to keep peace and guidance in the house.",
        "{name} tells the room they are proud of everyone regardless of the vote, while hoping to stick around a little longer."
    ],
    "Den Mother": [
        "{name} delivers a nurturing, heartfelt plea, reminding the house how much care and comfort they have poured into the group.",
        "{name} asks the houseguests not to send their house mom packing, promising continued warmth and loyalty.",
        "{name} addresses the room like a loving parent, hoping the bonds they have built will keep them safe."
    ],
    "Devotee": [
        "{name} emphasizes their unshakable faithfulness to their word, arguing that true loyalty is too rare to vote out.",
        "{name} promises total devotion to whoever saves them, noting they have never once flipped on an ally.",
        "{name} makes a principled stand on loyalty, urging the voters to reward trustworthiness."
    ],
    "Dictator": [
        "{name} speaks with commanding authority, asserting that the house will descend into chaos without their firm control.",
        "{name} reminds the room of the benefits of staying in their good graces—and the risks of crossing them.",
        "{name} frames their stay as essential to maintaining order and protecting their loyal followers."
    ],
    "Drama Queen": [
        "{name} gasps and clutches their chest, proclaiming that their eviction would be the greatest tragedy of the season.",
        "{name} delivers a theatrical, over-the-top plea begging the houseguests not to turn their life into a nightmare.",
        "{name} dramatically reminds the room that all the entertainment walks out the door if they are evicted."
    ],
    "Enigma": [
        "{name} keeps their cards close to their chest, offering a cryptic hint that keeping them reveals hidden advantages.",
        "{name} leans into their mysterious reputation, pitching themselves as an unreadable asset for whoever saves them.",
        "{name} leaves the room guessing with a brief, intriguing speech that reveals almost nothing while promising plenty."
    ],
    "Farmhand": [
        "{name} speaks plainly and honestly, comparing their game to hard work, grit, and keeping a promise.",
        "{name} argues that you don't discard a reliable worker when there is still plenty of heavy lifting left to do.",
        "{name} delivers a grounded, no-frills plea built on mutual loyalty and elbow grease."
    ],
    "Firecracker": [
        "{name} delivers a high-voltage, fiery speech, promising to fight tooth and nail for anyone who saves them.",
        "{name} refuses to go down quietly, rallying the houseguests to make a bold move and blow up the status quo.",
        "{name} packs plenty of punch into a short plea, proving they aren't afraid to take on the biggest targets in the room."
    ],
    "First Boot": [
        "{name} awkwardly jokes about avoiding the dreaded first-boot title, pitching themselves as an easy, harmless number.",
        "{name} nervously asks the houseguests to give an underdog a fighting chance rather than taking the obvious early vote.",
        "{name} promises to stay completely out of the way and vote however their saviors want if spared."
    ],
    "Fixer": [
        "{name} reminds the house how often they have quietly cleaned up messes and smoothed over conflicts behind the scenes.",
        "{name} pitches themselves as a problem-solver who can put out fires before they reach their allies' doorsteps.",
        "{name} argues that removing the only person who knows how to fix house fallout is a dangerous mistake."
    ],
    "Flirt": [
        "{name} flashes a playful grin and teases the room, asking how anyone could bear to send them home so soon.",
        "{name} leans on charm and flirtatious banter, promising to make keeping them around well worth everyone's while.",
        "{name} delivers a breezy, captivating plea aimed at winning over their closest crushes and allies."
    ],
    "Follower": [
        "{name} openly states they have no interest in running the house, offering themselves as a completely obedient vote.",
        "{name} pitches themselves as an easy, drama-free number willing to take direction from whoever saves them.",
        "{name} asks why anyone would evict a guaranteed loyal follower instead of targeting an actual threat."
    ],
    "Free Agent": [
        "{name} highlights their independence from any alliance, putting their vote directly on the open market for next week.",
        "{name} pitches themselves as a solo mercenary ready to target whoever their saviors point them toward.",
        "{name} urges the house not to waste a vote on a free agent while massive alliances operate unchecked."
    ],
    "Free Spirit": [
        "{name} delivers a laid-back, positive speech about good energy, gratitude, and going with the flow of the game.",
        "{name} assures the room they hold zero malice toward anyone, hoping to keep spreading peace and good vibes.",
        "{name} smiles serenely through their plea, leaving their fate to the universe while expressing love for the house."
    ],
    "Gambler": [
        "{name} frames keeping them as a high-upside bet, promising to take big risks so their allies don't have to.",
        "{name} goes all-in on their plea, urging the voters to roll the dice on a bold player rather than playing it safe.",
        "{name} pitches themselves as a risk-taker willing to make the aggressive moves needed to shake up the house."
    ],
    "Girl Next Door": [
        "{name} gives a sweet, genuine speech about the real friendships they have formed and their desire to stay loyal.",
        "{name} speaks from the heart, assuring the houseguests they could never backstab the people who save them.",
        "{name} keeps things warm and approachable, asking for one more week to prove their loyalty."
    ],
    "Goat": [
        "{name} candidly points out that they have zero chance of winning a jury vote, pitching themselves as an ideal finale seat.",
        "{name} argues that keeping an obvious non-threat improves everyone else's odds of winning at the end.",
        "{name} shamelessly leans into their lack of winning equity, reminding voters how easy they would be to beat."
    ],
    "Golden Child": [
        "{name} speaks with earnest sincerity, reminding the room they have played with total honesty and integrity since Day 1.",
        "{name} urges the houseguests not to punish clean, trustworthy gameplay by sending them home.",
        "{name} promises that anyone who stands by them tonight will gain an unbreakable ally for the rest of the season."
    ],
    "Goth": [
        "{name} delivers a deadpan, darkly humorous plea, noting they are perfectly comfortable doing the house's dirty work in the shadows.",
        "{name} contrasts their dry honesty with the fake smiles around the room, pitching themselves as a loyal dark horse.",
        "{name} calmly warns the majority that the house will lose its edge if they send them packing."
    ],
    "Healer": [
        "{name} reminds the houseguests how often they have helped calm tensions and mend broken relationships.",
        "{name} speaks gently about preserving emotional balance and harmony in a high-stress environment.",
        "{name} asks the room to keep someone who genuinely cares about everyone's well-being."
    ],
    "Heir": [
        "{name} assures the room they aren't desperate for the prize money, giving them zero reason to betray their allies for cash.",
        "{name} speaks with polished confidence, emphasizing that protecting their reputation means always keeping their word.",
        "{name} frames keeping them as a smart, dependable investment for the rest of the game."
    ],
    "Heiress": [
        "{name} breezily mentions they don't even need the prize money, promising to help carry their saviors to the end.",
        "{name} delivers a glamorous, confident plea, declaring that sending them home now would be a terrible lapse in taste.",
        "{name} assures the room that a player of their class never forgets a favor."
    ],
    "Hero": [
        "{name} delivers an inspiring speech about courage, honor, and standing up for the people who can't protect themselves.",
        "{name} pledges to fall on their sword before ever betraying an ally, urging the house to keep integrity alive.",
        "{name} rallies the room to make the noble move and keep a loyal protector in the game."
    ],
    "Himbo": [
        "{name} flexes a big smile and promises not to overthink strategy—just to win comps and make breakfast for everyone.",
        "{name} expresses boundless affection for the houseguests, pitching pure muscle and golden-retriever loyalty.",
        "{name} cheerfully admits strategy isn't their strong suit while promising 100% devotion to whoever saves them."
    ],
    "Homemaker": [
        "{name} reminds the houseguests who has been keeping the kitchen spotless and cooking warm meals every single day.",
        "{name} speaks warmly about turning the house into a home, asking to stay and keep taking care of everyone.",
        "{name} playfully warns the room to consider what the dishes and pantry will look like if they get evicted."
    ],
    "Hot Mess": [
        "{name} self-deprecatingly lists their own daily disasters, proving they are far too chaotic to ever mastermind a threat.",
        "{name} promises to finally get their act together starting tomorrow if the houseguests just spare them tonight.",
        "{name} argues that keeping a walking distraction around keeps the spotlight safely off everyone else."
    ],
    "Idol": [
        "{name} leans on their natural influence in the house, offering to use their social pull to protect whoever saves them.",
        "{name} speaks with effortless magnetism, reminding the room how easily they can rally momentum when it counts.",
        "{name} urges the voters not to cut off one of the most persuasive voices in their corner."
    ],
    "Ingenue": [
        "{name} earnestly admits they are still learning the ropes, asking for one more week to grow under their allies' guidance.",
        "{name} delivers a wide-eyed, hopeful plea, promising to listen closely and vote faithfully if spared.",
        "{name} asks the houseguests not to cut their journey short just as they are finally finding their footing."
    ],
    "Iron Fist": [
        "{name} delivers a stern, uncompromising speech, promising ruthless protection for allies and swift retaliation for enemies.",
        "{name} argues that soft gameplay gets punished, urging the room to keep someone tough enough to hold the line.",
        "{name} projects total discipline, making it clear they won't fold under pressure."
    ],
    "Iron Matron": [
        "{name} addresses the room with regal authority, reminding everyone that she expects loyalty and always repays it in full.",
        "{name} warns the houseguests that removing a firm, steady hand will only invite sloppy gameplay.",
        "{name} delivers a crisp, commanding plea built on respect, order, and unbreakable deals."
    ],
    "Jester": [
        "{name} cracks a few jokes to break the tension, asking who will keep the house sane without the resident comedian.",
        "{name} argues that nobody ever hands the grand prize to the class clown, making them a harmless keep.",
        "{name} keeps the mood light on the block, promising plenty more laughs if allowed to stay."
    ],
    "Karen": [
        "{name} indignantly declares their nomination completely unacceptable, demanding the houseguests correct the mistake immediately.",
        "{name} complains sharply about unfair treatment while insisting their co-nominee is the real problem.",
        "{name} warns the room that they will make sure everyone hears about how poorly this vote was handled if evicted."
    ],
    "Leader": [
        "{name} points out how often they have stepped up to make tough decisions and absorb heat on behalf of the group.",
        "{name} compares the house to a ship that needs a steady captain at the helm to navigate the weeks ahead.",
        "{name} urges their allies to stick with the plan and keep their organizer in the game."
    ],
    "Logician": [
        "{name} lays out a strictly rational case, stripping away emotion to show why keeping them maximizes everyone's odds.",
        "{name} argues objectively that removing a predictable ally in favor of a volatile variable defies basic logic.",
        "{name} concludes their concise plea by noting that every logical scenario favors keeping them in the house."
    ],
    "Lone Wolf": [
        "{name} emphasizes that they have no outside alliance pulling their strings, meaning their loyalty won't be divided if saved.",
        "{name} argues that solo players pose zero threat of forming a voting bloc against the house.",
        "{name} urges the voters not to do the big alliances' dirty work by picking off an independent player."
    ],
    "Lover": [
        "{name} speaks passionately about the deep emotional bonds they have formed, begging not to be torn away from the people they care about.",
        "{name} wears their heart on their sleeve, promising unconditional devotion to anyone who keeps them safe.",
        "{name} delivers a romantic, heartfelt appeal focused entirely on love, connection, and loyalty."
    ],
    "Loyal Ally": [
        "{name} reminds the room that they have never once broken a promise or flipped a vote since walking through the door.",
        "{name} offers an ironclad guarantee of loyalty, pitching themselves as the most dependable vote in the house.",
        "{name} urges the voters not to throw away a proven, rock-solid ally in a house full of flippers."
    ],
    "Manipulator": [
        "{name} subtly pitches their persuasive skills as a weapon that can be aimed at the majority's enemies next week.",
        "{name} argues that keeping someone who knows how to shift targets away from allies is far smarter than evicting them.",
        "{name} delivers a smooth, calculated plea designed to plant doubts about their co-nominee."
    ],
    "Mastermind": [
        "{name} pitches their strategic vision, offering to map out a path to the endgame for anyone smart enough to keep them.",
        "{name} argues that removing the sharpest strategic mind in the house leaves everyone flying blind.",
        "{name} calmly reminds the room that while others react, they plan three steps ahead—and can do so on their allies' behalf."
    ],
    "Meat Shield": [
        "{name} openly pitches themselves as a massive target who will continue absorbing heat so their allies don't have to.",
        "{name} asks why anyone would expose themselves next week when they can keep a willing shield right in front of them.",
        "{name} leans into their intimidating presence, reminding the room that everyone aims at them first."
    ],
    "Neat Freak": [
        "{name} gestures around the room, reminding everyone who keeps the kitchen sanitized and the house livable.",
        "{name} playfully threatens a total breakdown in household cleanliness if the voters send them home tonight.",
        "{name} pitches themselves as an essential caretaker who keeps the house organized and stress-free."
    ],
    "Nerd": [
        "{name} cites obscure Big Brother trivia and tiebreaker stats, pitching themselves as a walking strategy encyclopedia.",
        "{name} points out they pose zero physical threat in endurance comps while offering sharp mental-comp backup.",
        "{name} earnestly promises fierce loyalty to anyone willing to keep a super-smart ally in their corner."
    ],
    "Old Soul": [
        "{name} speaks with calm wisdom, reminding the houseguests of the lasting value of a kept promise.",
        "{name} offers a steady, grounded presence amid the house chaos, asking for one more week to share perspective.",
        "{name} assures the room they never get rattled by petty drama and always treat people right."
    ],
    "Opportunist": [
        "{name} frames saving them as a golden opportunity to put a flexible, deal-making player squarely in their debt.",
        "{name} notes they hold zero grudges and are ready to immediately align with whoever makes the smart move tonight.",
        "{name} pitches themselves as a pragmatic partner who always knows how to capitalize on shifting power."
    ],
    "Overplayer": [
        "{name} sheepishly admits to overthinking things this week, promising to dial it back and play a quiet, supportive role.",
        "{name} argues that their hyperactive reputation makes them an easy distraction who keeps targets off everyone else.",
        "{name} vows to stop scheming around the clock if given one more week to prove they can lay low."
    ],
    "Paranoid": [
        "{name} pitches their constant vigilance as an early-warning system that can spot blindsides before they happen.",
        "{name} insists their suspicions are usually right, promising to keep watching every corner of the house for their saviors.",
        "{name} argues that keeping someone who never stops paying attention is the best insurance policy in the game."
    ],
    "Parasite": [
        "{name} happily offers to attach themselves to whoever saves them, promising zero ambition to take the spotlight.",
        "{name} pitches themselves as a low-threat dependent who will feed intel to their protectors in exchange for safety.",
        "{name} asks why anyone would waste an eviction on someone who relies entirely on stronger players to survive."
    ],
    "Pariah": [
        "{name} points out that as a house outcast, they have nowhere else to turn—guaranteeing 100% loyalty to whoever saves them.",
        "{name} argues that evicting the easy target is a wasted move compared to gaining a deeply grateful ally.",
        "{name} asks for a single lifeline, promising to owe their entire game to the people who keep them."
    ],
    "Party Animal": [
        "{name} rallies the room with high energy, warning that backyard hangs won't be nearly as fun without them.",
        "{name} keeps the mood festive on the block, promising to keep morale and celebrations sky-high if spared.",
        "{name} urges the houseguests not to kill the party early by sending them home."
    ],
    "Peacemaker": [
        "{name} reminds the house how often they have stepped in to de-escalate arguments and bridge divides.",
        "{name} argues that removing the neutral glue holding the house together will lead to nonstop conflict.",
        "{name} asks the voters to preserve calm and open communication by keeping them in the game."
    ],
    "Person Next Door": [
        "{name} gives a down-to-earth, friendly plea, emphasizing fairness, good conversation, and genuine loyalty.",
        "{name} keeps things relatable and drama-free, thanking everyone for the memories while hoping to make more.",
        "{name} assures the room that what you see is what you get—an honest, grounded ally."
    ],
    "Philosopher": [
        "{name} delivers a reflective speech, asking the houseguests to consider what kind of game they want to define their journey.",
        "{name} speaks thoughtfully about loyalty, purpose, and growth, expressing hope that their experiment isn't over yet.",
        "{name} leaves the room pondering the deeper meaning of trust before taking their seat."
    ],
    "Physical Threat": [
        "{name} leans into their strength, promising to use future HOH wins to shield the people who vote to keep them.",
        "{name} warns the room that eliminating physical muscle now leaves them vulnerable against the opposing side.",
        "{name} pitches themselves as a powerhouse ally ready to carry the team in upcoming challenges."
    ],
    "Pick-Me": [
        "{name} eagerly contrasts themselves with their co-nominee, insisting they are way easier to work with and zero drama.",
        "{name} promises to be the ultimate cheerleader for whoever saves them, pleading earnestly to be chosen.",
        "{name} emphasizes how chill and accommodating they are compared to everyone else on the block."
    ],
    "Pot Stirrer": [
        "{name} slyly notes that their habit of stirring the pot keeps everyone else distracted from targeting the majority.",
        "{name} warns the room that without them dropping hints and sparking drama, the spotlight will shift straight onto the voters.",
        "{name} pitches their chaos as a convenient smokescreen that keeps the heat off their allies."
    ],
    "Preacher": [
        "{name} speaks passionately about integrity, grace, and keeping one's word, urging the voters to follow their conscience.",
        "{name} delivers an uplifting, sermon-like plea for redemption and unity, promising unwavering loyalty to anyone who saves them.",
        "{name} calmly asks the house to stand on principle rather than fear and vote to keep someone of strong conviction."
    ],
    "Primadonna": [
        "{name} addresses the room as though being nominated is a minor administrative error, reminding everyone of their undeniable star power.",
        "{name} gives a dramatic, slightly haughty plea insisting that the house simply cannot afford to lose its main attraction.",
        "{name} delivers a theatrical speech about maintaining high standards, making it clear they expect the voters to correct this mistake."
    ],
    "Reality Veteran": [
        "{name} leans into their past experience, pitching themselves as the ultimate meat shield that every other houseguest will target first.",
        "{name} calmly breaks down the strategic value of keeping a seasoned veteran around to take the heat off newer players.",
        "{name} reminds the room that they know how to navigate endgame chaos and offers their strategic guidance to whoever keeps them."
    ],
    "Rebel": [
        "{name} urges the houseguests to defy the majority alliance's orders and make a bold, independent move by keeping them.",
        "{name} delivers a defiant speech refusing to beg, instead challenging the voters to shake up the status quo.",
        "{name} calls out the house's herd mentality and pitches themselves as the fearless ally needed to overthrow the power structure."
    ],
    "Renegade": [
        "{name} speaks with cool confidence, reminding the room that they play by their own rules and always protect those who save them.",
        "{name} pitches themselves as a fearless outlaw willing to take the big shots other players are too scared to make.",
        "{name} keeps it short and rebellious, telling the house that safe moves never win and offering their loyalty to anyone bold enough to keep them."
    ],
    "Reporter": [
        "{name} frames their pitch like a breaking news update, promising to keep gathering and sharing intel across the house if saved.",
        "{name} highlights their knack for uncovering secrets and tracking alliance shifts, arguing that every player needs a reliable informant.",
        "{name} asks pointed rhetorical questions about who truly benefits from their eviction, urging the voters to look past the surface narrative."
    ],
    "Romantic": [
        "{name} speaks from the heart about the deep bonds they have formed in the house, pleading not to have their story cut short.",
        "{name} delivers a tender, emotional appeal emphasizing love, loyalty, and how much the people in the room mean to them.",
        "{name} wears their heart on their sleeve, promising devotion and unwavering support to the allies who keep their dream alive."
    ],
    "Rookie": [
        "{name} admits they are still learning the ropes of the game, pitching themselves as an easily guided, non-threatening number.",
        "{name} earnestly asks for one more week to figure things out, promising total loyalty to anyone willing to mentor them.",
        "{name} keeps their speech humble and sincere, pointing out that a newcomer poses far less danger than seasoned strategists."
    ],
    "Scapegoat": [
        "{name} ironically points out that everyone already blames them whenever something goes wrong, making them too useful to evict.",
        "{name} expresses frustration over constantly taking the fall for others, offering to help expose the real culprits if saved.",
        "{name} tells the room that keeping an easy target around guarantees everyone else another week of safety."
    ],
    "Schemer": [
        "{name} delivers a sly, knowing pitch, promising to put their manipulative talents to work solely on behalf of whoever keeps them.",
        "{name} subtly plants seeds of doubt about the other nominee while offering their strategic services to the highest bidder.",
        "{name} smiles knowingly and reminds the house that having a clever plotter on your side is far better than sitting next to one on the block."
    ],
    "Schoolteacher": [
        "{name} addresses the living room with calm, classroom-ready authority, encouraging everyone to make a thoughtful, disciplined decision.",
        "{name} speaks patiently about guidance, structure, and helping allies reach their potential, pitching themselves as a steady mentor.",
        "{name} maintains composed poise on the block, reminding the house that patience and level-headedness are vital in the weeks ahead."
    ],
    "Scientist": [
        "{name} frames their survival as a logical experiment, breaking down how keeping them measurably improves the house's odds next week.",
        "{name} speaks methodically about variables, patterns, and outcomes, arguing that evicting them is a statistically flawed move.",
        "{name} delivers a precise, analytical plea, urging the voters to set aside emotion and follow the evidence."
    ],
    "Showman": [
        "{name} turns their final plea into a theatrical performance, promising unforgettable moments and bold entertainment if kept in the house.",
        "{name} addresses the room with grand gestures and charismatic flair, declaring that the show has only just begun.",
        "{name} charms the living room with a lively, high-energy speech aimed at reminding everyone how much fun they bring to the game."
    ],
    "Showmance Queen": [
        "{name} plays up their romantic distractions, arguing that someone so focused on their crush is zero strategic threat to anyone.",
        "{name} pleads with the house not to break up their love story, promising two loyal votes in return for staying.",
        "{name} delivers a sweet, starry-eyed appeal insisting they are here for romance rather than cutthroat gameplay."
    ],
    "Sidekick": [
        "{name} happily pitches themselves as the ultimate loyal number two who has zero desire to steal anyone's spotlight.",
        "{name} promises steadfast support and zero ego, reminding the big players that every leader needs a dependable second-in-command.",
        "{name} delivers an earnest, supportive speech emphasizing teamwork and loyalty to whoever takes them under their wing."
    ],
    "Snob": [
        "{name} delivers a refined, slightly condescending plea suggesting that keeping them maintains the overall class and caliber of the house.",
        "{name} speaks with polished poise, subtly implying that aligning with someone of their sophistication is the only tasteful choice.",
        "{name} addresses the voters with cool superiority, framing their nomination as a lapse in judgment that the house ought to correct."
    ],
    "Social Butterfly": [
        "{name} highlights their ability to talk to every corner of the house, pitching themselves as an invaluable social bridge and connector.",
        "{name} flashes a warm smile and reminds everyone how easy they are to work with, promising to use their social capital to protect allies.",
        "{name} delivers an upbeat, personable plea emphasizing friendship, good vibes, and open lines of communication."
    ],
    "Southern Belle": [
        "{name} turns on the Southern charm, sweetly reminding the room that she never forgets a favor and always repays kindness with loyalty.",
        "{name} delivers a gracious, polite plea full of warmth and hospitality, expressing heartbreak at the thought of leaving so soon.",
        "{name} smiles sweetly while subtly letting the voters know that saving her earns a fierce, devoted ally until the very end."
    ],
    "Spinmaster": [
        "{name} pitches themselves as the ultimate PR strategist, promising to spin any house narrative in favor of whoever keeps them.",
        "{name} smoothly reframes their entire game on the spot, demonstrating how easily they can deflect targets onto other players.",
        "{name} delivers a persuasive, polished speech focused on controlling perception and keeping heat off their allies."
    ],
    "Stalker": [
        "{name} eerily details all the small habits and late-night conversations they have observed, offering their hyper-vigilance to the voters.",
        "{name} promises to keep a close, unblinking eye on the rest of the house so nobody can ever sneak up on their allies.",
        "{name} delivers an intense speech proving they notice everything that happens behind closed doors, pitching themselves as a living security camera."
    ],
    "Stan": [
        "{name} geeks out over simply being in the house, begging the voters not to cut their lifelong dream short just yet.",
        "{name} speaks with pure superfan passion, promising total devotion and respect for the game to anyone who saves them.",
        "{name} earnestly pleads for one more week to experience the competitions and twists they have watched for years."
    ],
    "Sunshine": [
        "{name} radiates warmth and positivity even from the block, reminding everyone how much brightness they bring to stressful days.",
        "{name} delivers a cheerful, uplifting speech thanking everyone for the memories while hoping for one more week to spread good vibes.",
        "{name} smiles brightly and promises to keep morale high and drama low if the house votes to keep them."
    ],
    "Sweetheart": [
        "{name} speaks with genuine kindness and gentle sincerity, expressing how much they care for everyone in the room.",
        "{name} delivers a warm, heartfelt plea promising loyalty, encouragement, and zero malice toward anyone in the house.",
        "{name} asks softly for another chance to stay with the friends they have made, touching the hearts of the voters."
    ],
    "Tank": [
        "{name} pitches themselves as an unstoppable frontline shield capable of absorbing hits so their allies never touch the block.",
        "{name} speaks with rugged determination, reminding the house that having heavy durability on your side pays off in the long run.",
        "{name} delivers a tough, no-nonsense speech promising to endure whatever the game throws at their alliance."
    ],
    "Tech Guru": [
        "{name} compares themselves to the operating system of an alliance, arguing that keeping them keeps the house running efficiently.",
        "{name} speaks calmly about patterns, systems, and optimizing endgame odds, pitching themselves as a quiet strategic asset.",
        "{name} asks the voters not to pull the plug prematurely, promising sharp analysis and reliable support."
    ],
    "Tomboy": [
        "{name} keeps things real and straightforward, promising grit in the competitions and zero petty drama around the house.",
        "{name} delivers a laid-back, honest speech emphasizing toughness, loyalty, and being an easy teammate to get along with.",
        "{name} shrugs off the pressure of the block and tells the voters they can count on them to fight hard when it matters."
    ],
    "Total Package": [
        "{name} confidently highlights their blend of physical, mental, and social strengths, offering all of it to whoever saves them.",
        "{name} argues that keeping a well-rounded ally gives the voters a versatile asset capable of winning any style of competition.",
        "{name} delivers a poised, balanced plea emphasizing both competitive firepower and steadfast social loyalty."
    ],
    "Toxic Partner": [
        "{name} lays on heavy guilt during their speech, reminding their closest allies of everything they have supposedly sacrificed for them.",
        "{name} delivers an intense, possessive plea warning the house that abandoning them now would be a massive betrayal.",
        "{name} frames their erratic behavior as pure devotion, pressuring the voters to prove their loyalty by keeping them."
    ],
    "Train Wreck": [
        "{name} candidly embraces their own chaotic reputation, arguing that nobody in the jury would ever vote for them to win.",
        "{name} points out that their constant messiness keeps everyone distracted and takes the target squarely off the rest of the house.",
        "{name} delivers a frantic, self-deprecating plea insisting they have burned too many bridges to ever be a real threat."
    ],
    "Trustworthy": [
        "{name} stands firmly on their spotless track record, reminding the room that they have never once broken a promise.",
        "{name} delivers a sincere, grounded speech emphasizing honesty, reliability, and the rare value of an unbreakable word.",
        "{name} asks the voters to choose certainty over doubt by keeping someone whose loyalty never wavers."
    ],
    "Under-the-Radar": [
        "{name} quietly pitches themselves as a low-maintenance, drama-free vote who is happy to let bigger players take the spotlight.",
        "{name} points out how little attention they draw, arguing that aligning with them never puts a target on anyone's back.",
        "{name} delivers a calm, understated plea promising steady, silent loyalty without ever making waves."
    ],
    "Untapped Potential": [
        "{name} argues that they have barely scratched the surface of their game, inviting the voters to help shape their next moves.",
        "{name} earnestly asks for one more week to hit their stride and prove how valuable they can be to an alliance.",
        "{name} speaks with hopeful determination, promising to step up and deliver when their allies need them most."
    ],
    "Veteran": [
        "{name} draws on their battle-tested composure, reminding the house that steady experience prevents panic when twists hit.",
        "{name} delivers a seasoned, measured speech emphasizing resilience, adaptability, and endgame know-how.",
        "{name} calmly asks the voters to keep a reliable veteran in the trenches rather than risking chaos with unproven players."
    ],
    "Wallflower": [
        "{name} speaks softly and briefly, reminding everyone that someone so quiet poses zero threat to steal their spotlight.",
        "{name} promises to stay out of the way and be an effortless, loyal vote if allowed to remain in the background.",
        "{name} delivers a shy, gentle plea hoping the house overlooks them in favor of targeting bigger personalities."
    ],
    "Wanderer": [
        "{name} highlights their ability to drift effortlessly between rooms, offering to gather intel without ever looking aligned.",
        "{name} speaks casually about going wherever the wind blows, promising their vote to whoever extends a lifeline tonight.",
        "{name} delivers a relaxed, unattached plea pitching themselves as a flexible floater who can fit into any plan."
    ],
    "Wannabe Villain": [
        "{name} playfully leans into their clumsy scheming, arguing that keeping an obvious villain around makes everyone else look heroic.",
        "{name} offers to wear the black hat and absorb all the house's resentment so the real power players stay clean.",
        "{name} delivers a theatrical, over-the-top speech begging for one more week to keep failing at being a mastermind."
    ],
    "Wild Card": [
        "{name} smiles unpredictably and reminds the room that keeping a wild card keeps every rival alliance guessing.",
        "{name} pitches themselves as a high-reward gamble, promising to bounce straight into the corner of whoever saves them.",
        "{name} delivers an energetic, spontaneous plea arguing that predictable gameplay is an easy way to lose."
    ],
    "Workhorse": [
        "{name} emphasizes their tireless work ethic in both competitions and daily chores, asking the house not to send home their hardest worker.",
        "{name} delivers a grounded, blue-collar plea promising to keep doing the heavy lifting for anyone who votes to save them.",
        "{name} speaks with quiet pride about earning their spot every day and pledges relentless effort if kept in the game."
    ]
};

export const FALLBACK_SPEECHES = [
    "I’ve played this game with everything I have, and I’m not ready to go home yet. Please vote to keep me!",
    "Keeping me in this house is the best move for your game next week. I’ve got your back if you save me tonight.",
    "I still have so much left to give to this game and to my allies here. Give me one more week!"
];

export function getArchetypeClass(archetype: string) {
    return ARCHETYPE_CLASS_MAP[archetype] ?? null;
}

const ROMANCE_ARCHETYPES = new Set<string>(["Flirt", "Showmance Queen", "Lover", "Black Widow", "Romantic", "Toxic Partner"]);
export const isRomanceArchetype = (c: Houseguest) => ROMANCE_ARCHETYPES.has(c.archetype);

export const VOLATILE_ARCHETYPES = new Set([
    "Dictator", "Hot Mess", "Paranoid", "Wannabe Villain",
    "Train Wreck", "Wild Card", "Activist", "Snob", "Physical Threat"
]);