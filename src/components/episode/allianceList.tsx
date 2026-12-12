import React from "react";
import "../../utils/allianceCard.scss";
import styled from "styled-components";
import { GameState, getHouseguestById } from "../../model";
import { ColorTheme } from "../../theme/theme";
import { Centered } from "../layout/centered";
import { HasText } from "../layout/text";
import { Portraits } from "../playerPortrait/portraits";
import { OverlayBox } from "../layout/box";

export const HelpLink = styled.a`
    color: ${({ theme }: { theme: ColorTheme }) => theme.link};
    cursor: pointer;
    font-weight: bold;
    margin-top: 10px;
    margin-bottom: 10px;
`;

interface AllianceListProps {
    gameState: GameState;
}

export function AllianceList(props: AllianceListProps) {
    const alliances = props.gameState.alliances;
    const elements: JSX.Element[] = [];

    if (alliances.length === 0) {
        elements.push(
            <HasText key="no-alliances">
                <Centered>No alliances as of now.</Centered>
            </HasText>
        );
    } else {
        elements.push(
            <div className="alliances-grid">
                {alliances.map((alliance, aIdx) => (
                    <OverlayBox
                        key={`alliance-card-${alliance.name}-${aIdx}`}
                        className="alliance-card"
                    >
                        <h3 className="alliance-title">{alliance.name}</h3>
                        <div className="alliance-members">
                            <Portraits
                                centered={true}
                                detailed={false}
                                showInfo={false}
                                key={`alliance-${aIdx}-${props.gameState.episode}`}
                                houseguests={alliance.members.map((id) =>
                                    getHouseguestById(props.gameState, id)
                                )}
                            />
                        </div>
                        <div className="alliance-stats">
                            <div className="alliance-stat-badge">
                                Loyalty: <span>{alliance.strength} / 10</span>
                            </div>
                            <div className="alliance-stat-badge">
                                Week Formed: <span>{alliance.weekFormed}</span>
                            </div>
                            {alliance.weekDissolved && (
                                <div className="alliance-stat-badge">
                                    Week Dissolved: <span>{alliance.weekDissolved}</span>
                                </div>
                            )}
                        </div>
                    </OverlayBox>
                ))}
            </div>
        );
    }

    return <>{elements}</>;
}
