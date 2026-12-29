"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IllegalDecision = void 0;
exports.beginTurn = beginTurn;
exports.resolve = resolve;
exports.playGame = playGame;
const params_1 = require("./params");
const captable_1 = require("./captable");
const company_1 = require("./company");
const economics_1 = require("./economics");
const events_1 = require("./events");
const fundraise_1 = require("./fundraise");
const moves_1 = require("./moves");
const rng_1 = require("./rng");
const score_1 = require("./score");
const util_1 = require("./util");
const P = params_1.PARAMS;
/** Everything the player sees at the start of a month. Pure: the same state
 * always gives the same turn. */
function beginTurn(s) {
    if (s.over)
        throw new Error('Game is over');
    const turn = { month: s.month, offers: [] };
    if (s.round && s.round.closeMonth === s.month) {
        const res = (0, fundraise_1.computeSheets)(s);
        turn.sheets = res.sheets;
        turn.vcFeedback = res.feedback;
        turn.stageName = res.stageName;
    }
    const er = (0, rng_1.rng)(s.seed, 'events', s.month);
    if (er() < P.events.chancePerMonth) {
        const pool = events_1.EVENTS.filter((e) => (s.eventFires[e.id] ?? 0) < P.events.maxFiresPerEvent && e.eligible(s));
        const ev = (0, rng_1.pickWeighted)(er, pool, (e) => e.weight);
        if (ev)
            turn.event = { id: ev.id, title: ev.title, text: ev.text, choices: ev.B ? { A: ev.A.label, B: ev.B.label } : undefined };
    }
    const or = (0, rng_1.rng)(s.seed, 'offers', s.month);
    const eligible = moves_1.MOVE_IDS.filter((id) => moves_1.MOVES[id].eligible(s));
    const offers = [];
    if (eligible.includes('pitch'))
        offers.push('pitch');
    const rest = eligible.filter((id) => id !== 'pitch');
    while (offers.length < P.moves.offersPerMonth && rest.length > 0) {
        const i = Math.floor(or() * rest.length);
        offers.push(rest.splice(i, 1)[0]);
    }
    turn.offers = offers;
    return turn;
}
class IllegalDecision extends Error {
}
exports.IllegalDecision = IllegalDecision;
function check(cond, msg) {
    if (!cond)
        throw new IllegalDecision(msg);
}
/** Play one month. Throws IllegalDecision when the decision does not fit the turn. */
function resolve(prev, d, turn = beginTurn(prev)) {
    check(!prev.over, 'Game is over');
    check(Array.isArray(d.moves), 'moves must be a list');
    check(d.moves.length <= P.moves.picksPerMonth, 'Too many moves');
    check(new Set(d.moves).size === d.moves.length, 'Duplicate move');
    for (const m of d.moves)
        check(turn.offers.includes(m), `Move ${m} was not on offer`);
    const s = (0, util_1.clone)(prev);
    s.log = [];
    const t = s.month;
    // 1. Term sheets, if a round closes this month.
    if (turn.sheets) {
        const n = turn.sheets.length;
        const pick = d.sheet ?? -1;
        check(Number.isInteger(pick) && pick >= -1 && pick < n, 'Bad term sheet choice');
        if (pick >= 0) {
            const sh = turn.sheets[pick];
            const roundNo = s.roundsRaised + 1;
            s.captable = (0, captable_1.issueRound)(s.captable, sh.raise, sh.pre, sh.poolTopUp ? P.fundraise.poolTarget : null, { id: `round${roundNo}`, name: `${P.fundraise.stages[sh.stage].name} (${sh.investor})` }, { invested: sh.raise, multiple: sh.prefMultiple, participating: sh.participating, round: roundNo });
            s.raisedThisMonth += sh.raise;
            s.roundsRaised += 1;
            s.stagesRaised.push(P.fundraise.stages[sh.stage].name);
            s.log.push(`Raised ${(0, util_1.usd)(sh.raise)} at ${(0, util_1.usd)(sh.pre)} pre-money from ${sh.investor}`);
        }
        else if (n === 0) {
            s.failedRaises += 1;
            s.cooldownUntil = t + P.fundraise.cooldownMonths;
            s.log.push('The round failed. Investors will remember.');
        }
        else {
            s.cooldownUntil = t + P.fundraise.cooldownMonths;
            s.log.push('Walked away from every term sheet');
        }
        s.round = undefined;
    }
    else {
        check(d.sheet === undefined || d.sheet === -1, 'No term sheets this month');
    }
    // 2. The event.
    if (turn.event) {
        const ev = events_1.EVENT_BY_ID[turn.event.id];
        s.eventFires[ev.id] = (s.eventFires[ev.id] ?? 0) + 1;
        if (ev.B)
            check(d.event === 'A' || d.event === 'B', 'This event needs a choice');
        s.log.push(`Event: ${ev.title}`);
        (0, events_1.applyEventChoice)(s, ev, d.event);
        if (s.over)
            return finalizeState(s);
    }
    // 3. A delayed compliance fine.
    if (s.complianceDelayed && (0, rng_1.rng)(s.seed, 'fine', t)() < 0.2) {
        s.complianceDelayed = false;
        s.oneOffs += 40_000;
        s.log.push('Fined $40k for missing the compliance rule');
    }
    // 4. The player's moves.
    for (const m of d.moves) {
        if (moves_1.MOVES[m].eligible(s))
            moves_1.MOVES[m].apply(s);
        else
            s.log.push(`${moves_1.MOVES[m].name} was no longer possible`);
    }
    // 5. Deals that resolve this month.
    const dr = (0, rng_1.rng)(s.seed, 'deal', t);
    for (const x of s.scheduled.filter((y) => y.month === t && (y.kind === 'enterpriseRoll' || y.kind === 'pilotRoll'))) {
        const won = dr() < x.value;
        const mult = x.kind === 'enterpriseRoll' ? P.moves.enterpriseArpuMult : 10;
        if (won) {
            s.enterpriseMrr += Math.round(s.arpu * mult);
            s.log.push(`${x.source} won: a ${(0, util_1.usd)(s.arpu * mult)} per month customer`);
        }
        else {
            s.log.push(`${x.source} fell through`);
        }
    }
    // 6. The month itself.
    const eps = ((0, rng_1.rng)(s.seed, 'noise', t)() * 2 - 1) * P.growth.noise;
    (0, economics_1.applyMonth)(s, eps);
    s.effects = s.effects.filter((e) => e.until > t);
    s.scheduled = s.scheduled.filter((x) => x.month > t);
    s.prepaid = s.prepaid.filter((c) => c.until > t);
    if (s.cash < 0) {
        s.over = true;
        s.outcome = 'dead';
        s.log.push(`Out of cash in month ${t}`);
        return finalizeState(s);
    }
    s.month = t + 1;
    if (s.month > P.months) {
        s.over = true;
        return finalizeState(s);
    }
    return s;
}
function finalizeState(s) {
    const r = (0, score_1.finalize)(s);
    s.outcome = r.outcome;
    s.exitValue = r.exitValue;
    return s;
}
/** Replay a full decision list from the seed. Throws IllegalDecision on a bad list. */
function playGame(seed, decisions, start) {
    let s = start ?? newGameFor(seed);
    const states = [s];
    const turns = [];
    for (const d of decisions) {
        if (s.over)
            throw new IllegalDecision('Decisions after the game ended');
        const turn = beginTurn(s);
        turns.push(turn);
        s = resolve(s, d, turn);
        states.push(s);
    }
    return { states, turns, final: s };
}
const newGameFor = (seed) => (0, company_1.newGame)(seed);
