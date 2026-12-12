import React from "react";
import { isSomeoneElseSelected, SelectedPlayerData, selectPlayer } from "./selectedPortrait";
import { Intruder, isNotWellDefined, isWellDefined, Relationships, SecretTwin } from "../../utils";
import { HouseguestPortraitController } from "./houseguestPortraitController";
import { PortraitDisplayMode, pregameMode } from "../../model/portraitDisplayMode";
import styled from "styled-components";
import { ColorTheme } from "../../theme/theme";
import { Tribe } from "../../model/tribe";
import { textColor } from "../../model/color";
import { displayMode$, getCast, getSelectedPlayer } from "../../subjects/subjects";
import { relationshipUpdate$ } from "../editRelationshipsScreen/editRelationshipScreen";
import { StatsMap } from "../../utils/statsMap";
import { Popularity } from "../../utils/popularity";
import { listFullName } from "../../utils/listStrings";
import { PlayerProfile } from "../../model";
import { activeScreen$, Screens } from "../topbar/topBar";
import { Subscription } from "rxjs";

const Subtitle = styled.small`
    font-weight: 100;
    font-size: small;
`;

const MemoryWallPortrait = styled.div`
    margin: 5px;
    border: 3px solid ${({ theme }: { theme: ColorTheme }) => theme.portraitBorder};
    color: white;
    border-radius: 5px;
    text-align: center;
    font-weight: 600;
    width: 7rem;
    word-wrap: break-word;
    -webkit-transition-property: none;
    -moz-transition-property: none;
    -o-transition-property: none;
    transition-property: none;
`;

const Evicted = styled(MemoryWallPortrait)`
    font-weight: 100;
    color: grey;
    background-color: #111111;
`;

const Jury = styled(MemoryWallPortrait)`
    font-weight: 100;
    color: #c3ae88;
    background-color: #5d5340;
    filter: brightness(0.6);
`;

const Normal = styled.img`
    min-width: 100px;
    width: 100%;
    width: -moz-available;
    width: -webkit-fill-available;
    width: stretch;
    -webkit-transition-property: none;
    -moz-transition-property: none;
    -o-transition-property: none;
    transition-property: none;
`;

const Grayscale = styled(Normal)`
    filter: grayscale(100%);
`;

const Sepia = styled(Normal)`
    filter: sepia(100%);
`;

// this is a css moment !important;
const Editable = styled(MemoryWallPortrait)`
    :hover {
        color: orange;
        background-color: #fff6e1 !important;
    }
`;

export interface PortraitProps {
    imageURL: string;
    name: string[];
    alias: string;
    gender: string;
    age: number;
    hometown: string;
    occupation: string;
    quote: string;
    personality: string;
    archetype: string;
    stats: StatsMap;
    traits: number[];
    popularity: Popularity;
    disableShowmances: boolean;
    attractedTo: string[];
    intruder: Intruder;
    secretTwin: SecretTwin;
    id?: number;
    relationships?: Record<number, Relationships>;
    isEvicted?: boolean;
    isJury?: boolean;
    housePopularity?: number;
    powerRanking?: number;
    deltaPopularity?: number;
    showInfo?: boolean;
    detailed?: boolean;
    superiors?: { [id: number]: number };
    friends?: number;
    enemies?: number;
    targetingMe?: number;
    targets?: number[];
    tribe?: Tribe;
    editable?: boolean;
    ignoreSelected?: boolean; // ie. is swap button active?
}

export interface PortraitState {
    isSelected: boolean;
    housePopularity?: number;
    powerRanking?: number;
    displayMode: PortraitDisplayMode;
    selectedRelationship?: Relationships; // Selected player's feelings toward THIS portrait
    mutualRelationship?: Relationships;
}

export class HouseguestPortrait extends React.Component<PortraitProps, PortraitState> {
    private controller: HouseguestPortraitController;

    public constructor(props: PortraitProps) {
        super(props);
        this.controller = new HouseguestPortraitController(this);
        this.state = {
            ...this.controller.defaultState,
            displayMode: displayMode$.value,
        };
    }

    public componentDidMount() {
        this.controller.subscribe();
    }

    public componentDidUpdate(prevProps: PortraitProps) {
        if (prevProps.id !== this.props.id) {
            this.controller.syncNow();
            return;
        }
    }
    public componentWillUnmount() {
        this.controller.unsubscribe();
    }

    private changeRelationship(data: SelectedPlayerData): void {
        const heroName = listFullName(data?.name);
        const villainName = listFullName(this.props.name);
        const strength = data.relationships?.[this.props.id!]?.strength ?? 0;
        const romance = data.relationships?.[this.props.id!]?.romance ?? 0;

        let friendship = parseFloat(
            window.prompt(
                `Enter friendship value. ${heroName}'s current opinion towards ${villainName}:`,
                `${strength}`
            ) || ""
        );
        if (isNaN(friendship)) return;

        let romantic = parseFloat(
            window.prompt(
                `Enter romance value. ${heroName}'s current romantic feelings towards ${villainName}:`,
                `${romance}`
            ) || ""
        );
        if (isNaN(romantic)) return;

        const shouldLock = window.prompt(`Should these values stay the same throughout the game? (Y/N)`);
        relationshipUpdate$.next({
            hero: data.id!,
            villain: this.props.id!,
            strength: friendship,
            romance: romantic,
            locked: shouldLock?.trim().toUpperCase() === "Y",
        });
    }

    private getDisplayProps(): PortraitProps {
        const props = this.props;
        const partnerIdx = props.secretTwin?.twinPartner;

        const twin =
            props.secretTwin?.isTwin &&
                partnerIdx != null &&
                partnerIdx >= 0 &&
                !props.secretTwin.twinEntryCancelled &&
                this.state.displayMode !== pregameMode &&
                activeScreen$.value !== Screens.EditRelationships
                ? getCast()[partnerIdx]
                : undefined;

        if (!twin) {
            return props;
        }

        return {
            ...props,
            name: twin.name,
            alias: twin.alias,
            imageURL: twin.imageURL,
            personality: twin.personality,
            archetype: twin.archetype,
        };
    }

    private onClick(): void {
        const displayProps = this.getDisplayProps();
        const {
            editable,
            targets,
            id,
            relationships,
            ignoreSelected,
            isEvicted,
            housePopularity,
            superiors,
            name,
        } = displayProps;

        const selectedPlayer = getSelectedPlayer() as SelectedPlayerData | null;
        if (selectedPlayer?.id === id) {
            selectPlayer(null);
            return;
        }

        const hasZeroTargets = !editable && targets?.[0] === 0 && targets?.[1] === 0;
        if (hasZeroTargets || isNotWellDefined(id) || !relationships) {
            selectPlayer(null);
            return;
        }

        if (editable && !ignoreSelected && selectedPlayer && isSomeoneElseSelected(selectedPlayer, displayProps)) {
            this.changeRelationship(selectedPlayer);
            return;
        }

        selectPlayer({
            id,
            superiors,
            relationships,
            name,
            isEvicted: Boolean(isEvicted),
            housePopularity: housePopularity ?? 0,
        });
    }

    public render() {
        const displayProps = this.getDisplayProps();
        const Img = getImageClass(displayProps);
        const selectedPlayer = getSelectedPlayer();
        const someoneElseSelected = isSomeoneElseSelected(selectedPlayer, displayProps);

        // 2. Read all visual attributes from `displayProfile`
        const subtitle: JSX.Element[] = this.state.displayMode.generateSubtitle(
            displayProps,
            this.state,
            !!displayProps.detailed
        );

        let tribeStyle: React.CSSProperties = displayProps.tribe
            ? { backgroundColor: displayProps.tribe.color, color: textColor(displayProps.tribe.color) }
            : {};

        let Portrait = MemoryWallPortrait;
        if (displayProps.isJury && displayProps.isEvicted) {
            Portrait = Jury;
            tribeStyle = {
                backgroundColor: "#5d5340",
                color: "#c3ae88",
                borderTop: "1px solid #5d5340",
                borderBottom: "1px solid #5d5340",
            };
        } else if (displayProps.isEvicted) {
            Portrait = Evicted;
            tribeStyle = { backgroundColor: "#111111", color: "grey" };
        } else if (displayProps.editable && someoneElseSelected) {
            Portrait = Editable;
        }

        const name = displayProps.alias || displayProps.name?.[0] || "";

        const archetype = (
            <Subtitle>
                {displayProps.personality} {displayProps.archetype}
            </Subtitle>
        );

        const tribe = displayProps.tribe ? (
            <TribeStyle style={tribeStyle}>
                <small>{displayProps.tribe.name}</small>
            </TribeStyle>
        ) : undefined;

        const portraitInfo = displayProps.showInfo ? (
            <>
                {tribe}
                {name}
                <br />
                {archetype}
                {(someoneElseSelected || !selectedPlayer) && (<Subtitle>{subtitle}</Subtitle>)}
            </>
        ) : undefined;

        const imageStyle: React.CSSProperties = {
            height: 100,
            width: "100%",
            objectFit: "cover",
            objectPosition: "top",
            display: (displayProps.tribe || !displayProps.showInfo) ? "block" : undefined,
        };

        return (
            <Portrait
                onClick={() => displayProps.showInfo && this.onClick()}
                style={{
                    backgroundColor: (displayProps.showInfo ? this.controller.backgroundColor(displayProps) : "#2333A9") ?? "",
                }}
            >
                <Img src={displayProps.imageURL} style={imageStyle} />
                {portraitInfo}
            </Portrait>
        );
    }
}

const TribeStyle = styled.div`
    overflow: hidden;
    white-space: nowrap;
    width: 100%;
    border-top: 1px solid black;
    border-bottom: 1px solid black;
    overflow: clip;
    display: block;
    min-height: 21px;
    font-weight: normal;
`;

function getImageClass(props: PortraitProps) {
    let imageClass = props.isEvicted ? Grayscale : Normal;
    imageClass = props.isJury && props.isEvicted ? Sepia : imageClass;
    return imageClass;
}
