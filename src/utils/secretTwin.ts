import { GameState, getHouseguestById, Houseguest, nonEvictedHouseguests, PlayerProfile } from "../model";
import { toggleIntruder } from "./intruder";

export interface SecretTwin {
    isTwin: boolean;
    isPrimaryTwin: boolean;
    twinPartner: number | null;
    twinEntryEpisode: number | null;
    twinEntryCancelled: boolean;
}

export function toggleSecretTwin(player: PlayerProfile, checked: boolean): PlayerProfile {
    const updatedTwin = {
        ...player.secretTwin,
        isTwin: checked,
        isPrimaryTwin: false
    };

    let updatedPlayer: PlayerProfile = {
        ...player,
        secretTwin: updatedTwin
    };

    if (!checked) {
        updatedTwin.twinPartner = null; updatedTwin.twinEntryEpisode = null;
    } else {
        if (player.intruder.isIntruder) {
            updatedPlayer = toggleIntruder(updatedPlayer, false);
        }
        if (!updatedTwin.twinEntryEpisode) updatedTwin.twinEntryEpisode = 5;
        if (updatedTwin.twinPartner === null) updatedTwin.twinPartner = -1;
    }
    return updatedPlayer;
}

export function swapSecretTwins(gameState: GameState): void {
    const activePlayers = nonEvictedHouseguests(gameState);

    for (const candidate of activePlayers) {
        if (!candidate.secretTwin.isTwin) continue;

        const twinHolder = getHouseguestById(gameState, candidate.id);
        const partnerId = twinHolder.secretTwin.twinPartner;
        if (partnerId == null) continue;

        const partner = getHouseguestById(gameState, partnerId);
        if (!partner || twinHolder.isEvicted || partner.isEvicted) continue;
        if (twinHolder.secretTwin.twinEntryCancelled) continue;

        const entryEpisode = twinHolder.secretTwin.twinEntryEpisode ?? Infinity;

        if (gameState.week > entryEpisode) continue;

        // Pre-reveal swap
        twinHolder.isHidden = !twinHolder.isHidden;
        partner.isHidden = !partner.isHidden;
    }
}