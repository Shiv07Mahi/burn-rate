import { beginTurn, resolve, type PlayedGame } from './game';
import { MOVES } from './moves';
import { finalize } from './score';
import type { Decision, GameState, MoveId, Turn } from './state';

/** Fit a decision from the real game onto a turn in an alternative timeline.
 * Moves that are no longer on offer fall back to "cut ads, else nothing".
 * Event choices keep their letter. Term sheets keep their template. */
export function adapt(d: Decision, turn: Turn, original?: Turn): Decision {
  const moves: MoveId[] = [];
  for (const m of d.moves) {
    if (turn.offers.includes(m) && !moves.includes(m)) moves.push(m);
    else if (turn.offers.includes('cut_ads') && !moves.includes('cut_ads')) moves.push('cut_ads');
  }
  const out: Decision = { moves };
  if (turn.event?.choices) out.event = d.event ?? 'A';
  if (turn.sheets) {
    let template: string | undefined;
    if (original && d.sheet !== undefined && d.sheet >= 0) {
      template = d.ask !== undefined && original.round
        ? original.round.vcs.filter((v) => d.ask! <= v.reservation)[d.sheet]?.template
        : original.sheets?.[d.sheet]?.template;
    }
    const idx = template ? turn.sheets.findIndex((x) => x.template === template) : -1;
    out.sheet = idx;
  }
  if (d.exit && turn.exitOffer) out.exit = true;
  return out;
}

export interface AltOutcome {
  final: GameState;
  payout: number;
  survived: boolean;
}

export function replayFrom(played: PlayedGame, decisions: Decision[], month: number, altMoves: MoveId[]): AltOutcome {
  let s = played.states[month];
  for (let k = month; k < decisions.length && !s.over; k++) {
    const turn = beginTurn(s);
    const base = k === month ? { ...decisions[k], moves: altMoves } : decisions[k];
    s = resolve(s, adapt(base, turn, played.turns[k]), turn);
  }
  // If the real game ended early by death, keep the alternative going on a
  // simple fallback policy so its outcome is known.
  while (!s.over) {
    const turn = beginTurn(s);
    const moves: MoveId[] = turn.offers.includes('cut_ads') ? ['cut_ads'] : [];
    s = resolve(s, { moves, event: turn.event?.choices ? 'A' : undefined, sheet: turn.sheets ? -1 : undefined }, turn);
  }
  const r = finalize(s);
  return { final: s, payout: r.founderPayout, survived: r.outcome !== 'dead' };
}

const pairs = (offers: MoveId[]): MoveId[][] => {
  const out: MoveId[][] = [];
  for (let i = 0; i < offers.length; i++) for (let j = i + 1; j < offers.length; j++) out.push([offers[i], offers[j]]);
  return out;
};

const same = (a: MoveId[], b: MoveId[]) => a.length === b.length && a.every((x) => b.includes(x));

export interface CostliestDecision {
  month: number;
  actual: MoveId[];
  better: MoveId[];
  cost: number; // payout difference in dollars
  altSurvived: boolean;
  text: string;
  lastSavableMonth?: number;
}

/** Replay the game once for every turn and every other pair of moves that was
 * on offer, and find the turn where the best alternative beats the real score
 * by the most. */
export function costliestDecision(played: PlayedGame, decisions: Decision[]): CostliestDecision | null {
  const real = finalize(played.final);
  const realSurvived = real.outcome !== 'dead';
  let best = null as CostliestDecision | null;
  let lastSavable: number | undefined;
  for (let t = 0; t < decisions.length; t++) {
    const turn = played.turns[t];
    for (const pair of pairs(turn.offers)) {
      if (same(pair, decisions[t].moves)) continue;
      const alt = replayFrom(played, decisions, t, pair);
      if (!realSurvived && alt.survived) lastSavable = Math.max(lastSavable ?? 0, t + 1);
      const cost = alt.payout - real.founderPayout;
      const better = cost > (best?.cost ?? 0) || (cost === (best?.cost ?? 0) && !realSurvived && alt.survived && !best?.altSurvived);
      if (better && (cost > 0 || (!realSurvived && alt.survived))) {
        best = { month: t + 1, actual: decisions[t].moves, better: pair, cost, altSurvived: alt.survived, text: '' };
      }
    }
  }
  if (!best) return null;
  best.lastSavableMonth = lastSavable;
  const name = (ms: MoveId[]) => (ms.length ? ms.map((m) => MOVES[m].name.toLowerCase()).join(' and ') : 'doing nothing');
  const fmt = (x: number) => (x >= 1_000_000 ? `$${(x / 1_000_000).toFixed(1)}M` : `$${Math.round(x / 1000)}k`);
  const lead = `Month ${best.month}: ${name(best.actual)}`;
  best.text = best.cost > 0
    ? `${lead} cost you ${fmt(best.cost)}. ${capital(name(best.better))} instead${best.altSurvived && !realSurvived ? ' would have kept you alive to month 36' : ' would have paid you more'}.`
    : `${lead} killed the company. ${capital(name(best.better))} instead would have kept you alive to month 36.`;
  return best;
}

const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
