// The computer rival's policy: a sensible, cautious founder. Deterministic, so
// the server and every browser see the same rival.
import { PARAMS } from './params';
import { headcount, mrrOf } from './economics';
import { project } from './preview';
import { expertPolicy } from './expert';
import type { Choice, Decision, GameState, MoveId, Turn } from './state';

const firstOffered = (t: Turn, prefs: MoveId[], n = 2): MoveId[] => prefs.filter((m) => t.offers.includes(m)).slice(0, n);

function cheaperChoice(t: Turn): Choice {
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

const growthOf = (s: GameState) => {
  const h = s.history;
  return h.length >= 3 && h[h.length - 3].mrr > 0 ? h[h.length - 1].mrr / h[h.length - 3].mrr : 1;
};

/** The rival plays like the expert on Hard, and like a sensible founder otherwise. */
export function rivalPolicy(s: GameState, t: Turn): Decision {
  return s.config.mode === 'hard' ? expertPolicy(s, t) : balancedPolicy(s, t);
}

export function balancedPolicy(s: GameState, t: Turn): Decision {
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
  const d: Decision = { moves: firstOffered(t, prefs) };
  if (t.event?.choices) d.event = cheaperChoice(t);
  if (t.sheets) d.sheet = cleanFirst(t);
  if (t.exitOffer) d.exit = runway < 6 || t.exitOffer.multiple >= 5;
  void PARAMS;
  return d;
}
