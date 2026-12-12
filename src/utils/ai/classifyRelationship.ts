import { GameState, Houseguest } from "../../model";
import { Relationships } from "../relationshipMap";

export enum RelationshipType {
    Friend = "FRIEND",
    Queen = "QUEEN",
    Pawn = "PAWN",
    Enemy = "ENEMY",
}

export const RelationshipTypeToSymbol = { FRIEND: "♥", ENEMY: "💔", PAWN: "PAWN", QUEEN: "QUEEN" };

export function classifyRelationship(
    relationship: Relationships
): RelationshipType | null {
    if (relationship?.role === "pawn") {
        return RelationshipType.Queen;
    } else if (relationship?.role === "queen") {
        return RelationshipType.Pawn;
    }

    const strength = relationship?.strength ?? 0;
    if (strength >= 30) {
        return RelationshipType.Friend;
    } else if (strength <= -30) {
        return RelationshipType.Enemy;
    }

    return null;
}
