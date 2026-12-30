import { PARAMS } from './params';
import { issueRound } from './captable';
import { newGame } from './company';
import { applyMonth } from './economics';
import { EVENTS, EVENT_BY_ID, applyEventChoice } from './events';
import { computeSheets } from './fundraise';
import { MOVES, MOVE_IDS } from './moves';
import { pickWeighted, rng } from './rng';
import { finalize } from './score';
import type { Decision, GameState, MoveId, Turn } from './state';
import { bumpMorale, clone, usd } from './util';

const P = PARAMS;

/** Everything the player sees at the start of a month. Pure: the same state
 * always gives the same turn. */
export function beginTurn(s: GameState): Turn {
  if (s.over) throw new Error('Game is over');
  const turn: Turn = { month: s.month, offers: [] };

  if (s.round && s.round.closeMonth === s.month) {
    const res = computeSheets(s);
    turn.sheets = res.sheets;
    turn.vcFeedback = res.feedback;
    turn.stageName = res.stageName;
  }

  const er = rng(s.seed, 'events', s.month);
  if (er() < P.events.chancePerMonth) {
    const pool = EVENTS.filter((e) => (s.eventFires[e.id] ?? 0) < P.events.maxFiresPerEvent && e.eligible(s));
    const ev = pickWeighted(er, pool, (e) => e.weight);
    if (ev) turn.event = { id: ev.id, title: ev.title, text: ev.text, choices: ev.B ? { A: ev.A.label, B: ev.B.label } : undefined };
  }

  const or = rng(s.seed, 'offers', s.month);
  const eligible = MOVE_IDS.filter((id) => MOVES[id].eligible(s));
  const offers: MoveId[] = [];
  if (eligible.includes('pitch')) offers.push('pitch');
  const rest = eligible.filter((id) => id !== 'pitch');
  while (offers.length < P.moves.offersPerMonth && rest.length > 0) {
    const i = Math.floor(or() * rest.length);
    offers.push(rest.splice(i, 1)[0]);
  }
  turn.offers = offers;
  return turn;
}

export class IllegalDecision extends Error {}

function check(cond: boolean, msg: string) {
  if (!cond) throw new IllegalDecision(msg);
}

/** Play one month. Throws IllegalDecision when the decision does not fit the turn. */
export function resolve(prev: GameState, d: Decision, turn: Turn = beginTurn(prev)): GameState {
  check(!prev.over, 'Game is over');
  check(Array.isArray(d.moves), 'moves must be a list');
  check(d.moves.length <= P.moves.picksPerMonth, 'Too many moves');
  check(new Set(d.moves).size === d.moves.length, 'Duplicate move');
  for (const m of d.moves) check(turn.offers.includes(m), `Move ${m} was not on offer`);

  const s = clone(prev);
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
      s.captable = issueRound(s.captable, sh.raise, sh.pre, sh.poolTopUp ? P.fundraise.poolTarget : null,
        { id: `round${roundNo}`, name: `${P.fundraise.stages[sh.stage].name} (${sh.investor})` },
        { invested: sh.raise, multiple: sh.prefMultiple, participating: sh.participating, round: roundNo });
      s.raisedThisMonth += sh.raise;
      s.roundsRaised += 1;
      s.stagesRaised.push(P.fundraise.stages[sh.stage].name);
      bumpMorale(s, P.morale.raise);
      s.log.push(`Raised ${usd(sh.raise)} at ${usd(sh.pre)} pre-money from ${sh.investor}`);
    } else if (n === 0) {
      s.failedRaises += 1;
      s.cooldownUntil = t + P.fundraise.cooldownMonths;
      bumpMorale(s, P.morale.failedRaise);
      s.log.push('The round failed. Investors will remember.');
    } else {
      s.cooldownUntil = t + P.fundraise.cooldownMonths;
      s.log.push('Walked away from every term sheet');
    }
    s.round = undefined;
  } else {
    check(d.sheet === undefined || d.sheet === -1, 'No term sheets this month');
  }

  // 2. The event.
  if (turn.event) {
    const ev = EVENT_BY_ID[turn.event.id];
    s.eventFires[ev.id] = (s.eventFires[ev.id] ?? 0) + 1;
    if (ev.B) check(d.event === 'A' || d.event === 'B', 'This event needs a choice');
    s.log.push(`Event: ${ev.title}`);
    applyEventChoice(s, ev, d.event);
    if (s.over) return finalizeState(s);
  }

  // 3. A delayed compliance fine.
  if (s.complianceDelayed && rng(s.seed, 'fine', t)() < 0.2) {
    s.complianceDelayed = false;
    s.oneOffs += 40_000;
    s.log.push('Fined $40k for missing the compliance rule');
  }

  // 4. Someone quits when morale is very low.
  if (s.morale < P.morale.quitThreshold && s.hires.length > 0 && rng(s.seed, 'morale', t)() < P.morale.quitChance) {
    const h = s.hires.pop()!;
    if (h.role === 'marketer') s.cacBase = s.cacBase / P.moves.marketerCacMult;
    s.log.push(`${h.role === 'rep' ? 'A sales rep' : h.role === 'engineer' ? 'An engineer' : 'A marketer'} quit. Morale was too low.`);
  }

  // 5. The player's moves.
  for (const m of d.moves) {
    if (MOVES[m].eligible(s)) MOVES[m].apply(s);
    else s.log.push(`${MOVES[m].name} was no longer possible`);
  }

  // 5. Deals that resolve this month.
  const dr = rng(s.seed, 'deal', t);
  for (const x of s.scheduled.filter((y) => y.month === t && (y.kind === 'enterpriseRoll' || y.kind === 'pilotRoll'))) {
    const won = dr() < x.value;
    const mult = x.kind === 'enterpriseRoll' ? P.moves.enterpriseArpuMult : 10;
    if (won) {
      s.enterpriseMrr += Math.round(s.arpu * mult);
      s.log.push(`${x.source} won: a ${usd(s.arpu * mult)} per month customer`);
    } else {
      s.log.push(`${x.source} fell through`);
    }
  }

  // 6. The month itself.
  const eps = (rng(s.seed, 'noise', t)() * 2 - 1) * P.growth.noise;
  applyMonth(s, eps);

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

function finalizeState(s: GameState): GameState {
  const r = finalize(s);
  s.outcome = r.outcome;
  s.exitValue = r.exitValue;
  return s;
}

export interface PlayedGame {
  states: GameState[]; // states[0] is the start, states[i] is after decision i-1
  turns: Turn[];
  final: GameState;
}

/** Replay a full decision list from the seed. Throws IllegalDecision on a bad list. */
export function playGame(seed: string, decisions: Decision[], start?: GameState): PlayedGame {
  let s = start ?? newGameFor(seed);
  const states = [s];
  const turns: Turn[] = [];
  for (const d of decisions) {
    if (s.over) throw new IllegalDecision('Decisions after the game ended');
    const turn = beginTurn(s);
    turns.push(turn);
    s = resolve(s, d, turn);
    states.push(s);
  }
  return { states, turns, final: s };
}

const newGameFor = (seed: string) => newGame(seed);
