import { GameState, Houseguest } from "../../model";
import { Relationships } from "../../utils";
import {
    displayMode$,
    getSelectedCastPlayers,
    getSelectedPlayer,
    selectedCastPlayer$,
    selectedPlayer$,
} from "../../subjects/subjects";
import { powerMode } from "../../model/portraitDisplayMode";
import { PortraitProps } from "./houseguestPortrait";

export interface SelectedPlayerData {
    id: number;
    name: string[];
    housePopularity: number;
    isEvicted: boolean;
    superiors?: { [id: number]: number };
    relationships?: Record<number, Relationships>;
}

export function isSomeoneElseSelected(data: null | SelectedPlayerData, hero: PortraitProps): boolean {
    return !!(data && data.id !== hero.id);
}

export function selectPlayer(player: SelectedPlayerData | null) {
    const current = getSelectedPlayer();
    if (!player || current?.id === player.id) {
        selectedPlayer$.next(null);
        return;
    }
    if (
        displayMode$.value === powerMode &&
        (!player.superiors || Object.keys(player.superiors).length === 0)
    ) {
        selectedPlayer$.next(null);
        return;
    }
    selectedPlayer$.next(player);
}

export function selectCastPlayer(id: number | null): void {
    if (id === null) {
        selectedCastPlayer$.next(new Set<number>());
        return;
    }
    const nextSelected = new Set(getSelectedCastPlayers());
    if (!nextSelected.delete(id)) {
        nextSelected.add(id);
    }
    selectedCastPlayer$.next(nextSelected);
}
