import { Houseguest } from "../houseguest";

interface Lobby {
    target?: Houseguest;
    direction: string;
    persuaded: boolean;
}
interface LobbyMap {
    [id: number]: Lobby;
}

interface Whisper {
    recipient: number;
    about: number;
    valence: number;
}

interface AlignmentCheck {
    aId: number;
    bId: number;
    targetId: number;
}

interface RelDeltaMap {
    [id: number]: number;
}

export interface AllianceTarget {
    allianceId: string;
    targetId: number;
    strength: number | undefined;
}

export class HouseguestMemory {
    public allianceTargets: AllianceTarget[] = [];
    public lobbyingLog: { [id: number]: LobbyMap } = {};
    public whispers: { [id: number]: Whisper[] } = {};
    public alignmentChecks: AlignmentCheck[] = [];
    public episodeRelDelta: { [id: number]: RelDeltaMap } = {};

    public clone(): HouseguestMemory {
        const copy = new HouseguestMemory();

        // 1. Flat arrays (shallow-copy array; entries are append-only)
        copy.allianceTargets = [...this.allianceTargets];
        copy.alignmentChecks = [...this.alignmentChecks];

        // 2. Map of arrays: { [id: number]: Whisper[] }
        for (const id in this.whispers) {
            copy.whispers[id] = [...this.whispers[id]];
        }

        // 3. Nested maps: { [id: number]: { [targetId: number]: number } }
        for (const id in this.lobbyingLog) {
            copy.lobbyingLog[id] = { ...this.lobbyingLog[id] };
        }
        for (const id in this.episodeRelDelta) {
            copy.episodeRelDelta[id] = { ...this.episodeRelDelta[id] };
        }

        return copy;
    }
}