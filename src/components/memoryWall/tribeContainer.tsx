import React from "react";
import { OverlayBox } from "../layout/box";
import { Centered } from "../layout/centered";
import { Portraits } from "../playerPortrait/portraits";
import { ProfileHouseguest } from "./memoryWall";
import { getContrastColor } from "../../model/color";

interface TribeContainerProps {
    hgs: ProfileHouseguest[];
    tribe: { name: string; color: string };
}

export class TribeContainer extends React.Component<TribeContainerProps, {}> {
    public constructor(props: TribeContainerProps) {
        super(props);
    }

    public render() {
        const { name: tribeName, color: tribeColor } = this.props.tribe;
        const hasValidName = Boolean(tribeName && tribeName !== "undefined");

        return (
            <OverlayBox
                className={`column ${this.props.hgs.length === 1 ? "is-narrow" : ""}`}
                key={tribeName}
                style={{
                    textAlign: "center",
                    padding: 0,
                    borderTop: tribeColor ? `4px solid ${tribeColor}` : undefined,
                }}
            >
                {hasValidName && (
                    <Centered>
                        <b
                            style={{
                                backgroundColor: tribeColor || "transparent",
                                color: tribeColor ? getContrastColor(tribeColor) : "inherit",
                                padding: "4px 12px",
                                marginBottom: "6px",
                            }}
                        >
                            {tribeName}
                        </b>
                    </Centered>
                )}
                <div
                    style={{
                        margin: "auto",
                        maxWidth: this.props.hgs.length > 7 ? 800 : -1,
                    }}
                >
                    <Portraits houseguests={this.props.hgs} centered={true} />
                </div>
            </OverlayBox>
        );
    }
}

