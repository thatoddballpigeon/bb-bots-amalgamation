import { EvictionInformation } from "../../components/episode/scenes/evictionScene";
import { NominationInformation } from "../../components/episode/scenes/nominationCeremonyScene";
import { VetoCeremonyInformation } from "../../components/episode/scenes/vetoCeremonyScene";
import { TVRatings } from "../../components/episode/utilities/tvRatings";
import { VoteType } from "./voteType";

export class EpisodeLog {
    public nominationsPreVeto: number[] = [];
    public vetoWinner: string[] = [];
    public winner?: number;
    public runnerUp?: number;
    public evicted: number[] = [];
    public customEvicted: number[] = [];
    public customEvictedText: string = "";
    public votes: { [id: string]: VoteType } = {};
    public votesInMajority: number = -1;
    public outOf: number = -1;
    public soleVoter?: string;
    public votingTo?: string;
    public pseudo?: boolean = false;
    public vetoEmoji?: string;
    public weekEmoji?: string;
    public strikethroughNominees: string[] = [];
    
    public clone(): EpisodeLog {
        const copy = new EpisodeLog();
        Object.assign(copy, this);
        copy.nominationsPreVeto = [...this.nominationsPreVeto];
        copy.vetoWinner = [...this.vetoWinner];
        copy.evicted = [...this.evicted];
        copy.customEvicted = [...this.customEvicted];
        copy.votes = { ...this.votes };
        copy.strikethroughNominees = [...this.strikethroughNominees];
        return copy;
    }
}

export function hasLogBeenModified(log: EpisodeLog): boolean {
    return (
        log.nominationsPreVeto.length > 0 ||
        log.evicted.length > 0 ||
        log.customEvicted.length > 0 ||
        log.customEvictedText.length > 0 ||
        Object.keys(log.votes).length > 0 ||
        log.votesInMajority !== -1 ||
        log.outOf !== -1 ||
        log.soleVoter !== undefined ||
        log.votingTo !== undefined ||
        !!log.pseudo
    );
}
