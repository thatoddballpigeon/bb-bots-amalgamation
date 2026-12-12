import { Houseguest } from "./houseguest";
import { PlayerProfile } from "./playerProfile";
import _ from "lodash";
import { firstImpressions, linear_transform, randomInt, Relationships } from "../utils";
import { EpisodeLog } from "./logging/episodeLog";
import { cloneEpisodeInformation, EpisodeInformation, newEvictionInfo, Split } from "../components/episode/episodes";
import { Alliances } from "../utils/alliances";
import { HouseguestMemory } from "./logging/episodeMemory";
import { Convictions } from "../utils/ai/convictions";

export function getHouseguestById(gameState: GameState, id: number): Houseguest {
    return gameState.houseguestCache[id];
}

export function excludeHouseguests(inclusions: Houseguest[], exclusions: Houseguest[]) {
    const excludedIds = exclusions.map((hg) => hg.id);
    return inclusions.filter((hg) => !excludedIds.includes(hg.id) && !hg.isEvicted);
}

export function randomPlayer(inclusions: Houseguest[], exclusions: Houseguest[] = []): Houseguest {
    if (inclusions.length === 0) {
        throw new Error("Tried to get a random player from a list of 0 players.");
    }
    const options = excludeHouseguests(inclusions, exclusions);
    const choice = Math.floor(Math.random() * options.length);

    return options[choice];
}

export function nonEvictedHouseguests(gameState: GameState): Houseguest[] {
    return [...gameState.nonEvictedHouseguests.entries()].map(([_, id]) => getHouseguestById(gameState, id));
}

export function getJurors(gameState: GameState): Houseguest[] {
    return gameState.houseguests.filter((hg) => hg.isJury);
}

export function inJury(gameState: GameState): boolean {
    return gameState.remainingPlayers - (gameState.finalFinalistsSize() - 1) <= gameState.finalJurySize();
}

export function calculatePopularity(gameState: GameState, hero: Houseguest, house: Houseguest[]) {
    let sum = 0;
    let count = 0;
    const targetId = hero.id;
    house.forEach((houseguest) => {
        if (houseguest.id !== targetId) {
            count++;
            sum += houseguest.relationshipWith(gameState, hero);
        }
    });
    return count === 0 ? 0 : sum / count;
}

export function calculateThreatScore(gameState: GameState, hero: Houseguest, perceptor?: Houseguest, baseThreat?: number) {
    const compWins = hero.hoh.hohWins + hero.pov.povWins;

    let threat = baseThreat ?? Math.min(60, compWins * 14);

    const showmance = gameState.alliances.find(s => s.isActive && s.isShowmance && s.members.includes(hero.id));
    if (showmance) {
        const episodesSinceFormation = Math.min(8, Math.max(1, gameState.week - (showmance.weekFormed || 1)));
        threat += episodesSinceFormation * 2.5;
    }
    if (perceptor) {
        const traits = perceptor.traits
        const personality = perceptor.personality;
        const relationship = perceptor.relationshipWith(gameState, hero);
        const clampedStrength = Math.max(-100, Math.min(100, relationship));

        const coldEye = Math.max(0, traits[5]) * 0.5 + Math.max(0, -traits[1]) * 0.5;
        const rawMultiplier = linear_transform(clampedStrength, -100, 100, 1.35, 0.65);
        const multiplier = rawMultiplier + (1 - rawMultiplier) * Math.min(1, coldEye);
        threat *= multiplier;

        if (personality === "Neurotic") {
            const seed = Math.abs(gameState.week * 31 + perceptor.id * 17 + hero.id * 13) % 5;
            threat *= 1 + seed * 0.06;
        } else if (personality === "Weak-willed") {
            threat *= 0.94;
        }

        const loyalty = traits[1];
        if ((loyalty > 0.2 || personality === "Loyal Ally") && relationship >= 60 && compWins > 0) {
            threat *= 0.6;
        }

        if (perceptor.archetype === "Paranoid" || -traits[6] > 0.4) {
            threat *= 1.25;
        }
    }

    return threat < 0 ? 0 : threat > 100 ? 100 : threat;
}

export function defaultJurySize(castSize: number): number {
    castSize = Math.round(castSize * 0.55);
    if (castSize % 2 === 0) {
        castSize--;
    }
    return castSize;
}

export function validateJurySize(j: number, castSize: number): boolean {
    return j >= 1 && j % 2 === 1 && castSize - 2 >= j;
}

class _GameState {
    private jurors: number = 0;
    private finalists: number = 0;
    readonly houseguests: Houseguest[] = [];
    public hohPlaysVeto: boolean = true;
    public haveNotsEnabled: boolean = false;
    public split: Split[] = [];

    public toSceneSnapshot(): GameState {
        const snap = new GameState(this as unknown as GameState);
        (snap as any).relationships = {};
        (snap as any).memory = {
            lobbyingLog: [],
            whispers: [],
            alignmentChecks: [],
            allianceTargets: [],
            episodeRelDelta: [],
        };
        return snap;
    }
    public finalJurySize() {
        return this.jurors;
    }
    public finalFinalistsSize() {
        return this.finalists;
    }

    set jurySize(j: number) {
        if (!validateJurySize(j, this.houseguests.length)) return;
        this.jurors = j;
    }
    set finalistSize(f: number) {
        if (f < 2 || f > 10) return;
        this.finalists = f;
    }
}

interface InitGameState {
    players: PlayerProfile[];
    jury: number;
    finalists: number;
    hohPlaysVeto?: boolean;
    haveNotsEnabled?: boolean;
    split?: Split[];
}

export class GameState extends _GameState {
    readonly houseguestCache: { [id: number]: Houseguest } = {};
    readonly nonEvictedHouseguests: Set<number> = new Set<number>();
    readonly remainingPlayers: number = 0;
    readonly episode: number = 0;
    readonly week: number = 1;
    readonly previousHOH: Houseguest[] = [];
    readonly log: EpisodeLog[][] = [];
    readonly information: EpisodeInformation[] = [];
    readonly alliances: Alliances[] = [];
    readonly relationships: Record<number, Record<number, Relationships>> = {};
    readonly convictions: Convictions[][] = [];
    readonly timeOfDay: string = "sunrise";
    readonly memory: HouseguestMemory = new HouseguestMemory();

    public episodeIndex: number = 0;

    get currentLog(): EpisodeLog {
        if (!this.log[this.episode]) this.log[this.episode] = [new EpisodeLog()];
        if (!this.log[this.episode][this.episodeIndex]) this.log[this.episode][this.episodeIndex] = new EpisodeLog();
        return this.log[this.episode][this.episodeIndex];
    }

    get currentInfo(): EpisodeInformation {
        if (!this.information[this.episode]) {
            this.information[this.episode] = {
                tvRatings: {},
                hohWinnerIds: [],
                episodeTypes: [],
                evictInfo: [newEvictionInfo()],
            };
        }
        return this.information[this.episode];
    }

    public incrementLogIndex() {
        this.episodeIndex++;
        this.log[this.episode].push(new EpisodeLog());
    }

    public resetLogIndex() {
        this.episodeIndex = 0;
    }

    public toSceneSnapshot(): GameState {
        const snap = new GameState(this);
        (snap as any).relationships = {};
        (snap as any).memory = {
            lobbyingLog: [],
            whispers: [],
            alignmentChecks: [],
            allianceTargets: [],
            episodeRelDelta: [],
        };
        return snap;
    }

    public constructor(init: InitGameState | GameState | MutableGameState) {
        super();
        if (init instanceof GameState || init instanceof MutableGameState) {
            Object.assign(this, init);
        } else {
            const _init = init as InitGameState;
            const profiles = _init.players;
            this.remainingPlayers = profiles.filter(p => !p.intruder.isIntruder).length;
            profiles.forEach((profile, i) => {
                const hg: Houseguest = new Houseguest({
                    ...profile,
                    id: i,
                });
                this.nonEvictedHouseguests.add(i);
                this.houseguestCache[i] = hg;
                this.houseguests.push(hg);
            });
            this.jurySize = _init.jury;
            this.finalistSize = _init.finalists;
            this.hohPlaysVeto = _init.hohPlaysVeto !== false;
            this.haveNotsEnabled = _init.haveNotsEnabled === true;

            firstImpressions(this);
        }
        if (!this.finalJurySize()) this.jurySize = defaultJurySize(this.houseguests.length);
        if (!this.finalFinalistsSize()) this.finalistSize = 3;
    }
}

// this right HERE was the biggest contribution to slowness. i got rid of lodash's slow clonedeep and decided to spread
// EVERYTHING like crazy. messy, and prolly couldve used like... Immer, so i heard? whatever, it gets the job done
export class MutableGameState extends _GameState {
    public houseguestCache: { [id: number]: Houseguest } = {};
    readonly nonEvictedHouseguests: Set<number> = new Set<number>();
    public timeOfDay: string = "sunrise";
    public remainingPlayers: number = 0;
    public episode: number = 0;
    public previousHOH: Houseguest[] = [];
    public alliances: Alliances[] = [];
    public relationships: Record<number, Record<number, Relationships>> = {};
    public convictions: Convictions[][] = [];
    public log: EpisodeLog[][] = [];
    public information: EpisodeInformation[] = [];
    public memory: HouseguestMemory = new HouseguestMemory();

    public episodeIndex: number = 0;
    public week: number = 1;

    get currentLog(): EpisodeLog {
        if (!this.log[this.episode]) this.log[this.episode] = [new EpisodeLog()];
        if (!this.log[this.episode][this.episodeIndex]) this.log[this.episode][this.episodeIndex] = new EpisodeLog();
        return this.log[this.episode][this.episodeIndex];
    }

    get currentInfo(): EpisodeInformation {
        if (!this.information[this.episode]) {
            this.information[this.episode] = {
                tvRatings: {},
                hohWinnerIds: [],
                episodeTypes: [],
                evictInfo: [newEvictionInfo()],
            };
        }
        return this.information[this.episode];
    }

    public incrementLogIndex() {
        this.episodeIndex++;
        this.log[this.episode].push(new EpisodeLog());
    }

    public resetLogIndex() {
        this.episodeIndex = 0;
        this.memory.allianceTargets = [];
        this.memory.lobbyingLog = {};
        this.memory.whispers = {};
        this.memory.alignmentChecks = [];
        this.memory.episodeRelDelta = {};
    }

    public constructor(init: GameState | MutableGameState) {
        super();
        this.hohPlaysVeto = init.hohPlaysVeto;
        this.haveNotsEnabled = init.haveNotsEnabled;
        this.split = init.split ? [...init.split] : [];

        this.timeOfDay = init.timeOfDay;
        this.remainingPlayers = init.remainingPlayers;
        this.episode = init.episode;
        this.episodeIndex = init.episodeIndex;
        this.week = init.week;

        this.houseguestCache = {};
        for (let i = 0; i < init.houseguests.length; i++) {
            const clonedHg = cloneHouseguest(init.houseguests[i]);
            this.houseguests.push(clonedHg);
            this.houseguestCache[clonedHg.id] = clonedHg;
        }
        this.nonEvictedHouseguests = new Set(init.nonEvictedHouseguests);

        this.previousHOH = init.previousHOH.map(h => this.houseguestCache[h.id] ?? h);
        this.alliances = init.alliances.map(al => ({ ...al, members: [...al.members] }));

        this.relationships = { ...init.relationships };

        this.convictions = (init.convictions ?? []).map(row =>
            row ? row.map(c => (c ? { ...c } : c)) : []
        );

        this.log = [...init.log];
        if (this.log[this.episode]) {
            this.log[this.episode] = [...this.log[this.episode]];
            const currentWeekLog = this.log[this.episode][this.episodeIndex];
            if (currentWeekLog) this.log[this.episode][this.episodeIndex] = currentWeekLog.clone();
        }

        this.information = [...init.information];
        if (this.information[this.episode]) {
            this.information[this.episode] = cloneEpisodeInformation(this.information[this.episode]);
        }

        this.memory = init.memory.clone();

        this.jurySize = init.finalJurySize();
        this.finalistSize = init.finalFinalistsSize();
    }
}

export function cloneHouseguest(src: Houseguest): Houseguest {
    const copy = Object.create(Object.getPrototypeOf(src)) as Houseguest;

    // PlayerProfile stuff
    copy.imageURL = src.imageURL;
    copy.name = [...src.name];
    copy.alias = src.alias;
    copy.gender = src.gender;
    copy.age = src.age;
    copy.hometown = src.hometown;
    copy.occupation = src.occupation;
    copy.personality = src.personality;
    copy.archetype = src.archetype;
    copy.quote = src.quote;
    copy.stats = { ...src.stats };
    copy.traits = [...src.traits];
    copy.disableShowmances = src.disableShowmances;
    copy.attractedTo = [...src.attractedTo];
    copy.intruder = { ...src.intruder };
    copy.secretTwin = { ...src.secretTwin };
    copy.popularity = { ...src.popularity };
    copy.castingScreenId = src.castingScreenId;

    // Houseguest stuff
    copy.hoh = { ...src.hoh, nominated: [...src.hoh.nominated] };
    copy.pov = { ...src.pov, saved: [...src.pov.saved], replacements: [...src.pov.replacements] };
    copy.nominee = { ...src.nominee, nominatedBy: [...src.nominee.nominatedBy] };
    copy.buffs = {
        stats: src.buffs.stats ? { ...src.buffs.stats } : src.buffs.stats,
    };
    (copy as { superiors: { [id: number]: number } }).superiors = { ...src.superiors };
    (copy as { id: number }).id = src.id;
    copy.tribe = src.tribe ? { ...src.tribe } : undefined;
    copy.isEvicted = src.isEvicted;
    copy.isJury = src.isJury;
    copy.isHaveNot = src.isHaveNot;
    copy.isHidden = src.isHidden;
    copy.nominations = src.nominations;
    copy.housePopularity = src.housePopularity;
    copy.deltaPopularity = src.deltaPopularity;
    copy.previousPopularity = src.previousPopularity;
    copy.powerRanking = src.powerRanking;
    copy.friends = src.friends;
    copy.enemies = src.enemies;
    copy.targetingMe = src.targetingMe;
    copy.location = src.location;

    return copy;
}

