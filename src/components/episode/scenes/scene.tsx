import React from "react";
import { GameState, MutableGameState } from "../../../model/gameState";
import { ViewsBar } from "../../viewsBar/viewBar";
import { CenteredBold } from "../../layout/centered";
import { pickRandom } from "../../../utils";
import { getEventBackgroundImage } from "../utilities/houseLocations";
import { HouseEventBox } from "../../layout/box";
import { BottomBar } from "../../bottomBar/bottomBar";
import { HouseEvent } from "../utilities/houseEvents";
import { Houseguest } from "../../../model";

interface InitScene {
    readonly title: string;
    readonly gameState: GameState | MutableGameState;
    readonly content: JSX.Element;
    readonly isTwist?: boolean;
    readonly twistGroupId?: number;
    readonly twistName?: string;
}

export const houseEventBox = (event: HouseEvent) => {
    if (!event) return null;
    const { locations, category, portraits: houseguests, text } = event;
    const location = locations ? pickRandom(locations) : "";
    return (
        <HouseEventBox
            imageURL={getEventBackgroundImage(location)}
            location={location}
            category={category}
            houseguests={houseguests}
            text={text}
        />
    );
}

export function compactPawnEvent({
    gameState,
    key,
    type,
    queen,
    pawns,
    text,
}: {
    gameState: GameState;
    key: string;
    type: "strategy" | "sabotage";
    queen: Houseguest;
    pawns: Houseguest[];
    text: string;
}): JSX.Element {
    const isSabotage = type === "sabotage";

    return (
        <div
            key={key}
            style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "6px 10px",
                borderRadius: "6px",
                backgroundColor: "rgba(255, 255, 255, 0.04)",
                fontSize: "0.85rem",
                lineHeight: 1.3,
                color: "white",
            }}
        >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                <img
                    src={queen.imageURL}
                    alt={queen.preferredName(gameState)}
                    title={`Queen: ${queen.preferredName(gameState)}`}
                    style={{
                        width: "30px",
                        height: "30px",
                        borderRadius: "50%",
                        objectFit: "cover",
                    }}
                />

                <span style={{ fontSize: "0.75rem", opacity: 0.7 }}>
                    {isSabotage ? "💔" : "➔"}
                </span>

                <div style={{ display: "flex", alignItems: "center" }}>
                    {pawns.map((pawn, idx) => (
                        <img
                            key={pawn.id}
                            src={pawn.imageURL}
                            alt={pawn.preferredName(gameState)}
                            title={`Pawn: ${pawn.preferredName(gameState)}`}
                            style={{
                                width: "24px",
                                height: "24px",
                                borderRadius: "50%",
                                objectFit: "cover",
                                border: "1.5px solid #222",
                                marginLeft: idx === 0 ? 0 : "-6px",
                            }}
                        />
                    ))}
                </div>
            </div>

            <span>{text}</span>
        </div>
    );
}

export class Scene {
    readonly title: string = "";
    readonly gameState: GameState = new GameState({ players: [], jury: -1, finalists: -1 });
    readonly content: JSX.Element = (<div>{`Error while rendering ${this.title}`}</div>);
    public isTwist: boolean = false;
    public twistGroupId?: number;
    public twistName?: string;

    public constructor(init: Partial<InitScene>) {
        Object.assign(this, init);
    }

    public get render(): JSX.Element {
        return (
            <div>
                <ViewsBar gameState={this.gameState} />
                <CenteredBold style={{ fontSize: "20px" }}>{this.title}</CenteredBold>
                {this.content}
                <BottomBar gameState={this.gameState} />
            </div>
        );
    }
}