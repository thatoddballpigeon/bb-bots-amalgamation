import { Rgb, interpolateColor } from "./color";
import { PortraitState, PortraitProps } from "../components/memoryWall";
import { extremeValues } from "../utils";
import { generatePopularitySubtitle, generatePowerSubtitle, generateRelationshipSubtitle } from "../components/playerPortrait/subtitle";
import { shuffle } from "lodash";

export interface PortraitDisplayMode {
    minColor: Rgb;
    maxColor: Rgb;
    backgroundColor: (state: PortraitState) => string;
    generateSubtitle: (props: PortraitProps, state: PortraitState, detailed?: boolean) => JSX.Element[];
}

const pregameMinColor = new Rgb(202, 147, 137);
const pregameMaxColor = new Rgb(152, 202, 137);
export const pregameMode: PortraitDisplayMode = {
    minColor: pregameMinColor,
    maxColor: pregameMaxColor,
    backgroundColor: (state: PortraitState) => {
        return shuffle([
            "#ca9389",
            "#cab389",
            "#c0ca89",
            "#cabb89",
            "#c0ca89",
            "#cabb89",
            "#b9ca89",
            "#98ca89",
        ])[0];
    },
    generateSubtitle: generateRelationshipSubtitle,
};

const popularityMinColor = new Rgb(14, 62, 107);
const popularityMaxColor = new Rgb(35, 51, 169);

export const popularityMode: PortraitDisplayMode = {
    minColor: popularityMinColor,
    maxColor: popularityMaxColor,
    backgroundColor: (state: PortraitState) => {
        const popularity = state.housePopularity;

        const extremePopularity = extremeValues(popularity);
        const percent = (extremePopularity + 100) / 200;
        return interpolateColor(popularityMinColor, popularityMaxColor, percent);
    },
    generateSubtitle: generateRelationshipSubtitle,
};

const powerMaxColor = new Rgb(255, 204, 94);
const powerMinColor = new Rgb(192, 181, 255);
export const powerMode: PortraitDisplayMode = {
    minColor: powerMinColor,
    maxColor: powerMaxColor,
    backgroundColor: (state: PortraitState) => {
        const powerRanking = state.powerRanking;
        if (powerRanking === undefined) return "";

        return interpolateColor(powerMinColor, powerMaxColor, powerRanking);
    },
    generateSubtitle: generatePowerSubtitle,
};
