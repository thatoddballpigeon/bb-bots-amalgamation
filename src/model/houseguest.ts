import { PlayerProfile } from "./playerProfile";
import { Tribe } from "./tribe";
import { listFullName } from "../utils/listStrings";
import { GameState, getHouseguestById } from "./gameState";

interface HouseguestInit extends PlayerProfile {
    id: number;
}

export interface HohOptions {
    isHoH: boolean;
    hohWins: number;
    nominated: Houseguest[];
}
export interface PovOptions {
    hasVeto: boolean;
    povWins: number;
    saved: Houseguest[];
    replacements: Houseguest[];
}
interface NomineeOptions {
    isNominated: boolean;
    nominations: number;
    nominatedBy: { nominatorId?: number, episodeIndex?: number }[];
}

interface PlayerBuffs {
    stats: StatBuff[];
}
interface StatBuff { stat?: string, amount?: number, week?: number }

export class Houseguest extends PlayerProfile {
    public hoh: HohOptions = { isHoH: false, hohWins: 0, nominated: [] };
    public pov: PovOptions = { hasVeto: false, povWins: 0, saved: [], replacements: [] };
    public nominee: NomineeOptions = { isNominated: false, nominations: 0, nominatedBy: [] };
    public buffs: PlayerBuffs = { stats: [] };

    public isEvicted: boolean = false;
    public isJury: boolean = false;
    public isHaveNot: boolean = false;
    public isHidden: boolean = this.intruder.isIntruder || (this.secretTwin.isTwin && !this.secretTwin.isPrimaryTwin);

    public tribe?: Tribe;
    readonly id: number = 0;

    public nominations: number = 0;

    // Popularity ranges from -100 to 100
    public housePopularity: number = 0;
    public deltaPopularity: number = 0;
    public previousPopularity: number = 0;

    // Power rankings range from 0 to 1
    public powerRanking: number = 0;
    readonly superiors: { [id: number]: number } = {}; // { id : pHeroWins }

    public preferredName(gameState: GameState, fullName?: boolean): string {
        if (
            this.secretTwin.isTwin &&
            this.secretTwin.twinPartner !== null &&
            !this.secretTwin.twinEntryCancelled
        ) {
            const twin = getHouseguestById(gameState, this.secretTwin.twinPartner);
            if (twin) {
                const string = fullName ? listFullName(twin.name) : twin.alias || twin.name[0];
                return "\"" + string + "\"";
            }
        }

        return fullName ? listFullName(this.name) : this.alias || this.name[0];
    }
    public pronoun(type?: string): string {
        switch (this.gender) {
            case "Female":
                return type === "they" ? "she" : type === "their" || type === "them" ? "her" : type === "theirs" ? "hers" : type === "they're" ? "she's" : "herself";
            case "Male":
                return type === "they" ? "he" : type === "their" || type === "theirs" ? "his" : type === "them" ? "him" : type === "they're" ? "he's" : "himself";
            default:
                return type === "they" ? "they" : type === "their" ? "their" : type === "theirs" ? "theirs" : type === "them" ? "them" : type === "they're" ? "they're" : "themselves";
        }
    }

    public relationshipWith(gameState: GameState, villain: Houseguest): number { return gameState.relationships[this.id]?.[villain.id]?.strength ?? 0; }
    public romanceWith(gameState: GameState, villain: Houseguest): number { return gameState.relationships[this.id]?.[villain.id]?.romance ?? 0; }

    addBuff(buff: StatBuff) {
        if (!Array.isArray(this.buffs.stats)) {
            this.buffs = { stats: [] };
        }
        this.buffs.stats.push(buff);
    }

    public friends = 0;
    public enemies = 0;
    public targetingMe = 0;

    // FIXME: uhhh maybe add a day/night cycle while randomizing everyone's locations per... time of day. yea
    public location: string = "Living Room";

    constructor(init: HouseguestInit) {
        super(init);
        Object.assign(this, init);
    }
}
