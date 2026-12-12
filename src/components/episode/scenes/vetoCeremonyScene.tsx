import { GameState, Houseguest, getHouseguestById, excludeHouseguests, nonEvictedHouseguestsSplit } from "../../../model";
import { houseEventBox, Scene } from "./scene";
import { applyNominationMemory, pickVetoReplacement } from "../../../utils/ai/aiApi";
import { Portrait } from "../../playerPortrait/portraits";
import { NextEpisodeButton } from "../../nextEpisodeButton/nextEpisodeButton";
import React from "react";
import { Centered, CenteredBold } from "../../layout/centered";
import { HouseEventBox } from "../../layout/box";
import { listNames } from "../../../utils/listStrings";
import { BoomerangVeto, DiamondVeto, SpotlightVeto, Veto } from "../veto/veto";
import { HorizontalLine } from "../../layout/line";
import { getEventBackgroundImage } from "../utilities/houseLocations";
import { applyEventPopularity } from "../utilities/houseEventFactory";
import { isWellDefined, updateRelationship } from "../../../utils";
import { getNomineePleas } from "../utilities/nomineeEventFactory";
import { buildBaseThreatMap } from "../../../utils/ai/aiUtils";

interface VetoCeremonySceneOptions {
    doubleEviction?: boolean;
    veto: Veto;
    immuneHgs?: Houseguest[];
    splitIndex?: number;
}

export interface VetoCeremonyInformation {
    hoh: Houseguest;
    pov: Houseguest;
    saved: Houseguest[];
    replacements: Houseguest[];
    finalNominees: Houseguest[];
}

export function generateVetoCeremonyScene(
    initialGameState: GameState,
    hohWinners: Houseguest[],
    initialNominees: Houseguest[],
    povWinners: Houseguest[],
    options: VetoCeremonySceneOptions,
): [GameState, Scene, Houseguest[]] {
    if (povWinners === undefined) throw new Error("PoV winner/s are undefined.");

    const veto = options.veto;
    const immunePlayers = options.immuneHgs || [];
    const splitIndex = options.splitIndex;
    const houseguests = nonEvictedHouseguestsSplit(splitIndex, initialGameState);

    const HoH = hohWinners[0];
    const isCoHoH = hohWinners.length > 1;

    initialNominees = initialNominees.map((nominee) => {
        return getHouseguestById(initialGameState, nominee.id);
    });
    povWinners = povWinners.map((pov) => {
        return getHouseguestById(initialGameState, pov.id);
    });
    hohWinners.forEach((hoh) => !povWinners.some(pov => pov.id === hoh.id) && immunePlayers.push(hoh));
    houseguests.forEach((hg) => hg.isHidden && immunePlayers.push(hg));

    const baseThreatMap = buildBaseThreatMap(splitIndex, initialGameState);

    let finalNominees: Houseguest[] = [...initialNominees];

    const sceneContent: JSX.Element[] = [];
    const currentInfo: VetoCeremonyInformation[] = [];
    povWinners.forEach((pov, index) => {
        let decisionText = "";
        let replacementSpeech = "";
        let replacementReason = "";
        let nameAReplacement = "";

        let currentNominees: Houseguest[] = [...finalNominees];
        let replacementNominees: Houseguest[] = [];

        const vetoChoice = veto.execute(pov, finalNominees, initialGameState, HoH.id,
            { immunePlayers, splitIndex },
            { maxSaves: veto === BoomerangVeto ? 2 : 1, forceUse: veto === SpotlightVeto, vetoName: veto.name }
        );

        const savedTargets = vetoChoice.decisions;

        const primarySaved = savedTargets[0] ?? null;
        const latestNom = primarySaved?.nominee.nominatedBy[primarySaved.nominee.nominatedBy.length - 1];
        const nominatorId = latestNom?.nominatorId;
        const hohNamer =
            (nominatorId != null ? getHouseguestById(initialGameState, nominatorId) : undefined) ??
            (HoH ? getHouseguestById(initialGameState, HoH.id) : undefined) ??
            hohWinners[0];

        const useVetoPhrase = "to use the Power of Veto";
        const povIsNom = currentNominees.some((nom) => nom.id === pov.id);
        const nomNames = finalNominees.map((nom) =>
            getHouseguestById(initialGameState, nom.id).preferredName(initialGameState)
        );
        const nonPovNomNames = finalNominees
            .filter((nom) => nom.id !== pov.id)
            .map((nom) => getHouseguestById(initialGameState, nom.id).preferredName(initialGameState));
        const replacementNomineeNamer = veto === DiamondVeto ? pov : hohNamer;

        if (savedTargets.length === 0) {
            decisionText += `...not ${useVetoPhrase}.`;
            applyEventPopularity(pov, 1);
            currentInfo.push({ hoh: hohNamer, pov, saved: [], replacements: [], finalNominees });
        } else {
            const resolvedSaved = savedTargets.map((st) => getHouseguestById(initialGameState, st.id));
            const primaryTarget = resolvedSaved[0];
            const lastNomEntry =
                primaryTarget.nominee.nominatedBy[primaryTarget.nominee.nominatedBy.length - 1];
            const hohId = lastNomEntry?.nominatorId ?? HoH.id;

            resolvedSaved.forEach((target) => {
                target.nominee.isNominated = false;

                if (pov.id !== target.id) {
                    updateRelationship(initialGameState, pov.id, target.id, 30);
                    updateRelationship(initialGameState, target.id, pov.id, 30);
                }
            });

            const savedLabels = resolvedSaved.map((t) =>
                t.id === pov.id ? "myself" : t.preferredName(initialGameState)
            );
            decisionText += `...${useVetoPhrase} on ${listNames(savedLabels)}.`;

            applyEventPopularity(pov, 2);

            const isHohSelfVeto = HoH.id === pov.id && !isCoHoH;
            const multipleSaved = resolvedSaved.length > 1;
            const replacementLabel = multipleSaved ? "replacement nominees" : "a replacement nominee";
            const nomCountPhrase = multipleSaved ? `${resolvedSaved.length} of ` : "one of ";

            nameAReplacement = isHohSelfVeto
                ? `Since I have just vetoed ${nomCountPhrase}my nominations, I must name ${replacementLabel}.`
                : `${hohNamer.preferredName(initialGameState)}, since I have just vetoed ${nomCountPhrase}your nominations, ${veto === DiamondVeto ? "I" : "you"
                } must name ${replacementLabel}.`;

            const savedIdSet = new Set(resolvedSaved.map((t) => t.id));
            const remainingNomIds = new Set(
                currentNominees.filter((n) => !savedIdSet.has(n.id)).map((n) => n.id)
            );
            const ineligible = new Set<number>([
                ...hohWinners.map((hoh) => hoh.id),
                ...povWinners.map((p) => p.id),
                ...savedIdSet,
                ...remainingNomIds,
            ]);

            const eligiblePool = houseguests.filter((c) => !c.isHidden && !ineligible.has(c.id));
            const forcedReplacement = eligiblePool.length < resolvedSaved.length;

            let rawReplacements: Houseguest[] | null | undefined = (vetoChoice as any).replacements;
            let replaceQuote: string | null = null;

            if (!rawReplacements || rawReplacements.length < resolvedSaved.length) {
                const picked = pickVetoReplacement(
                    splitIndex,
                    initialGameState,
                    primaryTarget,
                    ineligible,
                    veto === DiamondVeto ? pov.id : hohId,
                    baseThreatMap,
                    resolvedSaved.length,
                );
                rawReplacements = picked.replacementNoms;
                replaceQuote = picked.replaceQuote;
            }

            const fallbackPool = eligiblePool.filter((hg) => hg.id !== pov.id);
            const validReplacements = (
                forcedReplacement || !rawReplacements
                    ? fallbackPool.slice(0, resolvedSaved.length)
                    : rawReplacements.filter(isWellDefined).slice(0, resolvedSaved.length)
            ).map((n) => {
                const nominee = getHouseguestById(initialGameState, n.id);
                nominee.nominee.nominatedBy.push({ nominatorId: hohNamer.id, episodeIndex: initialGameState.episode });
                nominee.nominations += 1;
                const relRecord = initialGameState.relationships[hohNamer.id]?.[nominee.id];
                const isPawn = relRecord?.role === "pawn" && nominee.relationshipWith(initialGameState, hohNamer) >= 15;

                const composure = nominee.traits[4] ?? 0;
                const baseHit = isPawn ? -10 : Math.round(-35 + composure * 8);
                updateRelationship(initialGameState, nominee.id, hohNamer.id, baseHit);

                applyEventPopularity(nominee, -2);
                return nominee;
            });
            applyNominationMemory(initialGameState, validReplacements, true);

            let replacementIdx = 0;
            currentNominees = currentNominees.map((hg) => {
                if (savedIdSet.has(hg.id) && replacementIdx < validReplacements.length) {
                    return getHouseguestById(initialGameState, validReplacements[replacementIdx++].id);
                }
                return getHouseguestById(initialGameState, hg.id);
            });

            replacementNominees = validReplacements;
            const names = validReplacements.map((n) => n.preferredName(initialGameState));
            const pluralSuffix = validReplacements.length === 1 ? " is" : "s are";

            replacementSpeech = `My replacement nominee${pluralSuffix} ${listNames(names)}.`;
            if (replaceQuote) replacementReason = replaceQuote;

            currentInfo.push({
                hoh: hohNamer,
                pov,
                saved: resolvedSaved,
                replacements: validReplacements,
                finalNominees: currentNominees,
            });
        }

        const hasReplacement = replacementNominees.length > 0;
        const introNomText = povIsNom ? listNames([...nonPovNomNames, "I"]) : listNames(nomNames);

        const finalBoxText = hasReplacement
            ? `${listNames(replacementNominees.map((hg) => hg.preferredName(initialGameState)))} ${replacementNominees.length > 1
                ? "give a sigh and sit down in the replacement chairs."
                : "gives a sigh and sits down in the replacement chair."
            }`
            : `${listNames(currentNominees.map((hg) => hg.preferredName(initialGameState)))} remain nominated for eviction.`;

        sceneContent.push(
            <React.Fragment key={`veto-ceremony-stage-${index}`}>
                {index === 0 && (
                    <>
                        <Centered>{listNames(nomNames)} each state why they should be saved.</Centered>
                        {getNomineePleas(finalNominees, pov, initialGameState)}
                        <HorizontalLine />
                        <Centered>This is the Veto Ceremony.</Centered>
                    </>
                )}
                <Centered>
                    {pov.preferredName(initialGameState)}, as the winner of the Power of Veto, please stand at the
                    head of the room, face the nominees, and make your decision.
                </Centered>
                <HouseEventBox
                    imageURL={getEventBackgroundImage("Living Room")}
                    houseguests={[pov, "➡️", ...finalNominees]}
                    text={`${introNomText} have been nominated for eviction, but I have the power to veto ${veto === BoomerangVeto ? "up to two of these nominations" : "one of these nominations"
                        }.`}
                />
                <CenteredBold>
                    ...
                    <br />I have decided...
                </CenteredBold>
                <Portrait centered={true} houseguest={{ ...pov, tooltip: vetoChoice.reason }} />
                <CenteredBold>...</CenteredBold>
                <CenteredBold noMargin={true}>{decisionText}</CenteredBold>
                {nameAReplacement && <Centered>{nameAReplacement}</Centered>}
                {replacementSpeech && (
                    <>
                        <Portrait
                            centered={true}
                            houseguest={{ ...replacementNomineeNamer, tooltip: replacementReason }}
                        />
                        <CenteredBold>{replacementSpeech}</CenteredBold>
                    </>
                )}
                <HouseEventBox
                    imageURL={getEventBackgroundImage("Living Room")}
                    houseguests={[...currentNominees]}
                    text={finalBoxText}
                />
            </React.Fragment>
        );

        finalNominees = currentNominees;
    });

    if (!initialGameState.currentInfo.vetoInfo) initialGameState.currentInfo.vetoInfo = [];
    initialGameState.currentInfo.vetoInfo.push(...currentInfo);

    povWinners.forEach(pov => getHouseguestById(initialGameState, pov.id).pov.hasVeto = false);

    const scene = new Scene({
        title: "Veto Ceremony",
        gameState: initialGameState,
        content: (
            <div>
                {sceneContent}
                <NextEpisodeButton />
            </div>
        ),
    });

    return [initialGameState, scene, finalNominees];
}
