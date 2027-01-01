import { PARAMS } from './params';
import { issueRound } from './captable';
import { newGame } from './company';
import { applyMonth } from './economics';
import { EVENTS, EVENT_BY_ID, applyEventChoice } from './events';
import { computeRound, sheetsFor } from './fundraise';
import { DEFAULT_CONFIG, ERAS, MODES, type GameConfig } from './config';
import { mrrOf } from './economics';
import { rivalPolicy } from './rival';
import { MOVES, MOVE_IDS } from './moves';
import { pickOne, pickWeighted, rng } from './rng';
import { finalize } from './score';
import { gameMonths } from './level-ids';
import type { Decision, GameState, MoveId, Turn } from './state';
import { bumpMorale, clamp, clone, usd } from './util';

/** Events that only help. Easy mode's calm first months draw only these. */
export const GOOD_EVENTS = new Set(['viral_week', 'press_feature', 'hot_market', 'hiring_cools', 'referral_wave', 'big_logo_pilot', 'discount_returns', 'hype_conference']);

interface Shock { title: string; apply: (s: GameState) => void }
/** Hard mode's unannounced shocks: no choice, no warning. */
export const SHOCKS: Shock[] = [
  { title: 'A surprise tax bill: $20k', apply: (s) => { s.oneOffs += 20_000; } },
  { title: 'Your biggest customer left without notice', apply: (s) => { s.customers = Math.max(0, Math.round(s.customers * 0.9)); } },
  { title: 'An outage cost you trust: quality -6', apply: (s) => { s.quality = Math.max(0, s.quality - 6); } },
  { title: 'Legal fees for a contract dispute: $15k', apply: (s) => { s.oneOffs += 15_000; } },
  { title: 'Burnout across the team: morale -10', apply: (s) => { bumpMorale(s, -10); } },
];

const P = PARAMS;

/** Everything the player sees at the start of a month. Pure: the same state
 * always gives the same turn. */
export function beginTurn(s: GameState): Turn {
  if (s.over) throw new Error('Game is over');
  const turn: Turn = { month: s.month, offers: [] };

  const mode = MODES[s.config.mode];
  if (s.round && s.round.closeMonth === s.month) {
    const round = computeRound(s);
    turn.round = round;
    turn.sheets = sheetsFor(s, round);
    turn.vcFeedback = round.feedback;
    turn.stageName = round.stageName;
  }

  const er = rng(s.seed, 'events', s.month);
  if (er() < mode.eventChance) {
    const calm = s.month <= mode.calmMonths;
    const pool = EVENTS.filter((e) => (s.eventFires[e.id] ?? 0) < P.events.maxFiresPerEvent && e.eligible(s) && (!calm || GOOD_EVENTS.has(e.id)));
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

  const X = P.exits;
  const mrr = mrrOf(s);
  if (s.month >= X.fromMonth && (s.month - X.fromMonth) % X.every === 0 && mrr >= X.minMrr) {
    const xr = rng(s.seed, 'exit', s.month);
    const multiple = Math.round((X.multipleMin + xr() * (X.multipleMax - X.multipleMin)) * ERAS[s.config.era].exitMult * 10) / 10;
    turn.exitOffer = { buyer: pickOne(xr, [...X.buyers]), multiple, value: Math.round(mrr * 12 * multiple) };
  }
  if (s.board && s.board.deadline === s.month) turn.boardMeeting = true;
  return turn;
}

/** The chance the board approves a big move, or 1 with no board. */
export function voteChance(s: GameState, m: MoveId): number {
  if (!s.board || !(P.board.bigMoves as readonly string[]).includes(m)) return 1;
  return clamp(s.board.confidence / 100, P.board.voteMin, P.board.voteMax);
}

export const ASK_MIN_MULT = 1;
export const ASK_MAX_MULT = 60;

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
  if (d.ask !== undefined) {
    check(!!turn.round && turn.round.vcs.length > 0, 'No valuation to ask for this month');
    check(Number.isFinite(d.ask) && d.ask >= turn.round!.arr * ASK_MIN_MULT && d.ask <= turn.round!.arr * ASK_MAX_MULT, 'Ask out of range');
  }
  check(d.exit === undefined || d.exit === false || !!turn.exitOffer, 'No exit offer this month');
  const sheets = turn.round && d.ask !== undefined ? sheetsFor(s, turn.round, Math.round(d.ask)) : turn.sheets;
  if (sheets) {
    const n = sheets.length;
    const pick = d.sheet ?? -1;
    check(Number.isInteger(pick) && pick >= -1 && pick < n, 'Bad term sheet choice');
    if (pick >= 0) {
      const sh = sheets[pick];
      const roundNo = s.roundsRaised + 1;
      s.captable = issueRound(s.captable, sh.raise, sh.pre, sh.poolTopUp ? P.fundraise.poolTarget : null,
        { id: `round${roundNo}`, name: `${P.fundraise.stages[sh.stage].name} (${sh.investor})` },
        { invested: sh.raise, multiple: sh.prefMultiple, participating: sh.participating, round: roundNo });
      s.raisedThisMonth += sh.raise;
      s.roundsRaised += 1;
      s.stagesRaised.push(P.fundraise.stages[sh.stage].name);
      bumpMorale(s, P.morale.raise);
      s.log.push(`Raised ${usd(sh.raise)} at ${usd(sh.pre)} pre-money from ${sh.investor}`);
      s.vcMemory[sh.investor] = (s.vcMemory[sh.investor] ?? 0) + 1;
      const strikes = s.board?.strikes ?? 0;
      s.board = { target: Math.round(mrrOf(s) * P.board.targetGrowth), deadline: t + P.board.meetingEvery, strikes, confidence: P.board.startConfidence };
      s.log.push(`${sh.investor} joined your board. They want ${usd(s.board.target)} MRR by month ${s.board.deadline}.`);
    } else if (n === 0 && turn.round && turn.round.vcs.length > 0) {
      s.cooldownUntil = t + P.fundraise.cooldownMonths;
      bumpMorale(s, -4);
      s.log.push('You asked too much. Every interested VC walked.');
      for (const v of turn.round.vcs) s.vcMemory[v.investor] = (s.vcMemory[v.investor] ?? 0) - 1;
    } else if (n === 0) {
      s.failedRaises += 1;
      s.cooldownUntil = t + P.fundraise.cooldownMonths;
      bumpMorale(s, P.morale.failedRaise);
      s.log.push('The round failed. Investors will remember.');
    } else {
      s.cooldownUntil = t + P.fundraise.cooldownMonths;
      s.log.push('Walked away from every term sheet');
      for (const sh of sheets) s.vcMemory[sh.investor] = (s.vcMemory[sh.investor] ?? 0) - 1;
    }
    s.round = undefined;
  } else {
    check(d.sheet === undefined || d.sheet === -1, 'No term sheets this month');
  }

  // 1b. Exit offer.
  if (d.exit && turn.exitOffer) {
    s.over = true;
    s.outcome = 'acquired';
    s.exitValue = turn.exitOffer.value;
    s.log.push(`Sold to ${turn.exitOffer.buyer} for ${usd(turn.exitOffer.value)} (${turn.exitOffer.multiple}x ARR)`);
    return finalizeState(s);
  }

  // 1c. Board meeting.
  if (turn.boardMeeting && s.board) {
    const b = s.board;
    const mrr = mrrOf(s);
    if (mrr >= b.target) {
      b.confidence = clamp(b.confidence + P.board.hitTarget, 0, 100);
      s.log.push(`Board meeting: you hit the ${usd(b.target)} MRR target. Confidence is up.`);
    } else {
      b.strikes += 1;
      b.confidence = clamp(b.confidence + P.board.missTarget, 0, 100);
      s.log.push(`Board meeting: you missed the ${usd(b.target)} MRR target. Strike ${b.strikes} of ${P.board.strikesToFire}.`);
      if (b.strikes >= P.board.strikesToFire) {
        s.over = true;
        s.outcome = 'fired';
        s.log.push('The board fired you as CEO. You keep your shares.');
        return finalizeState(s);
      }
    }
    b.target = Math.round(Math.max(mrr, b.target) * P.board.targetGrowth);
    b.deadline = t + P.board.meetingEvery;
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
  const br = rng(s.seed, 'board', t);
  for (const m of d.moves) {
    if (!MOVES[m].eligible(s)) { s.log.push(`${MOVES[m].name} was no longer possible`); continue; }
    const chance = voteChance(s, m);
    if (chance < 1) {
      if (br() >= chance) {
        s.board!.confidence = clamp(s.board!.confidence - 5, 0, 100);
        s.log.push(`The board voted no on ${MOVES[m].name}`);
        continue;
      }
      s.log.push(`The board voted yes on ${MOVES[m].name}`);
    }
    MOVES[m].apply(s);
  }

  // 5b. Hard mode: shocks with no warning.
  const shockChance = MODES[s.config.mode].shockChance;
  if (shockChance > 0) {
    const sr = rng(s.seed, 'shock', t);
    if (sr() < shockChance) {
      const sh = pickOne(sr, SHOCKS);
      sh.apply(s);
      s.log.push(`Shock: ${sh.title}`);
    }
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

  // A company that stops growing loses its best people.
  const G6 = P.stagnation;
  if (t >= G6.fromMonth && (t - G6.fromMonth) % G6.every === 0 && s.history.length > G6.every) {
    const then = s.history[s.history.length - 1 - G6.every].mrr;
    const now = s.history[s.history.length - 1].mrr;
    if (then > 0 && now / then < G6.minGrowth) {
      s.stagnationStrikes += 1;
      s.morale = clamp(s.morale + G6.morale, 0, 100);
      s.quality = Math.max(0, s.quality + G6.quality);
      if (s.board) s.board.confidence = clamp(s.board.confidence - 15, 0, 100);
      s.log.push(`Stagnation: MRR grew ${Math.round((now / then - 1) * 100)}% in 6 months. Your best people are leaving. Morale ${G6.morale}, quality ${G6.quality}.`);
    }
  }

  if (s.rival) stepRival(s, t);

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
  if (s.month > gameMonths(s.config)) {
    s.over = true;
    return finalizeState(s);
  }
  return s;
}

export function rivalName(seed: string): string {
  return pickOne(rng(seed, 'company', 99), [...P.rival.names]);
}

/** The rival plays its own month, then both companies split the market by product quality. */
function stepRival(s: GameState, t: number) {
  const r0 = s.rival!;
  const name = rivalName(s.seed);
  const news: string[] = [];
  if (!r0.over) {
    const turn = beginTurn(r0);
    const r1 = resolve(r0, rivalPolicy(r0, turn), turn);
    for (const line of r1.log) {
      if (line.startsWith('Raised')) news.push(`${name} ${line.charAt(0).toLowerCase()}${line.slice(1)}.`);
      else if (line.startsWith('Out of cash')) news.push(`${name} ran out of cash and shut down.`);
      else if (line.startsWith('Sold')) news.push(`${name} sold the company.`);
      else if (/^Hired/.test(line)) news.push(`${name} ${line.split(':')[0].toLowerCase()}.`);
      else if (/^Shipped/.test(line)) news.push(`${name} shipped a new feature.`);
    }
    if (r1.over && r1.outcome !== 'dead' && !news.some((n) => n.includes('sold'))) news.push(`${name} reached the end of the game.`);
    r1.log = [];
    s.rival = r1;
  }
  const r = s.rival!;
  if (r.over) s.competitionMult = P.rival.deadMult;
  else {
    const share = s.quality / Math.max(1, s.quality + r.quality);
    s.competitionMult = clamp(0.4 + 1.2 * share, P.rival.minMult, P.rival.maxMult);
  }
  for (const n of news) s.log.push(`Rival: ${n}`);
  s.rivalNews = [...s.rivalNews, ...news.map((n) => `Month ${t}: ${n}`)].slice(-12);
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
export function playGame(seed: string, decisions: Decision[], config: GameConfig = DEFAULT_CONFIG, start?: GameState): PlayedGame {
  let s = start ?? newGame(seed, config);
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

