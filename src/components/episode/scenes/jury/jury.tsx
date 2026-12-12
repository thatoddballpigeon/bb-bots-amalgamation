import { GameState, getHouseguestById, getJurors, Houseguest, nonEvictedHouseguests } from "../../../../model";
import { getRelationshipStrength, isWellDefined, pickRandom } from "../../../../utils";
import { allianceRanHouse } from "../../../../utils/alliances";
import { listNames } from "../../../../utils/listStrings";
import { getArchetypeClass } from "../../../playerPortrait/archetypes";

export interface JuryResume {
    hohWins: number; povWins: number; compWins: number;
    botbWins: number; bbSaves: number; duelWins: number;
    timesNom: number; timesOnBlock: number;
    evictedJurors: { juror: Houseguest, week?: number, asHoH?: boolean }[];
    nominatedJurors: { juror: Houseguest, week?: number }[];
    alliances: { name: string | null; strength: number; ranHouse: boolean; partners: string[]; }[];
    twists: any[],
    closestJuror: Houseguest | null; bitterestJuror: Houseguest | null;
    editLabel: null; fn: string;
}

function _hhWeekOf(gameState: GameState, index: number) {
    const e = gameState.log[gameState.episode][index];
    return index;
}

export function jurorMode(juror: Houseguest) {
    const t = juror.traits;
    const archClass = getArchetypeClass(juror.archetype);
    const emotional = 1 - t[4]; // d4 composure inverted: low composure = emotional
    const principled = t[2];
    if (emotional > 0.4 && principled < -0.2) return 'bitter';
    if (principled > 0.4 || archClass && ['Strategists', 'Superfans'].includes(archClass)) return 'respect';
    return 'balanced';
}

function juryGrievance(gameState: GameState, finalist: Houseguest, juror: Houseguest) {
    if (!finalist || !juror) return { kind: 'neutral' };
    const jSm = getHouseguestById(gameState, juror.id);
    const eps = gameState.information;
    let evictWeek = null, evictAsHoH = false;
    for (let i = 0; i < eps.length; i++) {
        const ep = eps[i];
        const evs = ep?.evictInfo;
        if (evs)
            for (const ev of evs) {
                if (ev.evicted?.some(hg => hg.id !== juror.id)) continue;
                if (ep.hohWinnerIds.some(hoh => hoh === finalist.id)) {
                    evictWeek = _hhWeekOf(gameState, i); evictAsHoH = true;
                } else if (ev.votes.some(v => v.voter?.id === finalist.id && v.target?.id === juror.id) && evictWeek == null) {
                    evictWeek = _hhWeekOf(gameState, i);
                }
            }
    }
    if (evictWeek != null) return { kind: 'evicted', week: evictWeek, asHoH: evictAsHoH };

    const nom = jSm.nominee.nominatedBy.find(e => e?.nominatorId === finalist.id);
    const alliance = gameState.alliances.find(al => al.members.includes(finalist.id) && al.members.includes(juror.id));
    if (nom) {
        if (alliance) return { kind: 'betrayed', week: _hhWeekOf(gameState, (nom.episodeIndex ?? 0)), allianceName: alliance.name || null };
        return { kind: 'nominated', week: _hhWeekOf(gameState, (nom.episodeIndex ?? 0)) };
    }
    const rel = getRelationshipStrength(gameState, juror, finalist);
    if (alliance && rel >= 2) return { kind: 'ally', allianceName: alliance.name || null };
    if (rel <= -5) return { kind: 'bitter' };
    return { kind: 'neutral' };
}

function buildFinaleResume(gameState: GameState, finalist: Houseguest, jury: Houseguest[]): JuryResume {
    const sm = getHouseguestById(gameState, finalist.id);
    const hohWins = sm.hoh.hohWins, povWins = sm.pov.povWins;
    const evictedJurors: { juror: Houseguest, week?: number, asHoH?: boolean }[] = [];
    const nominatedJurors: { juror: Houseguest, week?: number }[] = [];
    jury.forEach(j => {
        const g = juryGrievance(gameState, finalist, j);
        if (g.kind === 'evicted') evictedJurors.push({ juror: j, week: g.week, asHoH: g.asHoH });
        else if (g.kind === 'nominated' || g.kind === 'betrayed') nominatedJurors.push({ juror: j, week: g.week });
    });
    evictedJurors.sort((a, b) => (b.asHoH === a.asHoH ? 0 : b.asHoH ? 1 : -1));
    const alliances = (gameState.alliances || [])
        .filter(al => al.members.includes(finalist.id))
        .map(al => ({
            name: al.name || null,
            strength: al.strength || 0,
            ranHouse: allianceRanHouse(gameState, al),
            partners: al.members.filter(id => id !== finalist.id)
                .map(id => gameState.houseguests.find(c => c.id === id))
                .filter(isWellDefined).map(c => c.preferredName(gameState)),
        }))
        .filter(a => a.partners.length)
        .sort((a, b) => b.strength - a.strength);
    let closest: Houseguest | null = null, bitter: Houseguest | null = null, cs = -Infinity, bs = Infinity;
    jury.forEach(j => {
        const r = getRelationshipStrength(gameState, j, finalist);
        if (r > cs) { cs = r; closest = j; }
        if (r < bs) { bs = r; bitter = j; }
    });
    // Recap resume categories the standings grid also tracks: Battle of the Block
    // wins, Blockbuster saves, and eviction-duel survivals.
    let botbWins = 0, bbSaves = 0, duelWins = 0;
    /*
    (hhState.episodeFormat || []).forEach(ep => {
        if (ep.battleOfBlock && Array.isArray(ep.botbWinnersIds) && ep.botbWinnersIds.includes(finalist.id)) botbWins++;
        if (ep.blockbuster && ep._blockbuster?.safeId === finalist.id) bbSaves++;
        if (ep.fanbuster && ep._fanbuster?.safeId === finalist.id) bbSaves++;
        if (ep.luckbuster && ep._luckbuster?.safeId === finalist.id) bbSaves++;
        if (ep.hexbuster && ep._hexbuster?.safeId === finalist.id) bbSaves++;
        if (ep._evictionDuel?.results?.[0]?.contestant?.id === finalist.id) duelWins++;
    });
    */
    return {
        hohWins, povWins, compWins: hohWins + povWins,
        botbWins, bbSaves, duelWins,
        timesNom: sm.nominations, timesOnBlock: 0,
        evictedJurors, nominatedJurors, alliances,
        twists: [],
        closestJuror: closest, bitterestJuror: bitter,
        editLabel: null, fn: finalist.preferredName(gameState),
    };
}

export function generateJuryQuestion(
    gameState: GameState,
    juror: Houseguest,
    finalists: Houseguest[],
    finalistKeys: Record<number, Set<string>>,
    forcedTargetId: number | null = null
) {
    const rels = finalists.map(f => ({ f, s: getRelationshipStrength(gameState, juror, f) })).sort((a, b) => a.s - b.s);
    const target = forcedTargetId != null ? (finalists.find(f => f.id === forcedTargetId) || rels[0].f) : rels[0].f;
    const s = rels.find(r => r.f.id === target.id)?.s ?? rels[0].s;
    const tn = target.preferredName(gameState);

    const _g = juryGrievance(gameState, target, juror);
    const _gqBuild = {
        evicted: () => ({
            key: 'g_evicted', tone: 'hostile', text: _g.asHoH ? pickRandom([
                `${tn}, you were Head Hasbeen in cycle ${_g.week}, and you used that power to put me on the block and send me out. Was I really the biggest threat to you, or were you just afraid to sit next to me at the end?`,
                `${tn}, cycle ${_g.week} you had the power, and you pointed it straight at me. I have been replaying it from the jury house ever since. Tell me why it had to be me.`,
                `${tn}, you won Head Hasbeen in cycle ${_g.week} and the first thing you did was come for me. That is the move you have to answer for tonight. Go ahead.`,
            ]) : pickRandom([
                `${tn}, you cast the vote that sent me home in cycle ${_g.week}. Look me in the eye and tell me why I was the one who had to go.`,
                `${tn}, in cycle ${_g.week} you had a choice and you chose to vote me out. I want the real reason tonight, not the one you gave me on my way out the door.`,
            ])
        }),
        betrayed: () => ({
            key: 'g_betrayed', tone: 'hostile', text: _g.allianceName ? pickRandom([
                `${tn}, we were both in ${_g.allianceName}, and then in cycle ${_g.week} you put me on the block anyway. Walk me through how you square that with everything you told me.`,
                `${tn}, ${_g.allianceName} was supposed to mean something, and then you nominated me in cycle ${_g.week}. Was that the plan the whole time?`,
            ]) : pickRandom([
                `${tn}, we said we were solid, and then you nominated me in cycle ${_g.week}. Was any of that real, or was I always just a number to you?`,
                `${tn}, I trusted you right up until cycle ${_g.week} when my name came out of your mouth at the ceremony. Explain that to me.`,
            ])
        }),
        nominated: () => ({
            key: 'g_nominated', tone: 'neutral', text: pickRandom([
                `${tn}, you put me on the block in cycle ${_g.week}. I want the real reason tonight, not the version you sold me at the time.`,
                `${tn}, cycle ${_g.week} you nominated me. I have always wondered whether that was strategy or something personal. Which was it?`,
            ])
        }),
        ally: () => ({
            key: 'g_ally', tone: 'positive', text: _g.allianceName ? pickRandom([
                `${tn}, ${_g.allianceName} got us both deep into this game. Tell this jury what you brought to it that the rest of them might not have seen.`,
                `${tn}, you and I built ${_g.allianceName} together. Make the case for why the work you did in there deserves my vote.`,
            ]) : pickRandom([
                `${tn}, you and I were tight in that house and I am proud of how you played. Make your case to me one more time before I vote.`,
                `${tn}, no hard question from me. We had each other's backs all season. Tell me what you want me thinking about when I cast this vote.`,
            ])
        }),
    };
    const key = _g.kind as keyof typeof _gqBuild;
    if (_gqBuild[key] && Math.random() < 0.85) {
        const _built = _gqBuild[key]();
        const _usedG = finalistKeys?.[target.id] || new Set<string>();
        if (!_usedG.has(_built.key)) return { targetId: target.id, text: _built.text, tone: _built.tone, questionKey: _built.key };
    }

    const hostile = [
        { key: 'h1', text: `${tn}, I watched from the jury house. At what point did the game matter more to you than the people you said you cared about?` },
        { key: 'h2', text: `${tn}, I ended up on the wrong side of your game. I can live with that. What I cannot live with is what you said about me when I was not in the room. Say it to my face right now.` },
        { key: 'h3', text: `${tn}, I respect good gameplay. I do not respect the way you played it. Tell me why I am wrong.` },
        { key: 'h4', text: `${tn}, you made big moves and I felt some of them. Walk me through one decision that hurt someone and tell me if you would make it again.` },
        { key: 'h5', text: `${tn}, people in the jury house say your game was ruthless. Is there a line between ruthless and just dirty? Do you think you crossed it?` },
        { key: 'h6', text: `${tn}, I watched you make promises to people in that house. How many of them did you actually keep?` },
        { key: 'h7', text: `${tn}, I sat in the jury house and listened to people talk about you. Most of it was not good. What do you think they were saying and do you think they were wrong?` },
        { key: 'h8', text: `${tn}, you got me out of that villa. I have had a lot of time to think about it. Do you think you owed me more than that?` },
        { key: 'h9', text: `${tn}, there was a version of this game where you played differently and probably still made it here. Why did you choose to play the way you did?` },
    ];
    const neutral = [
        { key: 'n1', text: `${tn}, name one thing you did in this game that you are proud of and tell me why.` },
        { key: 'n2', text: `${tn}, you made it to the end and a lot of people did not see that coming. What did they miss about you?` },
        { key: 'n3', text: `${tn}, which jury member in this room did you read wrong? What did you get wrong about them?` },
        { key: 'n4', text: `${tn}, what was your biggest weakness in this game? Be straight with me.` },
        { key: 'n5', text: `${tn}, this jury is split on you. Some people respect your game and some do not. What do you say to both groups right now?` },
        { key: 'n6', text: `${tn}, walk me through the week you felt closest to going home. What saved you?` },
        { key: 'n7', text: `${tn}, who in this jury do you think you played the best game against? Who gave you the most trouble?` },
        { key: 'n8', text: `${tn}, if you had to vote for one of the other finalists tonight, who would you vote for and why?` },
        { key: 'n9', text: `${tn}, what is one thing you would do differently if you played this game again?` },
        { key: 'n10', text: `${tn}, at what point did you know you had a real shot at winning this game?` },
    ];
    const positive = [
        { key: 'p1', text: `${tn}, no hard question from me. Describe your game in one sentence for this jury.` },
        { key: 'p2', text: `${tn}, how much of what we saw in that villa was the real you and how much was strategy?` },
        { key: 'p3', text: `${tn}, I was in your corner the whole time. Now I have a vote. What do you want me to know before I use it?` },
        { key: 'p4', text: `${tn}, what is the one move you made in this game that you think the jury does not fully know about or give you credit for?` },
        { key: 'p5', text: `${tn}, I think you played a good game. Tell me the moment you are most proud of.` },
        { key: 'p6', text: `${tn}, you and I built something real in that villa. Does the jury know the full picture of your game? What are they missing?` },
    ];

    const pool = s <= -5 ? hostile : s >= 3 ? positive : neutral;
    const tone = s <= -5 ? 'hostile' : s >= 3 ? 'positive' : 'neutral';
    const usedKeys = finalistKeys?.[target.id] || new Set();
    const available = pool.filter(q => !usedKeys.has(q.key));
    const src = available.length > 0 ? available : pool;
    const picked = src[Math.floor(Math.random() * src.length)];
    return { targetId: target.id, text: picked.text, tone, questionKey: picked.key };
}

export function generateJuryQuestionResponse(gameState: GameState, juror: Houseguest, finalist: Houseguest, questionKey: string) {
    const charisma = finalist.stats.charisma;
    const mental = finalist.stats.mental;
    const sm = getHouseguestById(gameState, finalist.id);
    const jSm = getHouseguestById(gameState, juror.id);
    const hohWins = sm.hoh.hohWins;
    const povWins = sm.pov.povWins;
    const timesNom = sm.nominations;
    const jfn = juror.preferredName(gameState);

    // Game history between finalist and juror
    const nominatedJuror = jSm.nominee.nominatedBy.some(e => e?.nominatorId === finalist.id);
    const jurorNominatedMe = sm.nominee.nominatedBy.some(e => e?.nominatorId === juror.id);
    const totalCompWins = hohWins + povWins;
    // Did the finalist vote to evict the juror in any episode?
    const votedOutJuror = gameState.information?.some(info =>
        info?.evictInfo?.filter(isWellDefined).some(ev =>
            ev?.votes?.some(v => v.voter.id === finalist.id && v.target.id === juror.id)
        )
    );
    // Was the juror evicted in an episode where the finalist was HoH?
    const hhWhenJurorLeft = gameState.information?.some(info =>
        info?.nomInfo?.some(inf => inf?.hoh?.id === finalist.id) &&
        info?.evictInfo?.some(ev => ev?.evicted?.some(e => e.id === juror.id))
    );

    const [warmth, loyalty, authenticity, cooperation, composure, humble, trust, intensity] = finalist.traits;
    const ego = -humble; // +1 = narcissistic/cocky, -1 = humble
    const stat = Math.max(charisma, mental);

    const rawSkill = stat * 0.65 + stat * 0.35;
    const sincerityBonus = (authenticity * 0.8 + warmth * 0.5) - Math.max(0, ego - 0.3) * 0.9;

    const volatility = Math.max(0.2, (1 - composure) * 0.6 + (intensity + 1) * 0.25);
    const deliveryRoll = (Math.random() - 0.5) * 2.4 * volatility;

    const speechScore = (rawSkill - 5.5) * 0.85 + sincerityBonus + deliveryRoll;
    const juryImpact = Math.max(-4, Math.min(3, Math.round(speechScore)));

    const hasStrategy = mental >= 7 && mental > charisma;
    const isCutthroat = hasStrategy && (trust < -0.2 || humble < -0.2 || loyalty < -0.3);
    const isTactician = hasStrategy && !isCutthroat;

    const hasSocial = charisma >= 7 && charisma >= mental;
    const isSweetheart = hasSocial && warmth > 0.2 && authenticity > 0;
    const isCharmer = hasSocial && !isSweetheart;

    const lowStats = stat < 5;
    const isDelusional = lowStats && humble < -0.25;
    const isLoyalSidekick = lowStats && !isDelusional && (loyalty > 0.25 || cooperation > 0.25);
    const isPassiveFloater = lowStats && !isDelusional && !isLoyalSidekick;

    const wonComps = totalCompWins >= 4;
    const isAlpha = wonComps && (humble < -0.2 || intensity > 0.35);
    const isWorkhorse = wonComps && !isAlpha;

    const survivedBlock = timesNom >= 3;
    const isScrappy = survivedBlock && (composure < -0.15 || intensity > 0.35);
    const isSurvivor = survivedBlock && !isScrappy;

    const _gr = juryGrievance(gameState, finalist, juror);
    if (typeof questionKey === 'string' && questionKey.indexOf('g_') === 0 &&
        (_gr.kind === 'evicted' || _gr.kind === 'betrayed' || _gr.kind === 'nominated' || _gr.kind === 'ally')) {
        let _gt;
        if (_gr.kind === 'evicted') {
            _gt =pickRandom((isCutthroat || isAlpha) ? [
                `${jfn}, I am not going to dress it up. You were dangerous, so I moved on you before you could move on me. That is not a knock on you. That is me respecting your game enough to get out in front of it.`,
                `${jfn}, getting you out was one of the best calls I made all season. You had the resume to beat me at the end, and I was not about to hand you that. I would do it the same way again.`,
            ] : isScrappy ? [
                `${jfn}, I spent half this season fighting for my life on that block, so the one time I had the shot to take out someone coming after me, I took it. After everything I survived in there, I was not going down quietly.`,
                `${jfn}, I clawed my way through way too many votes just to hand my game over to you at the finish line. Voting you out was pure survival, and I make zero apologies for fighting to stay in this house.`,
            ] : isDelusional ? [
                `${jfn}, honestly, you should be thanking me for letting you stay as long as you did. Once you stopped being useful to my master plan, it was time for you to go.`,
                `${jfn}, I was running laps around everyone in that house, and taking you out was just another routine step on my way to the finale.`,
            ] : (isSweetheart || isLoyalSidekick || isPassiveFloater) ? [
                `${jfn}, that vote tore me up inside and I still feel awful about how much it hurt. I felt backed into a corner and panicked, and I hope you know my heart was never against you.`,
                `${jfn}, I cared about you so much in that house, and voting you out was the hardest thing I had to do. I really hope you can forgive me and see it was never personal.`,
            ] : [
                `${jfn}, that vote was hard and I know it stung. But I had to look out for my own game, and leaving you in that house was a risk I could not take. I hope from over there you can see why.`,
                `${jfn}, I actually cared about you in there, and that is exactly why I could not keep you around. It was the game. It was never personal.`,
            ]);
        } else if (_gr.kind === 'betrayed') {
            _gt =pickRandom((isCutthroat || isAlpha) ? [
                `${jfn}, ${_gr.allianceName ? _gr.allianceName : 'our deal'} served its purpose, and when it stopped benefiting me in cycle ${_gr.week}, I cut the cord. You would have done the exact same thing if you had seen it coming first.`,
                `${jfn}, I came here to win, not to finish third out of loyalty. Turning on you in cycle ${_gr.week} was cold, sure, but it put me in this chair instead of yours.`,
            ] : isScrappy ? [
                `${jfn}, when my back was against the wall in cycle ${_gr.week}, I had to do whatever it took to stay alive—even if it meant blowing up ${_gr.allianceName ? _gr.allianceName : 'our deal'}. You do not survive the block as many times as I did by playing polite.`,
                `${jfn}, I hated turning on you in cycle ${_gr.week}, ${jfn}, I really did. But everybody in that house was gunning for me every single week, and I had to fight dirty just to make it to the next cycle.`,
            ] : isDelusional ? [
                `${jfn}, let us be honest—I was the brains behind ${_gr.allianceName ? _gr.allianceName : 'everything we did'}, so in cycle ${_gr.week} I simply cut dead weight. You were never beating me anyway.`,
                `${jfn}, you call it a betrayal in cycle ${_gr.week}, I call it me finally taking full credit for a game I was carrying by myself.`,
            ] : (isSweetheart || isLoyalSidekick) ? [
                `${jfn}, breaking my word to you in cycle ${_gr.week} is the one thing I truly regret about my game. ${_gr.allianceName ? _gr.allianceName : 'What we had'} meant everything to me, and I hate that the pressure of this house made me let you down.`,
                `${jfn}, I know I broke your trust in cycle ${_gr.week}, and I am not going to make excuses for it. You deserved better from me, and I can only hope the real bond we had before that still counts for something.`,
            ] : [
                `${jfn}, I am not going to pretend ${_gr.allianceName ? _gr.allianceName : 'what we had'} did not matter, because it did. But the game got to a point where I had to choose myself, and in cycle ${_gr.week} I made that call. I will own it instead of lying to you about it now.`,
                `${jfn}, you trusted me and I made a move on you anyway. That is the ugly part of this game. I would rather look you in the eye and admit it than insult you with an excuse.`,
            ]);
        } else if (_gr.kind === 'nominated') {
            _gt =pickRandom((isCutthroat || isAlpha) ? [
                `${jfn}, I put you on the block in cycle ${_gr.week} because you were a problem and I wanted you gone. I am not going to apologize for taking a shot at a strong player.`,
                `${jfn}, when I had power in cycle ${_gr.week}, I used it to target people who could actually beat me. You sitting on that block was proof of how much of a threat you were.`,
            ] : isDelusional ? [
                `${jfn}, putting you up in cycle ${_gr.week} was a genius power move that shifted the entire season. Nobody else in that house had the guts to make the plays I was making.`,
                `${jfn}, honestly, nominating you in cycle ${_gr.week} was just me reminding the house who was really in charge.`,
            ] : (isSweetheart || isLoyalSidekick || isPassiveFloater) ? [
                `${jfn}, putting your name on that nomination block in cycle ${_gr.week} made me sick to my stomach. I was trying not to make waves with the rest of the house, and I hate that you took the hit for it.`,
                `${jfn}, I never wanted to put you up in cycle ${_gr.week}, ${jfn}. I felt like I had no other option that week, and I hope you know there was zero malice behind it.`,
            ] : [
                `${jfn}, I put you up in cycle ${_gr.week} because at that moment it was the play that kept me safe and kept my game moving. I am not going to apologize for a clean strategic move.`,
                `${jfn}, that nomination was strategy, not spite. You were a threat sitting close to me, and I handled it. That is a big part of why I am in this seat.`,
            ]);
        } else {
            _gt =pickRandom(isDelusional ? [
                `${jfn}, we made a great team, mostly because I steered us through every single vote and kept you safe all season. Now it is time for you to repay the favor and crown the mastermind.`,
                `${jfn}, ${_gr.allianceName ? _gr.allianceName + ' worked' : 'We worked'} so well because you listened to my reads and let me run the show. Do the right thing tonight and vote for the person who carried us here.`,
            ] : isScrappy ? [
                `${jfn}, while the rest of the house was trying to bury me week after week, you were the one person who actually stood in my corner. I would not have survived half those blocks without you having my back, and I am asking you to ride with me one last time.`,
                `${jfn}, we went through absolute war in that house together, ${jfn}. Every time they tried to knock me out, you helped pull me off the mat—let us finish this fight tonight with your vote.`,
            ] : (isCutthroat || isCharmer) ? [
                `${jfn}, out of everyone in that house, you were the one person I actually trusted to play real strategy with. ${_gr.allianceName ? _gr.allianceName : 'Our partnership'} ran that house, and a vote for me is a vote for the game we built together.`,
                `${jfn}, we navigated every single twist together and never flinched. You know better than anyone on that jury how hard I played to get us both as far as we got.`,
            ] : (isWorkhorse || isSurvivor) ? [
                `${jfn}, we fought through the trenches together every single week. Whenever our backs were against the wall, we had each other's backs, and I am asking you to stand with me one last time tonight.`,
                `${jfn}, nothing came easy for us in that house, and having you in my corner is the only reason I survived to reach this seat. I would be proud to have your vote.`,
            ] : [
                `${jfn}, you and me was the realest thing I had in that house. ${_gr.allianceName ? _gr.allianceName + ' carried us both a long way.' : 'We carried each other a long way.'} I am asking you to finish what we started and put me through tonight.`,
                `${jfn}, I never once made a move against you and you know that. The trust we built is one of the things I am proudest of, and I would be honored to have your vote.`,
            ]);
        }
        return { juryImpact, text: _gt };
    }

    const _specAns = jurySpecificAnswer(gameState, juror, finalist, questionKey, buildFinaleResume(gameState, finalist, getJurors(gameState)));
    if (_specAns) return { juryImpact, text: _specAns };

    let text;
    if (questionKey === 'h1') {
        // "At what point did the game matter more than the people you cared about?"
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, I do not have a clean answer to that. The game just got louder week by week and I am still sitting with it.`,
                `I do not know that there was one moment. I think I lost track of the line somewhere along the way.`,
            ]);
        } else if (isDelusional) {
            text =pickRandom([
                `${jfn}, honestly, everyone in that house benefited from me running the game the way I did. Nobody was getting dragged to the end for free—I made the tough executive calls that kept this season moving.`,
                `People confuse leadership with being cold. I cared about everyone in that villa, which is exactly why I had to be the one making all the big decisions for us.`,
            ]);
        } else if (isLoyalSidekick) {
            text =pickRandom([
                `${jfn}, for me it never did. You can look at my entire season and see that I stood by my people even when it put my own game in danger. Loyalty was the one line I refused to cross.`,
                `I never traded the people I cared about for a better spot in the game. Every vote I cast was about protecting the bonds I built in that villa.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, that trade-off never felt clean to me. I made game moves and I meant every relationship I built. Both were real at the same time.`,
                `I never chose the game over the people. I chose to stay in it. The people who feel hurt are the ones who thought I would play a different game.`,
                `${jfn}, if I had put people above the game I would be sitting where you are right now. I chose to stay. That is not the same as not caring.`,
            ]);
        } else if (isCharmer) {
            text =pickRandom([
                `${jfn}, the truth is the people were the game for me. Every conversation, every bond, every trust we built—that was how I survived, and it did not mean those connections were fake.`,
                `You do not get to this seat without making people feel valued, ${jfn}. I cared about everybody in that house, I just knew how to use those relationships to stay one step ahead.`,
            ]);
        } else if (isCutthroat) {
            text =pickRandom([
                `${jfn}, the second I walked through that front door. I did not come to this villa to collect lifelong friends—I came here to outplay every single one of you, and I never pretended otherwise.`,
                `The moment someone became an obstacle between me and the finale, the game won. Every time. That is the only reason I am sitting in this chair instead of yours.`,
            ]);
        } else if (isTactician) {
            text =pickRandom([
                `${jfn}, that is built into this game from day one. I was never confused about what I came here to do. I made my calls and I stand by every one of them.`,
                `The trade-off you are describing was one I accepted before I walked in. Every decision I made was a game decision. I never apologized for that and I am not starting now.`,
            ]);
        } else if (isAlpha) {
            text =pickRandom([
                `${jfn}, I was in comps every week. The game always mattered. I showed up and competed and that is how I stayed. That was never going to change.`,
                `I proved where I stood every week in those competitions. ${hohWins} Head of Household wins. ${povWins} vetoes. That is what prioritizing the game looks like.`,
            ]);
        } else if (isWorkhorse) {
            text =pickRandom([
                `${jfn}, I never stabbed anybody in the back to get here—I won competitions when my back was against the wall. ${hohWins} Head of Household wins and ${povWins} vetoes meant I did not have to betray the people I cared about just to survive.`,
                `Winning comps gave me the luxury of keeping my word. I prioritized the game by earning my safety on the field, not by throwing my friends under the bus.`,
            ]);
        } else if (isScrappy) {
            text =pickRandom([
                `${jfn}, the first time my name hit that nomination block and nobody came to save me. When you are fighting for your life week after week, you learn real fast that nobody is going to protect your game except you.`,
                `After surviving the block ${timesNom} times, the game had to come first. You do not get to worry about hurting feelings when everyone in the villa is trying to send you home.`,
            ]);
        } else if (isSurvivor) {
            text =pickRandom([
                `${jfn}, sitting on that block ${timesNom} times strips away any illusions pretty quickly. I still cared about the people around me, but surviving every single eviction vote required total emotional discipline.`,
                `When your game is on the line week after week, you separate personal affection from survival. I never took shots out of spite—I simply refused to let anyone send me home.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, I never stopped caring about people. I just did not let that stop me from playing the game I came here to play.`,
                `Both things were true the whole time. I cared about the people in that villa and I played to win. Those two things do not cancel each other out.`,
            ]);
        }
    } else if (questionKey === 'h2') {
        // "What you said about me when I was not in the room -- say it to my face."
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, I said some things in that house I am not proud of. I do not think repeating them here helps either of us.`,
                `I hear you. I said things I should not have. I own that and I am not going to make it worse right now.`,
            ]);
        } else if (isDelusional) {
            text =pickRandom([
                `${jfn}, I said you were completely blind to how I was running circles around the house, and honestly I still stand by that. Look who is sitting here and look who is sitting over there.`,
                `${jfn}, what I said behind closed doors was that nobody on this cast was playing on my level—including you. You asked for it to your face, so there it is.`,
            ]);
        } else if (hhWhenJurorLeft) {
            text =pickRandom([
                `${jfn}, I said you were the biggest threat to my game and I had to be the one to do something about it. I was Head Hasbeen that week. I used it. I am saying that to your face right now.`,
                `${jfn}, what I said was that you were coming for me and I needed to get there first. That is why I put you on the block when I had the power. That is the straight answer.`,
            ]);
        } else if (votedOutJuror) {
            text =pickRandom([
                `${jfn}, I said you were a threat I could not let get to the end. And I voted to evict you. I am telling you directly now because you asked me to and you deserve the honest version.`,
                `${jfn}, I told people in that house I needed to vote you out when the moment came. Then the moment came and I did. I am not going to soften that.`,
            ]);
        } else if (nominatedJuror) {
            text =pickRandom([
                `${jfn}, I said you were a threat I needed to handle. I put you on the block to prove it. I am saying it to your face now.`,
                `${jfn}, I told people nominating you was the right game call. I still believe that. I am not going to soften it because you are sitting in front of me.`,
            ]);
        } else if (isCutthroat || isAlpha) {
            text =pickRandom([
                `${jfn}, I told the room you were a liability I needed out of my way—and clearly I was right, because I am still here and you are not.`,
                `${jfn}, I said you did not have what it took to outplay me when things got real. I meant it behind your back and I have zero problem saying it to your face tonight.`,
            ]);
        } else if (isCharmer) {
            text =pickRandom([
                `${jfn}, I told people you were way too sharp and way too well-liked for me to let you get comfortable. Honestly, ${jfn}, half the room wanted you gone because I made sure they saw how dangerous you were.`,
                `${jfn}, what I said in private was that you were my biggest social competition in that villa. If I talked about your game, it was because I knew how good you were.`,
            ]);
        } else if (isTactician) {
            text =pickRandom([
                `${jfn}, I told my allies you had a strong path to the end and that leaving you unchecked was a mathematical mistake. Nothing personal—just an honest read on the board.`,
                `${jfn}, what I said behind closed doors was that your positioning made you a threat to my endgame. I am telling you the exact same thing right now.`,
            ]);
        } else if (isScrappy) {
            text =pickRandom([
                `${jfn}, when everybody in that house was throwing my name around every week, yeah, I fired back and said you were gunning for me too. You do not survive ${timesNom} blocks by keeping your mouth shut.`,
                `${jfn}, I told people I did not trust you because I felt like the entire house was out to get me. It was survival mode, ${jfn}, plain and simple.`,
            ]);
        } else if (isLoyalSidekick) {
            text =pickRandom([
                `${jfn}, if your name ever came up around me, all I ever said was whether you were loyal to our people or not. I was never out there spreading rumors or trashing you behind your back.`,
                `${jfn}, honestly, I spent way more time defending people in that house than talking behind their backs. You can ask anyone on that jury—I kept my word.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, I said you were someone I did not want to go up against at the end. That is the version of this you deserve to hear.`,
                `${jfn}, what I said was that you were better at this game than people gave you credit for. That was never a bad thing to say about someone.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, I said you were playing a smart game and I was not sure I could beat you if we both made it here. That is what I said. Now you know.`,
                `${jfn}, I said you read the house better than most people in it. I am saying it right now.`,
            ]);
        }
    } else     if (questionKey === 'h3') {
        // "Tell me why I am wrong about the way you played."
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, I am not sure I can convince you tonight. I played the best game I knew how and I know it did not look clean from where you were sitting.`,
                `I do not think I can change your mind. I just hope the rest of the jury sees it differently.`,
            ]);
        } else if (isDelusional) {
            text =pickRandom([
                `${jfn}, you are wrong because you are judging a masterpiece before stepping back to look at it. Every single vote this season went the way I wanted it to, and nobody on that jury even realized who was pulling the strings.`,
                `Honestly, ${jfn}, if you do not see how dominant my game was, that just proves how well I hid my hand from all of you.`,
            ]);
        } else if (isCutthroat) {
            text =pickRandom([
                `${jfn}, you are mistaking ruthlessness for sloppiness. Every blindside I orchestrated had a surgical purpose—and the proof is that you are sitting in the jury box while I am sitting in the final two.`,
                `You do not have to like how I played, ${jfn}, you just have to admit it beat you. I controlled the votes, cut the threats before they cut me, and never apologized for playing to win.`,
            ]);
        } else if (isTactician) {
            text =pickRandom([
                `${jfn}, every call I made had a reason. I can walk you through any one of them right now. Nothing I did was random or cruel. It was calculated. That is the game you came here to play.`,
                `My game was not dirty. It was deliberate. I looked at every situation and made the move that kept me in the best position. I am not going to apologize for being good at it.`,
            ]);
        } else if (isCharmer) {
            text =pickRandom([
                `${jfn}, just because I did not blow up the house or win every comp does not mean I was passive. I shaped votes through conversations, trust, and influence—and you never even saw my fingerprints on the moves that sent people home.`,
                `Social leverage is still strategy, ${jfn}. People wanted to work with me, shared their plans with me, and protected me all the way to the finale.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, leading with genuine care is not weakness—it is the hardest way to play this game. I built real trust without tearing people down, and those relationships carried me through every single week.`,
                `You think playing with heart means I was not playing hard, ${jfn}, but surviving to the end without losing who you are takes more strength than backstabbing your friends.`,
            ]);
        } else if (isLoyalSidekick) {
            text =pickRandom([
                `${jfn}, people love to call loyalty "coattail riding" until they realize how rare it actually is in this house. I picked my side, never flinched, and kept every promise I made while everyone else was turning on each other.`,
                `Staying solid in a house built on paranoia is a real strategy, ${jfn}. My alliance got here because I never broke ranks when things got hard.`,
            ]);
        } else if (isAlpha) {
            text =pickRandom([
                `${jfn}, ${totalCompWins} competition wins. I did not hide behind anybody. I competed every week and I kept myself safe. That is what good gameplay looks like. I am asking you to call it what it is.`,
                `${jfn}, look at the scoreboard. ${hohWins} Head of Household wins and ${povWins} vetoes. If you do not respect that game then I do not know what game you wanted to see played.`,
            ]);
        } else if (isWorkhorse) {
            text =pickRandom([
                `${jfn}, ${totalCompWins} competition wins is not luck—it is showing up under pressure when your alliance needs you most. I earned my safety in the arena instead of scheming behind closed doors.`,
                `With ${hohWins} Head of Household wins and ${povWins} vetoes, I proved I could deliver whenever my back was against the wall. That is an honest, earned path to the finale.`,
            ]);
        } else if (isScrappy) {
            text =pickRandom([
                `${jfn}, surviving ${timesNom} nominations is not a flaw on my resume—it is the whole story. Every week this house tried to write me off, and every week I outfought, outlasted, and outwilled whoever sat next to me.`,
                `Nobody handed me an easy ride, ${jfn}. I scraped through ${timesNom} blocks with zero safety net and still outlasted everyone sitting on that jury.`,
            ]);
        } else if (isSurvivor) {
            text =pickRandom([
                `${jfn}, sitting on that block ${timesNom} times and walking off every single time does not happen by accident. I kept my composure under constant fire, adapted to every house shift, and refused to break.`,
                `Most people crumble after one nomination, ${jfn}. I survived ${timesNom} of them by staying calm, reading the room, and making sure someone else was always a bigger target.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, I played a hard game. Every person in this jury was affected by my moves for game reasons, not personal ones. I stayed on the right side of that line the whole time.`,
                `${jfn}, I hear you. But I want to push back. What I did was strategic and it worked. I think you can respect the result even if you do not like every step of the path.`,
            ]);
        }
    } else     if (questionKey === 'h4') {
        // "Walk me through one decision that hurt someone and tell me if you would do it again."
        if (isPassiveFloater) {
            text =pickRandom([
                `There is a call I made that I still think about. I am not sure I would do it the same way. I hurt someone and I do not think the game required it to go that way.`,
                `I made moves that hurt people. Some of them were necessary. Some of them were not. I am still working out which was which.`,
            ]);
        } else if (isDelusional) {
            text =pickRandom([
                `${jfn}, honestly, any move I made that hurt someone was really for the greater good of the house. People take things personally when they get outmaneuvered, so yes—I would execute my exact game plan all over again.`,
                `I do not look at my moves as hurting people—I look at them as necessary corrections to keep the season on track. Would I do it again? Without blinking.`,
            ]);
        } else if (hhWhenJurorLeft) {
            text =pickRandom([
                `${jfn}, the decision I made when I was Head Hasbeen and you were on the block. I had the power and I used it to send you home. That is the decision you are asking about. Would I do it again? Yes. You were the biggest threat in that house at that point.`,
                `${jfn}, when I won Head Hasbeen I put you up and used that week to get you out. That was the call and it hurt someone I had a real connection with in that villa. I would still make it because I came here to win.`,
            ]);
        } else if (votedOutJuror) {
            text =pickRandom([
                `${jfn}, I voted to evict you. I knew what it would cost and I made the call anyway because you were a real threat to my game. That is the decision. I would make it again.`,
                `The vote I cast that sent ${jfn} home. I knew it would hurt. I knew it would cost me. I made it because at that point it was the right game move. I would make the same call.`,
            ]);
        } else if (nominatedJuror) {
            text =pickRandom([
                `${jfn}, putting you on the block. I did not have to do it that week. I had another option. I chose you because you were the bigger threat to my game. Would I do it again? Yes.`,
                `${jfn}, nominating you. I knew it would cost me your vote and I made the call anyway. I would make it again.`,
            ]);
        } else if (jurorNominatedMe) {
            text =pickRandom([
                `${jfn}, the week after you nominated me. I had to make a decision to protect my game. It hurt someone I had trusted. I would make the same call again because that is what survival looked like that week.`,
            ]);
        } else if (isSweetheart || isLoyalSidekick) {
            text =pickRandom([
                `${jfn}, there is a vote I cast against someone I genuinely cared about, and honestly it still sits heavy on my chest. If I could find any way to survive without breaking their heart, I wish I had taken it.`,
                `I had to go along with a blindside that hurt a real friend in that villa, ${jfn}. I hated every second of it, and sitting here tonight I honestly do not know if I could bring myself to do it again.`,
            ]);
        } else if (isCutthroat || isAlpha) {
            text =pickRandom([
                `${jfn}, I blindsided someone who thought they were my number one the exact second they stopped being useful to my endgame. Did it sting for them? Obviously. Would I do it again? Ten times out of ten.`,
                `I promised safety to someone in that house to buy myself one more cycle, then cut their throat the moment I had the numbers. That move bought me my seat here—I would make it again in a heartbeat.`,
            ]);
        } else if (isCharmer) {
            text =pickRandom([
                `${jfn}, I let someone believe we were riding all the way to the end together when I already knew I had to cut them loose before the finale. Breaking that trust hurt, but letting them stay would have cost me the game—so yes, I would do it again.`,
                `I used a real bond to keep myself safe and then voted that same person out when the numbers turned. I hated seeing the look on their face, ${jfn}, but it was the only play that got me here.`,
            ]);
        } else if (isScrappy) {
            text =pickRandom([
                `${jfn}, when I was fighting for my life off the block, I threw someone else under the bus just to buy myself another week. It was messy and it burned a bridge, but after surviving ${timesNom} nominations, I would do it again to stay alive.`,
                `I turned on an ally when my back was against the wall because it was them or me going out that door. It hurt them, no question, but I did not survive ${timesNom} blocks by rolling over.`,
            ]);
        } else {
            text =pickRandom([
                `The hardest call I made was voting out someone I considered a genuine ally. I told them we were good. I broke that. The game shifted and I shifted with it. I would do it again because it kept me here.`,
                `I made a deal that I broke when the numbers changed. The person on the other end of that deal is in this room. I would make the same call again. That move is part of why I am sitting here.`,
                `I put a friend on the block. I told them I would not. I did it anyway because the game required it. That one cost me sleep. I would still do it again.`,
            ]);
        }
    } else     if (questionKey === 'h5') {
        // "Is there a line between ruthless and dirty? Do you think you crossed it?"
        if (isPassiveFloater) {
            text =pickRandom([
                `I do not think I crossed that line but I understand why some people see it that way. I played harder than people expected.`,
                `I was trying to play the right way. I may have stepped over that line at times. That is something I am still sitting with.`,
            ]);
        } else if (isDelusional) {
            text =pickRandom([
                `${jfn}, people only call it "dirty" when they are on the losing end of a superior strategist. I played a completely honorable, clean game—it just happened to be way above everybody else's head.`,
                `I never crossed any line, ${jfn}. Everything I did was textbook masterclass gameplay, and honestly the rest of the house should have been taking notes.`,
            ]);
        } else if (isCutthroat) {
            text =pickRandom([
                `${jfn}, yes, there is a line—and if stepping over it was what it took to sit in this final chair instead of watching from the jury box, then I sprinted right past it. You do not win this game by playing polite.`,
                `Call it ruthless, call it dirty, call it whatever helps you sleep tonight, ${jfn}. I lied, I blindsided, and I outmaneuvered all of you—and it worked.`,
            ]);
        } else if (isTactician) {
            text =pickRandom([
                `Ruthless means making the best game call even when it is painful. Dirty means lying for no reason or making it personal. Every move I made had a game reason. That is not dirty. That is the game.`,
                `There is a line and I did not cross it. I played hard. I did not lie to people's faces for fun. Show me the move I made that had no game logic behind it and I will answer for it.`,
            ]);
        } else if (isCharmer) {
            text =pickRandom([
                `${jfn}, I used trust and persuasion to navigate that house, not malice. Did I let people believe things that benefited my game? Yes. Did I ever cross into being cruel or personal? Never.`,
                `Social gameplay always looks messy once everyone compares notes in the jury house, ${jfn}, but building real connections and steering votes is not playing dirty—it is playing smart.`,
            ]);
        } else if (isSweetheart || isLoyalSidekick) {
            text =pickRandom([
                `${jfn}, that line was everything to me from day one. I refused to lie on my character, backstab my core people, or tear anyone down just to advance in the game—and I can look every single one of you in the eye tonight because of it.`,
                `I never crossed that line, ${jfn}. Even when it put my own neck on the block, I kept my word and treated every person in that villa with genuine respect.`,
            ]);
        } else if (isAlpha || isWorkhorse) {
            text =pickRandom([
                `${jfn}, I won ${totalCompWins} competitions in front of everybody's eyes. There is nothing dirty about walking into an arena, earning your power fair and square, and making your move out in the open.`,
                `People who hide in shadows have to worry about playing dirty, ${jfn}. With ${hohWins} Head of Household wins and ${povWins} vetoes, I did my work right in front of you.`,
            ]);
        } else if (isScrappy) {
            text =pickRandom([
                `${jfn}, when you are fighting off ${timesNom} nominations with the whole house gunning for you, you do not have the luxury of worrying about etiquette. Did I scramble hard and get messy to survive? Yes—and I would do it again.`,
                `There is a huge difference between playing dirty and fighting for your life, ${jfn}. I never took cheap shots, I just refused to let anyone bury me without swinging back.`,
            ]);
        } else {
            text =pickRandom([
                `Ruthless and dirty are not the same thing. I stayed on the right side of that line. Every person in this jury was affected by my game for strategic reasons, not personal ones. I stand by that.`,
                `${jfn}, I was ruthless. I was not dirty. Ruthless means you play to win. Dirty means you hurt people outside the game. I never did that.`,
            ]);
        }
    } else if (questionKey === 'n1') {
        // "Name one thing you did that you are proud of."
        if (isPassiveFloater) {
            text =pickRandom([
                `I am proud I am still here. A lot of people did not think I would make it and I proved them wrong.`,
                `I am proud I kept going when it would have been easy to check out.`,
            ]);
        } else if (isAlpha) {
            text =pickRandom([
                `${hohWins} Head of Household wins and ${povWins} vetoes. I am most proud of that record because I earned every one of those. I did not hide and I did not float. I showed up and I won.`,
                `I am most proud of the comp record. ${totalCompWins} wins across this whole season. People knew I was a threat and they could not stop me.`,
            ]);
        } else if (isWorkhorse) {
            text =pickRandom([
                `I am most proud of surviving ${timesNom} nominations. Every week this house tried to send me home. I am still here. That took a different kind of fight than any comp win.`,
                `Being nominated ${timesNom} times and still making it to this seat. I earned this the hardest way.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `The thing I am most proud of is that I kept real relationships in a game designed to destroy them. That is harder than winning a comp and I do not think it gets enough credit.`,
                `I built an alliance that held together until it needed to break. Keeping people aligned that long took real work. I am proud of that.`,
            ]);
        } else {
            text =pickRandom([
                `The thing I am most proud of is staying steady when this game tried to rattle me. There were weeks I could have panicked. I did not. I made clear calls under pressure and that is what kept me here.`,
                `I am most proud of the week I turned the game in my favor through conversations alone. No comp win, no veto. Pure game.`,
            ]);
        }

    } else if (questionKey === 'n2') {
        // "What did people miss about you?"
        if (isPassiveFloater) {
            text =pickRandom([
                `People just underestimated me. I do not have a more complicated answer than that.`,
                `They probably thought I would not last. I lasted.`,
            ]);
        } else if (isAlpha) {
            text =pickRandom([
                `They missed that I was coming for every comp. People thought I would tire out or get complacent. I never did. ${totalCompWins} wins is the proof.`,
                `People kept counting me out after wins because they thought the target on my back would get me. It never did. That mental edge is what they missed.`,
            ]);
        } else if (isWorkhorse) {
            text =pickRandom([
                `They missed how hard I was fighting to stay. I was nominated ${timesNom} times and every single week I found a way to stay. People thought I was on borrowed time. I was never on borrowed time.`,
                `They missed the survival instinct. Every time I was on the block, people wrote me off. That is exactly what I wanted them to think.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `They missed how many conversations I was having that no one knew about. I was always talking to people. Always building something. It just looked effortless because I worked to make it look that way.`,
                `People thought I was just likable. They missed that I was using every relationship to move the game in my direction.`,
            ]);
        } else {
            text =pickRandom([
                `They missed that I was running a game from the moment I walked in. People thought I was just getting by. I was watching every vote, every conversation, every shift. I was never along for the ride.`,
                `They read me as a number. I was never just a number. I had a plan every week and I worked it.`,
            ]);
        }

    } else if (questionKey === 'n3') {
        // "Which jury member did you read wrong?"
        // Always name the juror asking -- that is the specific, personal answer
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, honestly, I think I misread a few people in this room and you were one of them. I did not have the full picture.`,
                `${jfn}, you. I did not always know where you stood and it cost me.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, I am going to be straight with you. I misread you. I thought I knew where our relationship stood and I was wrong. You had a stronger read on this house than I gave you credit for and I should have paid closer attention to that.`,
                `${jfn}, you. I thought the connection we built gave me a clear picture of how you were playing. It did not. You were doing more than I saw and I respect that now.`,
            ]);
        } else if (isTactician) {
            text =pickRandom([
                `${jfn}, honestly, you. I had you placed in my read of the house and I placed you wrong. You made moves I did not account for and they affected my game in ways I only understood after the fact.`,
                `${jfn}, I got your game wrong. I thought I knew how you would vote in certain situations. I was off and that gap cost me.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, you. I thought I had a read on you and it was not accurate. You had more influence on what happened in that villa than I understood at the time.`,
                `I am going to be direct, ${jfn}. I misread you. I underestimated your game and that was a mistake I carried for longer than I should have.`,
            ]);
        }

    } else if (questionKey === 'n4') {
        // "What was your biggest weakness?"
        if (isPassiveFloater) {
            text =pickRandom([
                `My biggest weakness was probably playing it too safe. I did not always make the bold call when the game asked for it.`,
                `I overthought decisions. I had the right read and then second-guessed myself. That slowed me down.`,
            ]);
        } else if (isAlpha) {
            text =pickRandom([
                `My biggest weakness was the target that came with every comp win. After a while I knew people were gunning for me and I let that make me reactive instead of proactive. I should have got out ahead of it more.`,
                `The comp record put a giant target on my back. Managing that relationship pressure was harder than any challenge I won. I could have handled it better socially.`,
            ]);
        } else if (isWorkhorse) {
            text =pickRandom([
                `My biggest weakness was being on the block ${timesNom} times. Every time I was up there I was playing defense instead of offense. I never got comfortable enough to run the game the way I wanted to.`,
                `Surviving nominations takes energy. My weakness was that I spent so much time surviving that I did not always get to play the game I had planned.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `My biggest weakness was staying loyal to people longer than the game required. I knew when certain relationships had stopped serving my game and I waited anyway. That cost me votes I could have had.`,
                `I cared too much about not burning people. There were moments I needed to make a hard call and I softened it. That is the honest answer.`,
            ]);
        } else {
            text =pickRandom([
                `My biggest weakness was locking in my reads too early. I made decisions based on what I thought I knew and stopped checking. I paid for that more than once.`,
                `I got too comfortable in the middle of the season. There was a stretch where I thought I had it under control. That is when I was most exposed.`,
            ]);
        }

    } else if (questionKey === 'n5') {
        // "This jury is split on you -- what do you say to both groups?"
        if (isPassiveFloater) {
            text =pickRandom([
                `I just want everyone to vote for what they think is right. I played the game I knew how to play.`,
                `I am not going to tell anyone how to feel about my game. I played it and I will live with the result.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `To the people who respected my game: thank you for seeing it. To the people who do not: I hear you. The moves I made that hurt you were game moves. Not personal ones. I need you to separate those two things before you vote.`,
                `For the people who liked how I played: I hope I gave you something real to root for. For the people who did not: I never made a move outside the game. Every call had a reason. I am asking for a game vote, not a friendship vote.`,
            ]);
        } else if (isTactician || isAlpha) {
            text =pickRandom([
                `To the jury members who respect the game: I played it hard and I played it right. To the ones who do not: look at the results. I am sitting here. Every call I made contributed to that. Vote for the game, not the feelings.`,
                `To the people who respect strategy: I gave you a full season of it. To the people who are frustrated with me: every move I made that touched you had a game reason. I am asking you to weigh those separately tonight.`,
            ]);
        } else {
            text =pickRandom([
                `To the people on my side: thank you. I gave everything I had. To the people who are not: I hear you. I made calls that cost people their spot in this game. I am not asking you to be fine with that. I am asking you to vote for the player, not the moves.`,
            ]);
        }

    } else if (questionKey === 'p1') {
        // "Describe your game in one sentence."
        if (isAlpha) {
            text =pickRandom([
                `I won ${totalCompWins} competitions, kept myself safe when I needed to, and never gave this house the chance to come for me.`,
                `${hohWins} Head Hasbeen wins and ${povWins} vetoes -- I ran the front of this game from start to finish.`,
            ]);
        } else if (isWorkhorse) {
            text =pickRandom([
                `I was nominated ${timesNom} times and I am still sitting here because I refused to stop fighting.`,
                `I survived every attempt to send me home and I made it to the end on pure will.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `I built real relationships, used them when the game required it, and never lost sight of why I came here.`,
                `I connected with the right people at the right times and let those connections carry me to this seat.`,
            ]);
        } else if (isTactician) {
            text =pickRandom([
                `I came in with a plan, ran it all season, and never let the house flip me off my game.`,
                `I made calculated decisions every week and each one moved me one step closer to sitting here.`,
            ]);
        } else {
            text =pickRandom([
                `I stayed in the fight, read the room, and made the right calls when they mattered most.`,
                `I played patient, I picked my spots, and I did not panic when the game got hard.`,
            ]);
        }

    } else if (questionKey === 'p2') {
        // "How much of what we saw was the real you vs strategy?"
        if (isPassiveFloater) {
            text =pickRandom([
                `Most of it was real. Some of it was me trying to stay safe. I do not think those two things pull apart cleanly.`,
                `I was myself in there. I also knew I was playing a game. Both things were true at the same time.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, what you saw was real. The strategy was real too. I do not think those two things cancel each other out. I am a competitive person and I played like one. That is just who I am when I am fully in something.`,
                `The connections I built were genuine. Every conversation I had in that villa, I meant. The game gave them a different weight but it did not make them fake.`,
            ]);
        } else if (isTactician || isAlpha) {
            text =pickRandom([
                `About eighty percent of what you saw was genuinely me. The other twenty was the version of me that knew every conversation had a game dimension. I do not think that is dishonest. That is what competing looks like.`,
                `The real me plays to win. So what you saw was real. I do not have a separate game mode that is not me. This is who I am when I care about the outcome.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, what you saw was real. I did not put on a version of myself for that villa. I competed the way I always compete, which is everything I have.`,
                `There was not a game version and a real version. I came in as one person and that is who played this game.`,
            ]);
        }

    } else if (questionKey === 'p3') {
        // "What do you want me to know before I cast my vote?"
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, just that I tried my hardest. That is all I have.`,
                `I want you to know I gave everything in that villa. I hope that is enough.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, I want you to know that every person I worked with in that villa, I meant it. Every alliance, every conversation was real. I also came here to win and I never stopped doing both at the same time. I hope that is worth something tonight.`,
                `${jfn}, I respected your game the whole time I was in that villa. My ask is simple: vote for the person who showed up every day and gave you something real. That is me.`,
            ]);
        } else if (isAlpha) {
            text =pickRandom([
                `${jfn}, ${totalCompWins} competition wins. I never coasted. I never relied on anyone else to keep me safe. I earned every week I stayed here and I am asking you to recognize that.`,
                `${jfn}, I want you to know I played this game from a position of strength the whole way through. ${hohWins} Head Hasbeen wins. ${povWins} vetoes. That record is why I am here. Vote for that.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, I want you to know every move I made was thought through. Nothing I did was sloppy or careless. I gave this game everything and I would run it the same way again.`,
                `${jfn}, I came in here wanting to win and I played like it mattered every single week. Not everyone does that. I hope that counts when you vote.`,
            ]);
        }

    } else if (questionKey === 'h6') {
        // "How many promises did you actually keep?"
        if (isPassiveFloater) {
            text =pickRandom([
                `I kept the ones I could. Some of them I could not. That is the honest answer.`,
                `I tried to keep my word. The game made that harder as it went on.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, I kept more of them than people in this room probably believe right now. The ones I broke were broken because the game shifted, not because I never meant them. I do not make promises I know I cannot keep.`,
                `I kept the ones that mattered to the people I was actually with. The deals that fell apart were the ones where the other side stopped holding up their end first.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, I kept the promises that were still worth keeping when the time came. When the game changed I changed with it. That is not breaking your word. That is reading the room.`,
                `Every promise I made had a shelf life based on where the game was. I honored them when the conditions held. When the conditions changed I made new calls. That is how this game works.`,
            ]);
        }

    } else if (questionKey === 'h7') {
        // "I heard a lot of things about you in the jury house -- what do you think they were saying?"
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, I can guess. I know I was not everyone's favorite person in that villa. I am not going to pretend otherwise.`,
                `I imagine it was not all positive. I made moves that hurt people and those people are sitting in front of me.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, I think some people said I was too close to certain people. That I played favorites. And honestly, they are not wrong. I trusted the people I trusted and I do not regret that.`,
                `I think people said I was calculating behind a friendly face. I will own that. I cared about people and I also had a game plan. Both things were true.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, I think they said I played too hard and did not care enough about the people around me. I disagree with the second part. I cared. I just did not let that stop me.`,
                `I think they said I was cold when the game required it. Maybe. What I know is that I made my calls for game reasons and I am still standing here because of them.`,
            ]);
        }

    } else if (questionKey === 'h8') {
        // "You got me out. Did you owe me more than that?"
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, I think about that. I am not sure I handled it the right way.`,
                `Maybe I did. I do not have a clean answer to that right now.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, I have thought about that. What I owe you is honesty, and the honest answer is that I thought you were going to come for me before I had the chance to protect myself. That is why it happened. I am sorry it went that way.`,
                `${jfn}, I did not want it to end the way it did between us. But I came here to win and I could not let that change when the moment came. What I owe you is the truth and you are hearing it right now.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, what I owed you was a straight game call, not a personal one. That is exactly what you got. I am not going to pretend that makes it easier but it is the truth.`,
                `${jfn}, I played the game the way it asked to be played. What I owe you is honesty. Here it is: I made that call because keeping you would have cost me this seat. I would make it again.`,
            ]);
        }

    } else if (questionKey === 'h9') {
        // "There was a version where you played differently -- why did you choose this way?"
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, I am not sure I always had a choice. I reacted to what the game put in front of me.`,
                `I played the game I knew how to play. I do not know that a cleaner version would have gotten me here.`,
            ]);
        } else if (isTactician) {
            text =pickRandom([
                `${jfn}, I chose this way because the other version gets you eliminated. Playing nice and waiting your turn is a great way to spend three days in the jury house. I came here to win, not to be liked.`,
                `Every version of this game where I played softer ends with me sitting where you are sitting. I ran the numbers, I made the calls, and I am in this seat. That was the plan.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, the cleaner version of this game was available to me. I chose not to take it because I did not believe it would get me here. I was right. That is not a choice I regret.`,
                `I could have played a quieter game. I chose not to because I needed to control my path. A passive game means other people control it for you. I did not want that.`,
            ]);
        }

    } else if (questionKey === 'n6') {
        // "Walk me through the week you were closest to going home. What saved you?"
        if (isPassiveFloater) {
            text =pickRandom([
                `There was a week I genuinely thought it was over. I got lucky. I am not going to pretend otherwise.`,
                `The closest I came, I did not have a great answer. Things just broke my way.`,
            ]);
        } else if (isWorkhorse) {
            text =pickRandom([
                `${jfn}, with ${timesNom} nominations I have more than one answer to that question. The closest was when I had no veto, no allies, and nothing left but conversations. I worked every person in that house until I changed enough minds to stay. That is what saved me.`,
                `There were multiple weeks I should have gone home. The one that comes to mind, I was on the block with no backup plan. I sat down with every single person who had a vote and made my case one at a time. That is all I had.`,
            ]);
        } else if (isAlpha) {
            text =pickRandom([
                `The week I felt closest to going home I won the veto and took myself off. That is not luck. That is what I had been building toward all season.`,
                `There was a week the house wanted me out badly. I won the competition that week. That is the answer. I competed when I had to.`,
            ]);
        } else {
            text =pickRandom([
                `The week I came closest I had no comp protection and I knew the votes were against me. What saved me was a conversation I had with someone I had built real trust with. They went to bat for me. I would not be here without that.`,
                `I came closest the week I was nominated and the veto was not used. I called in every favor I had, repositioned two relationships that were shaky, and changed enough votes to stay. It was the hardest week I had in that villa.`,
            ]);
        }

    } else if (questionKey === 'n7') {
        // "Who did you play the best game against? Who gave you the most trouble?"
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, honestly, a lot of people in this room gave me trouble at different points. I do not think I played my best game against any one person.`,
                `I am not sure I played my best game against anyone specific. I was mostly trying to survive week to week.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, the person who gave me the most trouble was someone I was actually close to. When you care about someone in this game it complicates every call you make involving them. That is the hardest kind of game to play against.`,
                `The person I played my best game against is sitting in this jury. They pushed me to make sharper moves than I would have made otherwise and I am honestly grateful for that.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, the person who gave me the most trouble was whoever controlled the vote in the weeks I was vulnerable. I had to outthink that more than once and I did not always do it cleanly.`,
                `The person who pushed me hardest is in this room. They read the game well and I had to stay one step ahead of them the whole time. I think that pressure made me better.`,
            ]);
        }

    } else if (questionKey === 'n8') {
        // "If you had to vote for another finalist tonight, who and why?"
        if (isPassiveFloater) {
            text =pickRandom([
                `That is a hard question. I would probably go with whoever I thought played the cleanest game, even if it was not as visible as mine.`,
                `I do not have a strong answer to that. I came here to win and I have been focused on making my own case.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, if I am being honest, I would vote for whoever showed this jury the most of themselves. I think authenticity in this game is underrated. The person I respect most for that is on that stage with me and you can probably guess who.`,
                `If I had to vote for someone else it would be the person in this finale who I think played with the most integrity. I can respect that even if I am the one asking you to vote against it tonight.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, I would vote for whoever made the most game-defining decisions. Not the flashiest moves, the ones that actually changed the course of the season. One of the other finalists did that in a way I can respect.`,
                `If I had to vote for someone else I would vote for whoever I think played the game most deliberately. I know what my own game was. I have seen enough of theirs to say one of them played a game worth recognizing.`,
            ]);
        }

    } else if (questionKey === 'n9') {
        // "What would you do differently?"
        if (isPassiveFloater) {
            text =pickRandom([
                `I would play with more confidence earlier. I held back in moments where I should have moved.`,
                `I would trust my reads more and second-guess myself less. I knew the right call more often than I acted on it.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, I would manage one relationship differently. There was someone I let drift because the game got in the way and I think that cost me a vote I should have had. I would not let that happen again.`,
                `I would be more honest with one or two people earlier instead of waiting until the game forced my hand. The conversations I had late would have landed better if I had started them sooner.`,
            ]);
        } else if (isAlpha) {
            text =pickRandom([
                `${jfn}, I would use the comp wins to protect relationships instead of just my own position. I had the power to do things for people and I did not always use it that way. That cost me socially.`,
                `I would play the social game harder in the weeks I had power. When you win a lot of comps you can get lazy about the relationship work because you feel safe. I learned that is a mistake.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, I would make one specific move earlier that I waited too long to make. By the time I got there the damage was already done. I knew it needed to happen and I hesitated. I would not hesitate again.`,
                `I would pull the trigger on one or two decisions I dragged out. I was right about what needed to happen. I just did not do it fast enough. That is the one thing I would change.`,
            ]);
        }

    } else if (questionKey === 'n10') {
        // "When did you know you had a real shot at winning?"
        if (isPassiveFloater) {
            text =pickRandom([
                `Honestly, not until very recently. I was not sure I was going to make it this far for most of the season.`,
                `I am not sure I fully believed it until I was sitting here. I just kept surviving and at some point the math started to work.`,
            ]);
        } else if (isAlpha) {
            text =pickRandom([
                `${jfn}, when I won my second Head Hasbeen. At that point I knew I could compete my way through anything this game threw at me. The comp record gave me real belief.`,
                `When the wins started stacking up. There was a moment mid-season where I looked at my competition record and thought: nobody can take this from me if I keep doing this.`,
            ]);
        } else if (isWorkhorse) {
            text =pickRandom([
                `${jfn}, when I survived my third nomination. At that point I thought: if they have not gotten me out by now they are not going to. I stopped playing scared after that.`,
                `Every time I survived a nomination I started believing more. By the time I hit my third one I was not scared anymore. I knew how to get through.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, there was a specific week mid-season where I looked at the board, looked at my relationships, and realized I had built the right structure to go deep. That is when I started playing to win instead of playing to survive.`,
                `When the alliance I built held through a week where it had every reason to fall apart. That was the moment I knew the game was moving the way I needed it to move.`,
            ]);
        }

    } else if (questionKey === 'p4') {
        // "What move does the jury not fully know about or give you credit for?"
        if (isPassiveFloater) {
            text =pickRandom([
                `There were conversations happening that nobody saw. I was working things behind the scenes that never made it to the surface. I am not sure I got credit for any of it.`,
                `${jfn}, most of my game happened in one-on-one conversations that no one else was in the room for. That is where I actually played.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, the move nobody saw was the week I kept a specific alliance from imploding. Two people were about to turn on each other and it would have cost me both of them. I sat down separately with each of them and held it together for two more weeks. Nobody talked about that move but it changed everything.`,
                `The thing I do not think this jury knows is how many votes I managed from outside the room. I was not just voting. I was shaping who other people voted for, and that happened in conversations no one else was in.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, there was a week I identified a threat before anyone else did and spent three days quietly positioning myself to be safe when that threat materialized. When it finally happened it looked like I got lucky. I did not get lucky. I built that.`,
                `The move I do not get credit for is holding back when I had the power to act and choosing to wait one more week until the timing was right. Nobody praises patience in this game but it is what kept me from making an early move that would have blown up my whole game.`,
            ]);
        }

    } else if (questionKey === 'p5') {
        // "Tell me the moment you are most proud of."
        if (isAlpha) {
            text =pickRandom([
                `${jfn}, the Head Hasbeen win that I knew I needed most. Not the first one, the one where the house had been building against me for two weeks. I won it when I had to and it changed the whole season.`,
                `The veto win that took me off the block. Not because it saved me, because I won it under pressure when everyone expected me to go home. That is the moment I am most proud of.`,
            ]);
        } else if (isWorkhorse) {
            text =pickRandom([
                `${jfn}, surviving my third nomination. I had nothing going for me that week except the conversations I had. I changed enough minds to stay and I did it without any comp protection. That is the moment.`,
                `The week I talked my way off the eviction list without winning anything. I was on the block, no veto, no backup, and I stayed. That is the moment I am most proud of.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, the moment I am most proud of is holding an alliance together through a week where everyone in it had a reason to blow it up. I talked to each person, I addressed each concern, and I kept it intact. That took more work than anything else I did in that villa.`,
                `The moment I navigated a very complicated week where three different people all thought they had a private deal with me and I managed to come out the other side without burning any of them. That took every social skill I have.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, the week I turned a vote that was going against me without anyone knowing I had done it. I identified the problem, found the right conversation, and flipped the result. Nobody knew what happened. That is the kind of game I played and I am proud of it.`,
                `The moment I am most proud of is when I made the call everyone else in the house was afraid to make. It cost me something but it was the right move and I knew it at the time. That kind of clarity is hard to come by in this game.`,
            ]);
        }

    } else if (questionKey === 'p6') {
        // "Does the jury know the full picture? What are they missing?"
        if (isPassiveFloater) {
            text =pickRandom([
                `${jfn}, I think they probably have a pretty good picture. I am not sure what I kept hidden was all that impressive.`,
                `Honestly, probably not everything. But I am not sure the things they missed would change the vote.`,
            ]);
        } else if (isSweetheart) {
            text =pickRandom([
                `${jfn}, what they are missing is the amount of work that happened in private. The conversations that never made it into the group. The times I talked someone down from a decision that would have hurt people I cared about. That is the part that is hardest to see from the outside.`,
                `${jfn}, the full picture is how many things I absorbed quietly that could have blown up into bigger conflicts. I kept a lot of drama from happening that no one knew about. That is relationship work and it is real work.`,
            ]);
        } else {
            text =pickRandom([
                `${jfn}, what the jury is missing is the amount of advance planning that went into the moves they saw. Nothing I did was reactive. Every big moment in this game had three or four moves of groundwork behind it that nobody was watching. That is what I want them to know.`,
                `${jfn}, what they do not fully see is how long I was thinking ahead. By the time a move landed I had been working it for weeks. The jury saw the result. They did not see the setup. That setup is the real game.`,
            ]);
        }

    } else {
        text = `I gave this game everything I had and I stand by every call I made.`;
    }

    return { juryImpact, text };
}

function jurySpecificAnswer(gameState: GameState, juror: Houseguest, finalist: Houseguest, questionKey: string, resume: JuryResume) {
    const jfn = juror.preferredName(gameState);
    const mk = (a: string[]) => a[Math.floor(Math.random() * a.length)];
    const ev = resume.evictedJurors[0];
    const al = resume.alliances.find(a => a.name) || resume.alliances[0];
    const tw = resume.twists[0];
    // The finalist is speaking directly TO `juror` -- if the person a headline fact is
    // about is that same juror, say "you" instead of naming them in third person while
    // looking right at them ("I sent Dayoung home" said to Dayoung's face reads broken).
    const nameOrYou = (person: Houseguest) => person.id === juror.id ? 'you' : person.preferredName(gameState);

    // Real, specific headline accomplishments (full sentences, each starts with "I").
    const headlines = [];
    if (ev) headlines.push(ev.asHoH
        ? `I won Head Hasbeen and sent ${nameOrYou(ev.juror)} home in cycle ${ev.week}`
        : `I cast the vote that sent ${nameOrYou(ev.juror)} home in cycle ${ev.week}`);
    if (tw) headlines.push(tw.text);
    if (al && al.ranHouse && al.name) headlines.push(`${listNames([...al.partners, "I"])} built ${al.name} and we ran that house`);
    if (resume.nominatedJurors[0]) headlines.push(`I put ${nameOrYou(resume.nominatedJurors[0].juror)} on the block in cycle ${resume.nominatedJurors[0].week}`);
    if (resume.compWins >= 2) headlines.push(`I won ${resume.compWins} competitions when my game was on the line`);
    if (resume.duelWins >= 1) headlines.push(`I lost a vote and won my way back into this game at the duel`);
    if (!headlines.length && resume.timesNom >= 1) headlines.push(`I was nominated ${resume.timesNom} time${resume.timesNom === 1 ? '' : 's'} and survived every single one`);
    if (!headlines.length) return null; // no real history -> let the legacy pool handle it
    const headline = headlines[0];
    const second = headlines[1] || null;

    // Closest to going home: cite a real week the finalist sat on the block and survived.
    if (questionKey === 'n6') {
        let s: { week: number, wonVeto?: boolean, other: string | null } | null = null;
        for (const [i, ep] of gameState.information.entries()) {
            if (!ep || !ep.evictInfo) continue;

            // Check if the finalist was nominated in this episode (initial or post-veto)
            const noms = ep.nomInfo?.flatMap(n => n.nominated) || [];
            const wasNominated = noms.some((n: Houseguest) => (n?.id ?? n) === finalist.id);
            if (!wasNominated) continue;

            const evs = ep.evictInfo;
            // Skip if the finalist was actually evicted here (e.g. won a battle back later)
            if (evs.some(e => e.evicted?.some(hg => hg?.id === finalist.id))) continue;

            // Find the other houseguest who was evicted instead of the finalist
            const other = evs.flatMap(ev => ev.evicted || []).find(e => e && e.id !== finalist.id);
            s = {
                week: _hhWeekOf(gameState, i),
                wonVeto: ep.vetoInfo?.some(v => v.pov?.id === finalist.id),
                other: other ? nameOrYou(other) : null
            };
        }
        if (s && s.wonVeto) return `${jfn}, cycle ${s.week}. I was on the block and the votes were not there for me, so I went and won the veto and took myself off. I do not leave my fate in other people's hands when I can grab it myself.`;
        if (s && s.other) return `${jfn}, cycle ${s.week} was the closest I came. I was sitting on that block next to ${s.other}, and I spent the whole week making sure the house sent them home instead of me. It worked.`;
        if (s) return `${jfn}, cycle ${s.week}. I was on the block and I had to scramble. I worked every vote in that house until the numbers swung back to me.`;
        return `${jfn}, honestly my name was never the easy answer in that house, and that was by design. ${headline}, and games like that do not leave you exposed.`;
    }

    // A move you do not get credit for: a quieter but specific play.
    if (questionKey === 'p4') {
        if (al && al.name) return `${jfn}, the move nobody credits is ${al.name}. ${listNames([...al.partners, "I"])} ran that together, and I was the one holding it steady the week it nearly cracked. People saw the comps. They did not see that.`;
        if (ev) return `${jfn}, everybody remembers the loud moves, but the one I am proud of is ${ev.asHoH ? `taking out ${nameOrYou(ev.juror)} in cycle ${ev.week}` : `getting ${nameOrYou(ev.juror)} out in cycle ${ev.week}`}. I set that up quietly weeks before it landed.`;
        if (tw) return `${jfn}, here is one the jury slept on. ${tw.text}. That was not luck. That was me seeing it before anyone else did.`;
        return `${jfn}, the quiet work is what nobody credits. I was managing votes and relationships every week so my name never came up. That is a move too.`;
    }

    // When did you know you had a shot?
    if (questionKey === 'n10') {
        if (ev) return `${jfn}, the moment I knew was cycle ${ev.week}. ${ev.asHoH ? `I won Head Hasbeen and sent ${nameOrYou(ev.juror)} packing` : `I helped send ${nameOrYou(ev.juror)} out the door`}, and after that I knew I could steer this thing, not just survive it.`;
        if (resume.compWins >= 1) return `${jfn}, the first comp I won this season, that is when it clicked that I could win the whole thing and not just hang around.`;
        return `${jfn}, the first week the house turned on somebody other than me when I was sure my name was coming up, that is when I knew I had something real here.`;
    }

    // Weakness / what would you change?
    if (questionKey === 'n4' || questionKey === 'n9') {
        if (resume.compWins <= 1 && resume.timesNom >= 2) return `${jfn}, my weakness was the comp record. I sat on the block ${resume.timesNom} times because I could not win my way to safety, so I had to win it with my mouth and my relationships instead. I would tighten up the physical game.`;
        if (resume.timesNom === 0) return `${jfn}, if I am honest, I played a touch safe early. I was never nominated, but there were weeks I could have made a bigger move and took the comfortable road instead.`;
        return `${jfn}, I would trust one or two people a little less than I did. Loyalty got me to this seat, but it nearly cost me more than once.`;
    }

    // Who gave you the most trouble?
    if (questionKey === 'n7' && resume.bitterestJuror && resume.bitterestJuror.id !== juror.id) {
        return `${jfn}, ${resume.bitterestJuror.preferredName(gameState)} gave me the most trouble, no question. We were never going to work together, so I had to play around them all game. ${headline}, and a lot of that was staying a step ahead of people like them.`;
    }

    // If you had to vote for another finalist?
    if (questionKey === 'n8') {
        const others = nonEvictedHouseguests(gameState).filter(f => f.id !== finalist.id);
        if (others[0]) return `${jfn}, if you put a gun to my head, ${others[0].preferredName(gameState)}. But I am not here to make their case. ${headline}. That is why it should be me.`;
    }

    // Hostile questions: own a specific move, do not back down.
    if (questionKey && questionKey[0] === 'h') {
        return pickRandom([
            `${jfn}, I am not going to pretend I played a soft game. ${headline}. I own that. You can hate how I played, but you cannot tell me it did not work.`,
            `${jfn}, you want me to apologize and I am not going to. ${headline}, and if I had to do it again I would not change a thing. That is how you win this game.`,
        ]);
    }

    // Default (proud moment / describe your game / your case / what they missed, etc.)
    return pickRandom([
        `${jfn}, my proudest moment is easy. ${headline}.${second ? ` And ${second}.` : ''} That is the game that got me to this seat.`,
        `${jfn}, here is my whole case in one breath. ${headline}.${second ? ` ${second}.` : ''} I am not asking you to like it, just to respect that it worked.`,
        `${jfn}, people underestimated me all season. ${headline}.${second ? ` ${second}.` : ''} That is not luck and that is not floating. That is a winner's game.`,
    ]);
}