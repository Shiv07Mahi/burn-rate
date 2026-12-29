import { PARAMS } from './params';
import { ownership, roundMath } from './captable';
import { burnMultiple, grossMarginNow, growthRatio, monthMath, mrrOf, runwayMonths } from './economics';
import { pickOne, rng } from './rng';
import type { GameState, SheetTemplate, TermSheet } from './state';
import { band, clamp, product, usd } from './util';

const F = PARAMS.fundraise;

export interface Factors {
  arr: number;
  G: number;
  burnMultiple: number;
  grossMargin: number;
  fGrowth: number;
  fEff: number;
  fMargin: number;
  fMarket: number;
  fSignal: number;
  fDesperation: number;
  runway: number;
}

/** Valuation inputs. With trailing set (used for the end-of-game valuation),
 * ARR and G use 3-month averages of recorded MRR, so a price hike in the
 * last month cannot pump the score before its churn lands. */
export function factors(s: GameState, withDesperation: boolean, trailing = false): Factors {
  const h = s.history;
  const avg = (from: number, to: number) => {
    const xs = h.slice(Math.max(0, from), Math.max(0, to));
    return xs.length ? xs.reduce((t, r) => t + r.mrr, 0) / xs.length : mrrOf(s);
  };
  const useTrailing = trailing && h.length >= 6;
  const G = useTrailing ? avg(h.length - 3, h.length) / Math.max(1, avg(h.length - 6, h.length - 3)) : growthRatio(s);
  const bm = burnMultiple(s);
  const gm = grossMarginNow(s, s.month);
  const proj = monthMath(s, 0);
  const runway = runwayMonths(s.cash, proj.runwayBurn);
  let fSignal = 1;
  for (let i = 0; i < s.failedRaises; i++) fSignal *= F.failedSignal;
  return {
    arr: (useTrailing ? avg(h.length - 3, h.length) : mrrOf(s)) * 12,
    G,
    burnMultiple: bm,
    grossMargin: gm,
    fGrowth: band(F.growthFactor, G),
    fEff: Number.isFinite(bm) ? (bm <= 1 ? F.effFactor[0][1] : band(F.effFactor, bm)) : F.effFactorFlat,
    fMargin: clamp(gm / 0.75, F.marginFactorMin, F.marginFactorMax),
    fMarket: product(s, 'market', s.month),
    fSignal,
    fDesperation: withDesperation && runway < F.desperationRunway ? F.desperationFactor : 1,
    runway,
  };
}

export const factorProduct = (f: Factors) => f.fGrowth * f.fEff * f.fMargin * f.fMarket * f.fSignal * f.fDesperation;

/** Pre-money valuation for a stage: max(floor, ARR x multiple x factors). */
export function preMoney(_s: GameState, stage: number, f: Factors, useFloor = true): number {
  const st = F.stages[stage];
  const v = f.arr * st.multiple * factorProduct(f);
  return useFloor ? Math.max(st.floor, v) : v;
}

export function gateCheck(s: GameState, stage: number, f: Factors): { ok: boolean; misses: string[]; clearance: number } {
  const st = F.stages[stage];
  const mrr = mrrOf(s);
  const misses: string[] = [];
  if (mrr < st.minMrr) misses.push(`MRR is ${usd(mrr)}. ${st.name} investors want ${usd(st.minMrr)}+.`);
  if (f.G < st.minG) misses.push(`3-month growth is ${f.G.toFixed(2)}x. They want ${st.minG}x+.`);
  if (f.burnMultiple > st.maxBurnMultiple) misses.push(`Burn multiple is ${fmtBm(f.burnMultiple)}. They want ${st.maxBurnMultiple} or less.`);
  if (f.grossMargin < st.minGm) misses.push(`Gross margin is ${Math.round(f.grossMargin * 100)}%. They want ${Math.round(st.minGm * 100)}%+.`);
  const clearance = Math.min(mrr / st.minMrr, f.G / st.minG) - 1;
  return { ok: misses.length === 0, misses, clearance };
}

const fmtBm = (bm: number) => (Number.isFinite(bm) ? bm.toFixed(1) : 'undefined (MRR is not growing)');

function feedback(f: Factors): string {
  const parts: Array<[number, string]> = [
    [f.fGrowth, `Your 3-month growth of ${f.G.toFixed(2)}x is the weak spot.`],
    [f.fEff, `Growth is fine. Your burn multiple of ${fmtBm(f.burnMultiple)} is not.`],
    [f.fMargin, `A ${Math.round(f.grossMargin * 100)}% gross margin worries us.`],
  ];
  parts.sort((a, b) => a[0] - b[0]);
  const [weakest, line] = parts[0];
  if (weakest >= 1.1) return 'Strong numbers across the board. We want in.';
  return line;
}

const VC_NAMES = ['Northgate Ventures', 'Lattice Capital', 'Quarry Partners', 'Ember Fund', 'Halcyon VC', 'Tidewater Capital', 'Bramble Ventures', 'Sable Partners'];

export interface RoundResult {
  stageName: string;
  sheets: TermSheet[];
  feedback: string[];
}

export function computeSheets(s: GameState): RoundResult {
  const round = s.round!;
  const stage = round.stage;
  const st = F.stages[stage];
  const f = factors(s, true);
  const gate = gateCheck(s, stage, f);
  if (!gate.ok) {
    return { stageName: st.name, sheets: [], feedback: ['No term sheets. Every investor passed.', ...gate.misses] };
  }
  const r = rng(s.seed, 'vc', round.attempt);
  const chance = clamp(F.vcBaseChance + F.vcClearBonus * gate.clearance, F.vcMinChance, F.vcMaxChance);
  const pre = preMoney(s, stage, f);
  const templates: SheetTemplate[] = ['clean', 'headline', 'small'];
  const names = [...VC_NAMES];
  const sheets: TermSheet[] = [];
  const fb: string[] = [];
  for (const template of templates) {
    const roll = r();
    const name = pickOne(r, names);
    names.splice(names.indexOf(name), 1);
    if (roll >= chance) {
      fb.push(`${name} passed. ${feedback(f)}`);
      continue;
    }
    sheets.push(makeSheet(s, template, stage, pre, name));
    fb.push(`${name} is in. ${feedback(f)}`);
  }
  if (f.fDesperation < 1) fb.push('Every VC noticed you have under 3 months of cash. That cost you 20% on price.');
  if (sheets.length === 0) fb.unshift('No term sheets. You cleared the bar, but nobody bit this time.');
  return { stageName: st.name, sheets, feedback: fb };
}

export function makeSheet(s: GameState, template: SheetTemplate, stage: number, basePre: number, investor: string): TermSheet {
  const spec = {
    clean: { raise: basePre / 3, pre: basePre, mult: 1, part: false, topUp: true },
    headline: { raise: basePre / 3, pre: basePre * 1.3, mult: 2, part: true, topUp: true },
    small: { raise: basePre / 6, pre: basePre * 0.9, mult: 1, part: false, topUp: false },
  }[template];
  const raise = Math.round(spec.raise);
  const pre = Math.round(spec.pre);
  const m = roundMath(s.captable, raise, pre, spec.topUp ? F.poolTarget : null);
  return {
    template,
    investor,
    stage,
    raise,
    pre,
    post: pre + raise,
    prefMultiple: spec.mult,
    participating: spec.part,
    poolTopUp: spec.topUp,
    poolNewShares: m.poolNewShares,
    investorShares: m.investorShares,
    founderBefore: ownership(s.captable, 'founders'),
    founderAfter: m.founderAfter,
  };
}
