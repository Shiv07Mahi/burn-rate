// Bots for the simulation harness. Each is a policy: (state, turn) -> decision.
import {
  MOVES,
  applyMonth,
  clone,
  headcount,
  interp,
  mrrOf,
  PARAMS,
  project,
  sfc32,
  cyrb128,
  type Choice,
  type Decision,
  type GameState,
  type MoveId,
  type Turn,
} from '../src/engine';

export type Policy = (s: GameState, t: Turn) => Decision;
export interface Bot {
  id: string;
  name: string;
  make: (seed: string) => Policy;
}

const growthOf = (s: GameState) => {
  const h = s.history;
  return h.length >= 3 && h[h.length - 3].mrr > 0 ? h[h.length - 1].mrr / h[h.length - 3].mrr : 1;
};

const firstOffered = (t: Turn, prefs: MoveId[], n = 2): MoveId[] => prefs.filter((m) => t.offers.includes(m)).slice(0, n);

const randomBot: Bot = {
  id: 'random',
  name: 'Random',
  make: (seed) => {
    const r = sfc32(...cyrb128(`bot|${seed}`));
    return (_s, t) => {
      const offers = [...t.offers];
      const moves: MoveId[] = [];
      for (let i = 0; i < 2 && offers.length; i++) moves.push(offers.splice(Math.floor(r() * offers.length), 1)[0]);
      return {
        moves,
        event: t.event?.choices ? (r() < 0.5 ? 'A' : 'B') : undefined,
        sheet: t.sheets ? Math.floor(r() * (t.sheets.length + 1)) - 1 : undefined,
        exit: t.exitOffer ? r() < 0.15 : undefined,
      };
    };
  },
};

const doNothing: Bot = {
  id: 'nothing',
  name: 'Do nothing',
  make: () => (_s, t) => ({ moves: [], event: t.event?.choices ? 'A' : undefined, sheet: t.sheets ? -1 : undefined }),
};

const growth: Bot = {
  id: 'growth',
  name: 'Growth at all costs',
  make: () => (_s, t) => {
    let best = -1;
    let bestPre = -1;
    t.sheets?.forEach((sh, i) => {
      if (sh.pre > bestPre) {
        bestPre = sh.pre;
        best = i;
      }
    });
    return {
      moves: firstOffered(t, ['pitch', 'hire_rep', 'hire_engineer', 'boost_ads', 'hire_marketer', 'ship_feature', 'venture_debt', 'partnership']),
      event: t.event?.choices ? 'A' : undefined,
      sheet: t.sheets ? best : undefined,
    };
  },
};

const frugal: Bot = {
  id: 'frugal',
  name: 'Frugal',
  make: () => (_s, t) => ({
    moves: firstOffered(t, ['cut_salaries', 'cut_ads']),
    event: t.event?.choices ? cheaperChoice(t) : undefined,
    sheet: t.sheets ? -1 : undefined,
  }),
};

function cheaperChoice(t: Turn): Choice {
  // Prefer the option without a dollar cost in its label.
  const a = t.event!.choices!.A;
  return /\$\d/.test(a) && !/\$\d/.test(t.event!.choices!.B) ? 'B' : 'A';
}

function cleanFirst(t: Turn): number {
  if (!t.sheets || t.sheets.length === 0) return -1;
  for (const tpl of ['clean', 'small', 'headline'] as const) {
    const i = t.sheets.findIndex((x) => x.template === tpl);
    if (i >= 0) return i;
  }
  return -1;
}

const balanced: Bot = {
  id: 'balanced',
  name: 'Balanced',
  make: () => (s, t) => {
    const p = project(s);
    const runway = p.runway;
    const last = s.history[s.history.length - 1];
    const ltvCac = last && last.cacBlended > 0 ? last.ltv / last.cacBlended : 0;
    const prefs: MoveId[] = [];
    if (runway < 9) {
      prefs.push('pitch', 'venture_debt', 'annual_plans', 'raise_price', 'cut_ads');
      if (runway < 5) prefs.push('cut_salaries', 'layoff');
    } else {
      if (s.arpu / s.arpuRef < 1.44) prefs.push('raise_price');
      prefs.push('partnership', 'cs_push');
      if (mrrOf(s) >= 10_000) prefs.push('enterprise');
      if (s.history.length >= 3 && s.arpu / s.arpuRef >= 1.2 && growthOf(s) < 1.1) prefs.push('cut_price');
      if (ltvCac > 3 || headcount(s, 'rep') === 0) prefs.push('hire_rep');
      if (s.quality < 70) prefs.push('hire_engineer', 'ship_feature');
      if (ltvCac > 3) prefs.push('boost_ads', 'hire_marketer');
      prefs.push('annual_plans');
    }
    return { moves: firstOffered(t, prefs), event: t.event?.choices ? cheaperChoice(t) : undefined, sheet: t.sheets ? cleanFirst(t) : undefined, exit: t.exitOffer ? runway < 6 || t.exitOffer.multiple >= 5 : undefined };
  },
};

/** Value of a state six months ahead with no noise and no events. */
function lookahead(s: GameState, months = 6): number {
  const x = clone(s);
  for (let i = 0; i < months && x.month <= PARAMS.months; i++) {
    const r = applyMonth(x, 0);
    if (r.cashEnd < 0) return -1e9 + i;
    x.effects = x.effects.filter((e) => e.until > x.month);
    x.scheduled = x.scheduled.filter((e) => e.month > x.month);
    x.prepaid = x.prepaid.filter((e) => e.until > x.month);
    x.month += 1;
  }
  const burn = project(x).runwayBurn;
  const runway = burn <= 0 ? 24 : x.cash / burn;
  return mrrOf(x) * Math.min(1, runway / 9);
}

const greedy: Bot = {
  id: 'greedy',
  name: 'Greedy lookahead',
  make: () => (s, t) => {
    const candidates: MoveId[][] = [[]];
    for (const a of t.offers) candidates.push([a]);
    for (let i = 0; i < t.offers.length; i++) for (let j = i + 1; j < t.offers.length; j++) candidates.push([t.offers[i], t.offers[j]]);
    const runway = project(s).runway;
    let best: MoveId[] = [];
    let bestV = -Infinity;
    for (const c of candidates) {
      if (c.includes('pitch')) continue;
      const x = clone(s);
      for (const m of c) if (MOVES[m].eligible(x)) MOVES[m].apply(x);
      const v = lookahead(x);
      if (v > bestV) {
        bestV = v;
        best = c;
      }
    }
    if (runway < 10 && t.offers.includes('pitch')) best = (['pitch', ...best.filter((m) => m !== 'pitch')] as MoveId[]).slice(0, 2);
    return { moves: best, event: t.event?.choices ? 'A' : undefined, sheet: t.sheets ? cleanFirst(t) : undefined };
  },
};

export const BOTS: Bot[] = [randomBot, doNothing, growth, frugal, balanced, greedy];

// Keep interp referenced for tree-shaking-free imports in older tools.
void interp;
