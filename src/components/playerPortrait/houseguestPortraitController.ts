import { PortraitProps, HouseguestPortrait, PortraitState } from "../memoryWall";
import { Subscription } from "rxjs";
import { selectedPlayer$, displayMode$, getSelectedPlayer } from "../../subjects/subjects";
import { SelectedPlayerData } from "./selectedPortrait";
import { Rgb } from "../../model/color";
import { Relationships } from "../../utils";

export const selectedColor = new Rgb(51, 255, 249);

export class HouseguestPortraitController {
    private subs: Subscription[] = [];
    private view: HouseguestPortrait;
    constructor(view: HouseguestPortrait) {
        this.view = view;
    }

    get defaultState(): PortraitState {
        const selected = getSelectedPlayer();
        const isSelected = this.isSelected(this.view.props, selected);
        return {
            isSelected,
            housePopularity: isSelected && selected ? selected.housePopularity : this.view.props.housePopularity,
            displayMode: displayMode$.value,
            powerRanking: isSelected ? 2 : this.view.props.powerRanking,
            selectedRelationship: undefined,
            mutualRelationship: undefined,
        };
    }

    public isSelected(
        props: PortraitProps = this.view.props,
        current: SelectedPlayerData | null = getSelectedPlayer()
    ): boolean {
        if (props.ignoreSelected) return false;
        return current != null && props.id != null && current.id === props.id;
    }

    public backgroundColor(props: PortraitProps): string | undefined {
        const selectedPlayer = getSelectedPlayer();
        if (this.view.state.isSelected) {
            return selectedColor.toHex();
        }
        if (props.isEvicted) return undefined;
        return this.view.state.displayMode.backgroundColor(this.view.state) ?? "transparent";
    }

    public subscribe() {
        this.unsubscribe();
        this.subs = [
            selectedPlayer$.subscribe({
                next: this.refreshData,
            }),
            displayMode$.subscribe({
                next: (displayMode) => this.view.setState({ displayMode }),
            }),
        ];
    }

    public unsubscribe() {
        this.subs.forEach((sub) => sub.unsubscribe());
        this.subs = [];
    }

    public syncNow() {
        this.refreshData(getSelectedPlayer());
        this.view.setState({ displayMode: displayMode$.value });
    }

    private compareRelationships(data: SelectedPlayerData): Relationships | undefined {
        if (!data.relationships || this.view.props.id === undefined) return undefined;
        return data.relationships[this.view.props.id];
    }

    private comparePowerRankings(data: SelectedPlayerData): number {
        if (!data.superiors || this.view.props.id == null) return 0;
        return data.superiors[this.view.props.id] ?? 0;
    }

    private refreshData = (data: SelectedPlayerData | null) => {
        const { id, ignoreSelected, housePopularity, relationships } = this.view.props;
        const playerIsSelected = data !== null && id !== null && data.id === id;

        if (!data || (!playerIsSelected && ignoreSelected)) {
            this.view.setState({
                isSelected: false,
                housePopularity,
                powerRanking: this.view.props.powerRanking,
                selectedRelationship: undefined,
                mutualRelationship: undefined,
            });
            return;
        }

        if (playerIsSelected) {
            this.view.setState({
                isSelected: true,
                housePopularity: data.housePopularity,
                powerRanking: 2,
                selectedRelationship: undefined,
                mutualRelationship: undefined,
            });
        } else {
            this.view.setState({
                isSelected: false,
                housePopularity,
                powerRanking: this.comparePowerRankings(data),
                selectedRelationship: this.compareRelationships(data),
                mutualRelationship: data.id != null ? relationships?.[data.id] : undefined,
            });
        }
    };
}
