import { GameState, getHouseguestById } from "../../../../../model";
import { listNames } from "../../../../../utils/listStrings";
import { CompetitionResult } from "../competitionEventFactory";

export {
    generateCompetitionOutcomes,
    applyCompetitorBuffs,
    formatResult,
} from "../competitionEventFactory";

export function getLuckCallout(
    results: CompetitionResult[],
    gameState: GameState,
    isWinner: boolean
): string {
    const lucky = results
        .filter(r => r.outcome.isLuckyBreak)
        .map(r => getHouseguestById(gameState, r.competitor.id).preferredName(gameState));
    const unlucky = results
        .filter(r => r.outcome.isUnluckyBreak)
        .map(r => getHouseguestById(gameState, r.competitor.id).preferredName(gameState));

    if (isWinner && lucky.length > 0) {
        return ` (${listNames(lucky)} got a lucky boost!)`;
    }
    if (!isWinner && unlucky.length > 0) {
        return ` (${listNames(unlucky)} suffered an unlucky mistake!)`;
    }
    if (!isWinner && lucky.length > 0) {
        return ` (${listNames(lucky)} got a lucky boost, but it wasn't enough.)`;
    }
    return "";
}
