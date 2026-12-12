import { calculateThreatScore, GameState, Houseguest, nonEvictedHouseguestsSplit } from "../../../../model";
import { pickRandom } from "../../../../utils";
import { HouseEventsSceneOptions } from "../../scenes/houseEventsScene";
import { HouseConfessional } from "../confessionalEventFactory";
import { applyEventPopularity } from "../houseEventFactory";
import { HouseEvent } from "../houseEvents";

export interface ConfessionalConfig {
    type?: string;
    weight?: number;
    tags?: string[];
    phases?: string[];
    run: (
        ctx: ConfessionalContext
    ) => HouseEvent;
}

export interface ConfessionalContext {
    splitIndex?: number | null;
    gameState: GameState;
    speaking: Houseguest;
    options: HouseEventsSceneOptions;
    confessional: HouseConfessional;
    other: Houseguest;
    othersNames: string;
}

const dr = (speaking: Houseguest, text: string): HouseEvent => ({
    category: "confessional",
    locations: ["Diary Room"],
    portraits: [speaking],
    text,
});

// UNUSED ai sentences in one of the other sim's files. funny. im gonna need to rewrite this too
export const CONFESSIONAL_CONFIGS: ConfessionalConfig[] = [
    {
        type: "positive",
        weight: 2,
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[6] > -0.4) return null;
            return dr(speaking, pickRandom([
                `${othersNames} is acting like my best friend today, and honestly, it sets off every alarm bell I have. In this house, sudden warmth always comes with strings attached.`,
                `I smiled and nodded with ${othersNames}, but I wasn't born yesterday. Nobody gets that friendly in this game unless they want something.`
            ]));
        }
    },
    {
        type: "positive",
        weight: 2,
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[1] < 0.4 || speaking.traits[0] < 0.4) return null;
            return dr(speaking, pickRandom([
                `Having a real moment with ${othersNames} reminds me that loyalty still means something in here. Once you earn my trust, I ride for you.`,
                `${othersNames} genuinely cares about people, and that's rare in this house. I'm locked in with them—no second guessing.`
            ]));
        }
    },
    {
        type: "positive",
        tags: ["alliance", "strategic", "cooperation"],
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[5] < 0.4 || speaking.stats.charisma < 8) return null;
            return dr(speaking, pickRandom([
                `Of course ${othersNames} wants to align with me. Anyone with half a brain knows I'm the social centerpiece of this house.`,
                `${othersNames} finally realized who's actually running the show here. Smart move on their part—every star needs a supporting cast.`
            ]));
        }
    },
    {
        type: "positive",
        tags: ["heart-to-heart", "alliance"],
        weight: 2,
        run: ({ speaking, other, othersNames }) => {
            if (speaking.traits[2] > -0.4 || other.traits[1] < 0.4) return null;
            return dr(speaking, pickRandom([
                `${othersNames} wears their heart on their sleeve and actually believes every word I say. Having someone that loyal in my pocket is almost too easy.`,
                `I gave ${othersNames} a little fake vulnerability and they bought it hook, line, and sinker. This game is too easy when people play with their hearts.`
            ]));
        }
    },
    {
        type: "positive",
        tags: ["heart-to-heart", "late night"],
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[2] < 0.5) return null;
            return dr(speaking, pickRandom([
                `I hate fake small talk, so actually having an honest, unfiltered conversation with ${othersNames} meant everything to me.`,
                `With ${othersNames}, what you see is what you get. In a house full of actors, that kind of realness is priceless.`
            ]));
        }
    },
    {
        type: "positive",
        tags: ["vulnerability", "support"],
        weight: 4,
        run: ({ speaking, othersNames, confessional }) => {
            const wasSupported = confessional.houseguests[1]?.id === speaking.id;

            if (wasSupported) {
                return dr(speaking, pickRandom([
                    `"I completely hit a wall in the Diary Room today, and I was so embarrassed—until ${othersNames} just sat there and talked me through it without judging me once. I won't forget that."`,
                    `"This game breaks you down in ways you don't expect, and having ${othersNames} actually show up for me when I was at my lowest? That's real loyalty."`
                ]));
            }

            const isGenuine = speaking.traits[0] >= 0.2 || speaking.traits[2] >= 0.2;
            return dr(speaking, pickRandom(isGenuine ? [
                `"Seeing ${othersNames} break down today reminded me that there are real human beings behind all this strategy. Game or no game, I wasn't going to leave them sitting there alone."`,
                `"${othersNames} carried so much pressure today, and I'm glad I could be a safe space for them. Moments like that mean way more to me than winning a challenge."`
            ] : [
                `"Comforting ${othersNames} while they were spiraling wasn't just the nice thing to do—it's how you lock in unbreakable loyalty in this house."`,
                `"People remember who was there for them when they broke down. Sitting with ${othersNames} today just earned me an ally who will never write my name down."`
            ]));
        }
    },
    {
        type: "positive",
        tags: ["teamwork", "cooperation", "alliance"],
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[3] > -0.4) return null;
            return dr(speaking, pickRandom([
                `Working with ${othersNames} is fine for the numbers right now, even if I hate having to compromise. At the end of the day, this is a solo game.`,
                `I'll nod along and play nice with ${othersNames} for now, because solo players get picked off early—not because I love sharing control.`
            ]));
        }
    },
    {
        type: "positive",
        run: ({ speaking, other, othersNames }) => {
            if (other.stats.physical < 8 && other.stats.stamina < 8) return null;
            return dr(speaking, pickRandom([
                `With ${othersNames}'s stamina, keeping them in my corner is like... an insurance policy! Better to have a beast protecting you than gunning for you.`,
                `${othersNames} is built to win challenges. Putting in a good relationship with them now could save my life when the veto or HoH is on the line.`
            ]));
        }
    },
    {
        type: "positive",
        tags: ["strategic", "alliance"],
        run: ({ speaking, other, othersNames }) => {
            if (speaking.stats.mental < 8 || other.stats.mental < 8) return null;
            return dr(speaking, pickRandom([
                `Talking strategy with ${othersNames} is refreshing... finally someone in this house who actually thinks three moves ahead like I do.`,
                `Between my read on the house and ${othersNames}'s brain for the game, nobody is going to outmaneuver us as long as we stay on the same page.`
            ]));
        }
    },
    {
        type: "positive",
        run: ({ speaking, othersNames }) => {
            if (speaking.stats.luck < 8 || speaking.stats.mental > 4) return null;
            return dr(speaking, pickRandom([
                `Honestly, I don't have some master spreadsheet with ${othersNames}—I'm just vibing, trusting my gut, and somehow everything keeps falling into place.`,
                `People think I'm playing 4D chess with ${othersNames}, when really I'm just winging it and catching lucky breaks.`
            ]));
        }
    },
    {
        type: "positive",
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[5] > -0.4 || speaking.traits[7] > -0.4) return null;
            return dr(speaking, pickRandom([
                `I don't need to be the loudest person in the room. Quietly building a solid bond with ${othersNames} while everyone else chases clout is exactly where I want to be.`,
                `Today with ${othersNames} wasn't flashy, just steady trust-building. Slow and quiet wins this game.`
            ]));
        }
    },
    {
        type: "positive",
        run: ({ gameState, speaking, other, othersNames }) => {
            const myFeelings = speaking.relationshipWith(gameState, other);
            const theirFeelings = other.relationshipWith(gameState, speaking);
            if (myFeelings < 50 || theirFeelings > 10) return null;
            return dr(speaking, pickRandom([
                `I really feel like ${othersNames} has my back after today... I just hope they're as loyal to me as I am to them.`,
                `I'm putting a lot of trust in ${othersNames} right now. In a house like this, that's terrifying—but you have to bet on somebody.`
            ]));
        }
    },
    {
        type: "negative",
        weight: 3,
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[4] > -0.3 || speaking.traits[7] < 0.4 || speaking.stats.temper > 4) return null;
            return dr(speaking, pickRandom([
                `I am literally shaking right now—${othersNames} just crossed a line you do NOT uncross! If they want fireworks, they picked the exact right person.`,
                `${othersNames} really thought they could disrespect me like that and walk away unscathed? Watch what happens next. Gloves are off!`
            ]));
        }
    },
    {
        type: "negative",
        weight: 2,
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[4] < 0.4 || speaking.stats.temper < 8) return null;
            return dr(speaking, pickRandom([
                `${othersNames} tried everything to bait me into a blowup today, and I refused to give them the satisfaction. Losing your cool only paints a target on your back.`,
                `Let ${othersNames} make a scene. While they're busy emotional spiraling, I'm staying calm and counting votes.`
            ]));
        }
    },
    {
        type: "negative",
        weight: 2,
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[2] > -0.4 || speaking.stats.mental < 7) return null;
            return dr(speaking, pickRandom([
                `To ${othersNames}'s face, I'm totally fine. In reality? I just moved them to the very top of my hit list.`,
                `${othersNames} thinks they rattled me, which is great—it means they won't see me coming when I take my shot.`
            ]));
        }
    },
    {
        type: "negative",
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[5] < 0.5) return null;
            return dr(speaking, pickRandom([
                `The sheer audacity of ${othersNames} coming at ME like that? Clearly they forgot who carries this house. Embarrassing for them, honestly.`,
                `${othersNames} is threatened by me, plain and simple. When you're at the top, people always try to tear you down.`]));
        }
    },
    {
        type: "negative",
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[0] < 0.4 || speaking.traits[7] > -0.3) return null;
            return dr(speaking, pickRandom([
                `I hate confrontation, so having things go south with ${othersNames} honestly just makes my stomach hurt. I don't come here to fight with people.`,
                `Today with ${othersNames} drained all my energy. I'd rather talk things out like adults than live with this heavy tension.`]));
        }
    },
    {
        type: "negative",
        tags: ["kitchen", "bathroom", "hygiene", "cleaning"],
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[3] > -0.2) return null;
            return dr(speaking, pickRandom([
                `I am not ${othersNames}'s maid. If you can't even clean up after yourself, you've got no respect from me here.`,
                `Living with ${othersNames} is testing my sanity. Common courtesy should NOT be this hard.`]));
        }
    },
    {
        type: "negative",
        tags: ["clash"],
        run: ({ speaking, othersNames }) => {
            if (speaking.stats.physical < 8) return null;
            return dr(speaking, pickRandom([
                `${othersNames} wants to puff their chest out at me? Let's see how tough they talk at the next physical comp.`,
                `I don't back down from anyone—especially not ${othersNames}. If we end up head-to-head for power, it's game over for them.`
            ]));
        }
    },
    {
        type: "negative",
        run: ({ speaking, other, othersNames }) => {
            if (speaking.traits[1] < 0.5 || other.traits[1] > -0.2) return null;
            return dr(speaking, pickRandom([
                `Loyalty means everything to me, and watching ${othersNames} snake around like that makes my blood boil. I have zero tolerance for fake people.`,
                `Once ${othersNames} shows me they can't be trusted, that door slams shut permanently.`
            ]));
        }
    },
    {
        type: "default",
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[6] > -0.3 || speaking.stats.mental < 7) return null;
            return dr(speaking, pickRandom([
                `My conversation with ${othersNames} today was polite on the surface, but I'm reading between every single line. They're hiding something.`,
                `${othersNames} is playing things way too close to the vest. Hard to read means hard to trust.`
            ]));
        }
    },
    {
        type: "negative",
        tags: ["sabotage", "shade"],
        weight: 4, // High weight so it overrides generic "clash" lines when tagged
        run: ({ speaking, othersNames }) => {
            // Even funnier if speaker is Calm (+d4) or Low Authenticity (-d2) since they smiled through it!
            const isFakeSmile = speaking.traits[4] >= 0.2 || speaking.traits[2] <= -0.2;
            return dr(speaking, pickRandom(isFakeSmile ? [
                `"Oh, ha ha, SO funny ${othersNames}. Keep laughing—I smiled for the room, but I just etched your name in permanent ink on my target list."`,
                `"${othersNames} really thought disguising an insult as a joke made it slick. I played along in front of everyone, which means they have no idea how badly they just screwed their own game."`
            ] : [
                `"I had to bite my tongue so hard not to snap at ${othersNames} in front of everybody. Embarrassing me in front of the whole villa is a line you don't cross."`,
                `"Everyone laughed it off, but ${othersNames} meant every word of that 'joke.' Note taken—let's see who's laughing on eviction night."`
            ]));
        }
    },
    {
        type: "default",
        run: ({ speaking, othersNames }) => {
            if (speaking.stats.charisma < 8 || speaking.traits[0] < 0.3) return null;
            return dr(speaking, pickRandom([
                `Even a casual chat with ${othersNames} is an investment. You never know when a five-minute check-in becomes the reason someone spares you on the block.`,
                `Keeping things light and easy with ${othersNames} is my bread and butter. Social capital wins seasons.`
            ]));
        }
    },
    {
        type: "default",
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[7] > -0.3 || speaking.stats.charisma > 4) return null;
            return dr(speaking, pickRandom([
                `Small talk with ${othersNames} always feels a little stiff for me. I'm way better at observing from the sidelines than forcing conversations.`,
                `I chatted with ${othersNames} for a bit today—nothing groundbreaking, just trying to look social so nobody calls me a hermit.`
            ]));
        }
    },
    {
        weight: 2,
        run: ({ speaking, othersNames }) => {
            if (!speaking.nominee.isNominated) return null;
            return dr(speaking, pickRandom([
                `When you're sitting on the block, every single conversation with ${othersNames} feels like life or death. I have to make every word count.`,
                `Being nominated changes how you look at everybody—especially ${othersNames}. Are they helping save me, or just counting my days?`
            ]));
        }
    },
    {
        run: ({ speaking, othersNames }) => {
            if (!speaking.hoh.isHoH) return null;
            return dr(speaking, pickRandom([
                `Being HoH turns you into everyone's best friend overnight, and watching how ${othersNames} acts around my power tells me everything I need to know.`,
                `With the HoH key around my neck, every interaction with ${othersNames} is data for my next move.`
            ]));
        }
    },
    {
        phases: ["preVetoCeremony"],
        weight: 3,
        run: ({ speaking, other, othersNames }) => {
            if (!other.pov.hasVeto) return null;
            return dr(speaking, pickRandom([
                `${othersNames} has the Power of Veto right now, which means they hold all the leverage heading into the ceremony. I need to tread very carefully.`,
                `Before ${othersNames} makes their Veto decision, I want to make sure my name isn't anywhere near their replacement radar.`
            ]));
        }
    },
    {
        phases: ["preVetoCeremony"],
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[6] > -0.3) return null;
            return dr(speaking, pickRandom([
                `With the Veto ceremony coming up, I'm watching ${othersNames} like a hawk. This is the exact window when blindside plans get hatched.`,
                `Nobody tells the truth right before a Veto ceremony—least of all ${othersNames}.`
            ]));
        }
    },
    {
        phases: ["preEviction"],
        weight: 2,
        run: ({ speaking, othersNames }) => {
            if (speaking.traits[7] < 0.4 && speaking.traits[4] > -0.4) return null;
            return dr(speaking, pickRandom([
                `Tonight's eviction is going to blow the roof off this house, and I can't wait to see the look on ${othersNames}'s face when the votes are read!`,
                `Eviction night always brings out the chaos, and honestly, ${othersNames} has no idea what's about to hit them.`
            ]));
        }
    },
    {
        run: ({ gameState, speaking, other, othersNames }) => {
            if ((gameState.episode ?? gameState.week ?? 1) < 8 || speaking.stats.mental < 7) return null;
            const threat = calculateThreatScore(gameState, other, speaking);
            if (threat < 25) return null;
            return dr(speaking, pickRandom([
                `This late in the season, letting a threat like ${othersNames} slide through another round is basically handing them the grand prize.`,
                `We're in the endgame now. Every conversation with ${othersNames} comes down to one question: can I beat them in front of a jury?`
            ]));
        }
    },
    {
        type: "neutral",
        run: ({ speaking, gameState, splitIndex }) => {
            const activeHgs = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(c => !c.isHidden && c.id !== speaking.id);
            const closestAlly = activeHgs.sort((a, b) => speaking.relationshipWith(gameState, b) - speaking.relationshipWith(gameState, a))[0];
            if (!closestAlly || speaking.relationshipWith(gameState, closestAlly) < 60) return null;

            const allyName = closestAlly.preferredName(gameState);
            return dr(speaking, pickRandom([
                `${allyName} is my ride or die in this house, but let's be crystal clear—if we're sitting in those final two chairs, I'm not handing them the win out of friendship. Love you, but not THAT much.`,
                `Me and ${allyName}? We're giving main character energy together. But honey, this story only has room for one winner and I didn't come here to be the sidekick.`,
                `${allyName} gets it—we're playing WITH each other, not FOR each other. Trust is cute, but at the end of the day, we both came here to secure the bag.`
            ]));
        }
    },
    {
        type: "neutral",
        run: ({ speaking, gameState, splitIndex }) => {
            const activeHgs = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(c => !c.isHidden && c.id !== speaking.id);
            const biggestThreat = activeHgs.sort((a, b) => calculateThreatScore(gameState, b) - calculateThreatScore(gameState, a))[0];
            if (!biggestThreat || calculateThreatScore(gameState, biggestThreat) < 40) return null;

            const threatName = biggestThreat.preferredName(gameState);
            return dr(speaking, pickRandom([
                `${threatName} is out here acting like they already won this thing. Winning challenges, playing politics, being all charming—it's honestly impressive and completely annoying. Time to humble them.`,
                `Everyone's too chicken to come for ${threatName} because they're scared of making waves. Well guess what? I didn't come here to make friends with the competition—someone needs to take the shot.`,
                `${threatName} really said "I'm the main character" and forgot this is an ensemble cast. Baby, your reign of terror is about to have a very dramatic season finale.`
            ]));
        }
    },
    {
        type: "neutral",
        run: ({ speaking }) => {
            if (!speaking.hoh.isHoH) return null;
            return dr(speaking, pickRandom([
                `Being Head of Household is like being the popular kid at lunch—everyone suddenly wants to be your bestie. Too bad for them, I see right through the fake smiles and desperate pitches.`,
                `This crown comes with a target, but it also comes with POWER, and I look good in both. Time to make some nominations that'll have people shook.`,
                `Everyone and their mother is trying to influence my nominations. Cute effort, but I didn't win this power to do YOUR bidding—I'm playing MY game, not yours.`
            ]));
        }
    },
    {
        type: "neutral",
        run: ({ speaking, gameState, splitIndex }) => {
            const activeHgs = nonEvictedHouseguestsSplit(splitIndex, gameState).filter(c => !c.isHidden);
            const worstHoH = activeHgs
                .filter(hg => hg.hoh.isHoH && hg.id !== speaking.id)
                .sort((a, b) => speaking.relationshipWith(gameState, a) - speaking.relationshipWith(gameState, b))[0];

            if (!worstHoH || speaking.relationshipWith(gameState, worstHoH) > -30) return null;

            const hohName = worstHoH.preferredName(gameState);
            return dr(speaking, pickRandom([
                `${hohName} is really out here thinking this little crown makes them untouchable. Baby, power is temporary but karma is FOREVER. Your time is coming.`,
                `I cannot STAND ${hohName} right now. Acting all high and mighty because they won one little challenge. Sir/ma'am, this is a marathon, not a sprint.`,
                `${hohName}'s ego is writing checks their game can't cash. But that's fine—I love watching people get humbled by their own overconfidence. The fall is gonna be SPECTACULAR.`
            ]));
        }
    },
    {
        type: "neutral",
        run: ({ speaking, gameState }) => {
            if (gameState.week > 3) return null;
            return dr(speaking, pickRandom([
                `"It's early days but I'm already seeing people's true colors emerge. The social butterflies, the strategic minds, the wildcards - everyone's starting to settle into their roles."`,
                `"The honeymoon phase is officially over. People are forming alliances, making enemies, and showing what they're really made of. I'm taking mental notes on everything."`,
                `"Listen, I didn't come here to make summer camp friendships. While everyone else is getting comfortable, I'm studying the game and positioning myself strategically."`
            ]));
        },
    },
    {
        type: "neutral",
        run: ({ speaking, gameState }) => {
            if (gameState.nonEvictedHouseguests.size > Math.round(gameState.houseguests.length * 0.3)) return null;
            applyEventPopularity(speaking, 4);
            return dr(speaking, pickRandom([
                `"We're in the endgame now and I can practically taste victory. This is where smart players separate themselves from the lucky ones who just survived this long."`,
                `"The house is getting smaller and the pressure is mounting. People who coasted all season are suddenly scrambling to make moves - interesting timing."`,
                `"This is where legends are made. I didn't fight this hard and play this smart just to stumble at the finish line. Time to lock in and finish strong."`
            ]));
        },
    },
    {
        type: "neutral",
        run: ({ speaking }) => {
            if (!speaking.nominee.isNominated) return null;
            applyEventPopularity(speaking, 4);
            return dr(speaking, pickRandom([
                `"Being on the block? Honestly, rude. But you know what? I'm about to campaign so hard that people forget why they wanted me gone in the first place. Watch me work."`,
                `"This nomination just woke up a sleeping giant. I was playing nice-nice but now it's game ON. Time to remind everyone why keeping me is their best move."`,
                `"Getting nominated really shows you who your friends are versus who's been plotting your downfall in group chats. The betrayal is noted and will be remembered."`
            ]));
        },
    },
    {
        type: "neutral",
        run: ({ speaking }) => {
            if (speaking.archetype !== "Crybaby") return null;
            applyEventPopularity(speaking, 4);
            return dr(speaking, pickRandom([
                `"I know I cry a lot but this game is just SO overwhelming! The pressure, the paranoia, the constant stress - it's all too much sometimes."`,
                `"Everyone probably thinks I'm weak because I get emotional, but these tears are REAL. I can't help that I feel everything so deeply."`,
                `"I've cried like three times today already and it's not even the elimination yet. I'm just so scared and stressed and I miss home."`
            ]));
        },
    },
    {
        type: "neutral",
        run: ({ speaking }) => {
            if (speaking.archetype !== "Delusional") return null;
            applyEventPopularity(speaking, 4);
            return dr(speaking, pickRandom([
                `"I'm basically running this entire house right now. Every vote, every alliance, every decision - they all go through me. I'm the puppet master and they don't even know it."`,
                `"People might not see it yet, but I'm playing the most dominant game in this show's history. The jury is going to HAVE to respect my gameplay."`,
                `"I've orchestrated every major move this season. Sure, other people think THEY made those decisions, but really? It was all me pulling the strings."`
            ]));
        },
    },
    {
        type: "neutral",
        weight: 2,
        run: ({ speaking }) => {
            if (!["Mastermind", "Strategist"].includes(speaking.archetype)) return null;
            applyEventPopularity(speaking, 2);
            return dr(speaking, pickRandom([
                `"I've been watching everyone's interactions today, and I can see alliances forming. People think they're being subtle, but I notice everything. I need to position myself strategically - not too threatening, but not on the bottom either."`,
                `"The dynamics in this house are constantly shifting. Every conversation, every partnership - it all matters. I'm staying observant and making sure I'm building the right relationships for the long game."`,
                `"Everyone's playing their own game, but I'm trying to see the bigger picture. Who's really working together? Who's just pretending? Those are the questions that will determine who makes it to the end."`,
                `"While everyone's caught up in today's petty drama, I'm already planning next week's power moves. They're playing checkers, I'm playing 4D chess, and they don't even know the game started."`,
                `"I've got a mental spreadsheet of everyone's alliances, betrayals, and dirty secrets. Information is the ultimate currency, and baby, I'm RICH."`,
                `"Some people follow their hearts, others flex their muscles. Me? I use my brain, and let me tell you - intelligence never goes out of style."`,
                `"Every move in this house is calculated. What looks like drama to you is data to me. I'm building a masterclass in strategic gameplay."`,
                `"Trust? That's earned through actions, not pretty words. I'm watching everyone's moves like it's a documentary I'll have to write a thesis on later."`,
                `"This house is my chessboard and these people are my pieces. Don't worry though - the best strategists make everyone feel like they're winning."`
            ]));
        },
    },

]