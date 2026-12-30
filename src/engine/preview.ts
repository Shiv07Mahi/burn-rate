import { monthMath, runwayMonths } from './economics';
import { MOVES } from './moves';
import type { GameState, MoveId } from './state';
import { clone } from './util';

export interface Projection {
  netBurn: number;
  runwayBurn: number;
  runway: number;
  newCustomers: number;
  churn: number;
  mrr: number;
  cashEnd: number;
}

/** This month's numbers with no noise. Runs the same engine as the real month. */
export function project(s: GameState, moves: MoveId[] = []): Projection {
  const x = clone(s);
  x.log = [];
  for (const m of moves) if (MOVES[m].eligible(x)) MOVES[m].apply(x);
  const m = monthMath(x, 0);
  // A one-off cost comes out of cash once; it is not part of the monthly burn.
  const oneOff = x.oneOffs;
  return {
    netBurn: m.netBurn,
    runwayBurn: m.runwayBurn,
    runway: runwayMonths(x.cash + x.raisedThisMonth - oneOff, m.runwayBurn - oneOff),
    newCustomers: m.newTotal,
    churn: m.churn,
    mrr: m.mrr,
    cashEnd: m.cashEnd,
  };
}

export interface MovePreview {
  before: Projection;
  after: Projection;
  /** Ongoing burn after one-offs, so a hire shows its monthly cost. */
  steadyBurnDelta: number;
}

export function previewMove(s: GameState, move: MoveId, alsoPicked: MoveId[] = []): MovePreview {
  const before = project(s, alsoPicked);
  const after = project(s, [...alsoPicked, move]);
  // Steady state: the same move without this month's one-off costs.
  const x = clone(s);
  for (const m of [...alsoPicked, move]) if (MOVES[m].eligible(x)) MOVES[m].apply(x);
  x.oneOffs = 0;
  const y = clone(s);
  for (const m of alsoPicked) if (MOVES[m].eligible(y)) MOVES[m].apply(y);
  y.oneOffs = 0;
  return { before, after, steadyBurnDelta: monthMath(x, 0).runwayBurn - monthMath(y, 0).runwayBurn };
}
