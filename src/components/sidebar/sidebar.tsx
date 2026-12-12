import React from "react";
import { SidebarController } from "./sidebarController";
import { PregameEpisode } from "../episode/pregameEpisode";
import { defaultJurySize, Episode, EpisodeType, GameState, PlayerProfile } from "../../model";
import { Scene } from "../episode/scenes/scene";
import { newEpisode, overwriteCast, pushToMainContentStream } from "../../subjects/subjects";
import { BodyAreaBox } from "../layout/box";
import { HasText } from "../layout/text";
import { shuffle } from "lodash";
import { activeScreen$, Screens } from "../topbar/topBar";
import { baseUrl } from "../deckScreen/deckScreen";
import { newStatsMap, randomInt } from "../../utils";
import { PERSONALITIES } from "../playerPortrait/personalities";
import { ARCHETYPES } from "../playerPortrait/archetypes";
import { defaultGenderAttraction } from "../../utils/alliances";
import { BigBrotherPremiere } from "../episode/bigBrotherPremiere";
import { BigBrotherVanilla } from "../episode/bigBrotherEpisode";
import { BigBrotherFinale } from "../episode/bigBrotherFinale";
import { GameOver } from "../episode/gameOver";

interface SidebarState {
    episodes: Episode[];
    selectedScene: number;
    selectionsActive: boolean;
    expandedTwists: Record<number, boolean>;
}

let firstLoad = true;
const CORE_EPISODE_TYPES = new Set<EpisodeType>([
    BigBrotherPremiere,
    BigBrotherVanilla,
    BigBrotherFinale,
    GameOver,
    // Add Pregame's EpisodeType here if it has one
]);

export class Sidebar extends React.Component<{}, SidebarState> {
    private controller: SidebarController;
    public constructor(props: {}) {
        super(props);
        this.controller = new SidebarController(this);
        this.state = { episodes: [], selectedScene: 0, selectionsActive: true, expandedTwists: {} };
    }
    public async componentDidMount() {
        document.addEventListener("keydown", this.controller.handleKeyDown);
        if (!firstLoad) {
            firstLoad = false;
            return;
        }
        let data = await (await fetch(`${baseUrl}/bb.json`)).json();
        const cast: PlayerProfile[] = [];
        data = shuffle(data).slice(0, 16);
        for (const player of data) {
            let name = player.substr(0, player.lastIndexOf(".")) || player;
            name = name.substr(name.indexOf("/") + 1) || name;
            cast.push({
                name: [name, "", ""],
                alias: "",
                imageURL: `${baseUrl}Big Brother ${player}.png`,
                gender: "Female",
                age: randomInt(18, 80),
                hometown: "",
                occupation: "",
                quote: "",
                personality: PERSONALITIES[0].name,
                archetype: ARCHETYPES[0].name,
                stats: newStatsMap(),
                traits: [0, 0, 0, 0, 0, 0, 0, 0],
                disableShowmances: false,
                attractedTo: defaultGenderAttraction("Female"),
                intruder: { isIntruder: false, introWeek: 0 },
                secretTwin: { isTwin: false, isPrimaryTwin: false, twinPartner: null, twinEntryEpisode: null, twinEntryCancelled: false },
                popularity: { fame: null, popularity: 50, startPopularity: undefined, _popTouched: false },
            });
        }

        const episode: Episode = new PregameEpisode(
            new GameState({ players: cast, jury: defaultJurySize(cast.length), finalists: 3 })
        );
        newEpisode(episode);
        overwriteCast(cast);
        if (activeScreen$.value === Screens.Ingame) {
            pushToMainContentStream(episode.render, Screens.Ingame);
        }
    }

    public componentWillUnmount() {
        this.controller.destroy();
    }

    public render() {
        return (
            <BodyAreaBox style={{ minWidth: 180, maxWidth: 250 }}>
                <HasText>{this.getEpisodes()}</HasText>
            </BodyAreaBox>
        );
    }

    private getHighlight(title: string, key: number) {
        if (key === this.state.selectedScene && this.state.selectionsActive) {
            return <mark>{title}</mark>;
        }
        return title;
    }

    private getEpisodes() {
        const result: JSX.Element[] = [];
        let episodeKey = -1;
        let breakKey = 0;

        const selectedEpisodeIndex = this.controller.getSelectedEpisode();

        this.state.episodes.forEach((episode: Episode, episodeIndex: number) => {
            const episodeId = ++episodeKey;
            const isSelected = selectedEpisodeIndex === episodeIndex;

            result.push(
                <b
                    key={episodeId}
                    style={{ cursor: "pointer" }}
                    onClick={() => this.controller.switchToScene(episodeId)}
                >
                    {this.getHighlight(episode.title, episodeId)}
                </b>
            );
            result.push(<br key={--breakKey} />);

            // Pre-assign sceneIds unconditionally so SidebarController navigation never shifts
            const indexedScenes = episode.scenes.map((scene) => ({
                scene,
                sceneId: ++episodeKey,
                isTwist: Boolean(scene.isTwist),
                twistGroupId: scene.twistGroupId,
                twistName: scene.twistName || "Twist",
            }));

            if (!isSelected) return;

            let i = 0;
            while (i < indexedScenes.length) {
                const current = indexedScenes[i];

                if (!current.isTwist) {
                    result.push(
                        <a
                            key={current.sceneId}
                            style={{ cursor: "pointer" }}
                            onClick={() => this.controller.switchToScene(current.sceneId)}
                        >
                            {this.getHighlight(current.scene.title, current.sceneId)}
                        </a>
                    );
                    result.push(<br key={--breakKey} />);
                    i++;
                } else {
                    // Group only scenes belonging to this exact twist instance
                    const twistScenes: typeof indexedScenes = [];
                    const currentGroupId = current.twistGroupId;

                    while (
                        i < indexedScenes.length &&
                        indexedScenes[i].isTwist &&
                        indexedScenes[i].twistGroupId === currentGroupId
                    ) {
                        twistScenes.push(indexedScenes[i]);
                        i++;
                    }

                    const groupKey = twistScenes[0].sceneId;
                    const containsSelected = twistScenes.some(
                        (s) => s.sceneId === this.state.selectedScene
                    );
                    const isDropdownOpen = Boolean(
                        this.state.expandedTwists[groupKey] ?? containsSelected
                    );

                    result.push(
                        <div
                            key={`twist-group-${groupKey}`}
                            style={{ cursor: "pointer", userSelect: "none", fontWeight: "bold" }}
                            onClick={() =>
                                this.setState((prev) => ({
                                    expandedTwists: {
                                        ...prev.expandedTwists,
                                        [groupKey]: !isDropdownOpen,
                                    },
                                }))
                            }
                        >
                            {isDropdownOpen ? "▾ " : "▸ "}
                            {current.twistName}
                        </div>
                    );

                    if (isDropdownOpen) {
                        twistScenes.forEach(({ scene, sceneId }) => {
                            result.push(
                                <React.Fragment key={sceneId}>
                                    <a
                                        style={{ paddingLeft: 12, cursor: "pointer" }}
                                        onClick={() => this.controller.switchToScene(sceneId)}
                                    >
                                        {this.getHighlight(scene.title, sceneId)}
                                    </a>
                                    <br key={--breakKey} />
                                </React.Fragment>
                            );
                        });
                    }
                }

            }
        });

        return result;
    }
}
