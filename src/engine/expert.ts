// The expert: a founder that looks six months ahead before every move. It
// sets the daily par score, drives "watch the expert", and plays the rival.
// It sees only what the player sees.
import { gameMonths } from './level-ids';
import { applyMonth, mrrOf } from './economics';
import { MOVES } from './moves';
import { project } from './preview';
import type { Decision, GameState, MoveId, Turn } from './state';
import { clone } from './util';

/** Value of a state six months ahead with no noise and no events. */
export function lookahead(s: GameState, months = 6): number {
  const x = clone(s);
  x.rival = undefined;
  for (let i = 0; i < months && x.month <= gameMonths(s.config); i++) {
    const r = applyMonth(x, 0);
    if (r.cashEnd < 0) return -1e9 + i;
    x.effects = x.effects.filter((e) => e.until > x.month);
    x.scheduled = x.scheduled.filter((e) => e.month > x.month);
    x.prepaid = x.prepaid.filter((e) => e.until > x.month);
    x.month += 1;
  }
  const burn = project(x).runwayBurn;
  const runway = burn <= 0 ? 24 : x.cash / burn;
  return mrrOf(x) * Math.min(1, runway / 9) * (0.85 + x.quality / 400);
}

export function cleanFirst(t: Turn): number {
  if (!t.sheets || t.sheets.length === 0) return -1;
  for (const tpl of ['clean', 'small', 'headline'] as const) {
    const i = t.sheets.findIndex((x) => x.template === tpl);
    if (i >= 0) return i;
  }
  return -1;
}

/** The expert's choice for one month. */
export function expertPolicy(s: GameState, t: Turn): Decision {
  const candidates: MoveId[][] = [[]];
  for (const a of t.offers) candidates.push([a]);
  for (let i = 0; i < t.offers.length; i++) for (let j = i + 1; j < t.offers.length; j++) candidates.push([t.offers[i], t.offers[j]]);
  const runway = project(s).runway;
  let best: MoveId[] = [];
  let bestV = -Infinity;
  for (const c of candidates) {
    if (c.includes('pitch')) continue;
    const x = clone(s);
    x.rival = undefined;
    for (const m of c) if (MOVES[m].eligible(x)) MOVES[m].apply(x);
    const v = lookahead(x);
    if (v > bestV) {
      bestV = v;
      best = c;
    }
  }
  if (runway < 10 && t.offers.includes('pitch')) best = (['pitch', ...best.filter((m) => m !== 'pitch')] as MoveId[]).slice(0, 2);
  const d: Decision = { moves: best };
  if (t.event?.choices) d.event = 'A';
  if (t.sheets) d.sheet = cleanFirst(t);
  if (t.exitOffer) d.exit = runway < 6 || t.exitOffer.multiple >= 5.5;
  return d;
}

/** Play a whole game with the expert. */
export function expertGame(start: GameState, begin: (s: GameState) => Turn, step: (s: GameState, d: Decision, t: Turn) => GameState) {
  let s = start;
  const decisions: Decision[] = [];
  const states = [s];
  while (!s.over) {
    const t = begin(s);
    const d = expertPolicy(s, t);
    decisions.push(d);
    s = step(s, d, t);
    states.push(s);
  }
  return { final: s, decisions, states };
}
