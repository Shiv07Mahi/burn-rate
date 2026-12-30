import { PARAMS } from './params';
import { ownership, roundMath } from './captable';
import { burnMultiple, grossMarginNow, growthRatio, monthMath, mrrOf, runwayMonths } from './economics';
import { pickOne, rng } from './rng';
import type { GameState, RoundOffer, SheetTemplate, TermSheet, VcOffer } from './state';
import { ERAS, MODES } from './config';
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
export function preMoney(s: GameState, stage: number, f: Factors, useFloor = true): number {
  const st = F.stages[stage];
  const v = f.arr * st.multiple * factorProduct(f) * MODES[s.config.mode].valuationMult * ERAS[s.config.era].valuationMult;
  return useFloor ? Math.max(st.floor, v) : v;
}

export function gateCheck(s: GameState, stage: number, f: Factors): { ok: boolean; misses: string[]; clearance: number } {
  const st = F.stages[stage];
  const mode = MODES[s.config.mode];
  const minG = st.minG + mode.gateGAdd;
  const maxBm = Math.min(st.maxBurnMultiple, mode.maxBurnMultiple);
  const mrr = mrrOf(s);
  const misses: string[] = [];
  if (mrr < st.minMrr) misses.push(`MRR is ${usd(mrr)}. ${st.name} investors want ${usd(st.minMrr)}+.`);
  if (f.G < minG) misses.push(`3-month growth is ${f.G.toFixed(2)}x. They want ${minG.toFixed(2)}x+.`);
  if (f.burnMultiple > maxBm) misses.push(`Burn multiple is ${fmtBm(f.burnMultiple)}. They want ${maxBm} or less${mode.maxBurnMultiple < Infinity ? ': in a funding winter they want a path to profit' : ''}.`);
  if (f.grossMargin < st.minGm) misses.push(`Gross margin is ${Math.round(f.grossMargin * 100)}%. They want ${Math.round(st.minGm * 100)}%+.`);
  const clearance = Math.min(mrr / st.minMrr, f.G / minG) - 1;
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

export type Persona = 'patient' | 'shark' | 'hype';
export const VC_PERSONA: Record<string, Persona> = {
  'Northgate Ventures': 'patient', 'Lattice Capital': 'shark', 'Quarry Partners': 'hype', 'Ember Fund': 'patient',
  'Halcyon VC': 'hype', 'Tidewater Capital': 'shark', 'Bramble Ventures': 'patient', 'Sable Partners': 'shark',
};
export const PERSONA_LABEL: Record<Persona, { name: string; text: string }> = {
  patient: { name: 'Patient', text: 'Backs founders for the long run. Does not punish a short runway, pays a fair price.' },
  shark: { name: 'Shark', text: 'Says yes more often, but stretches less on price. Watch the terms.' },
  hype: { name: 'Hype chaser', text: 'Pays up for fast growth and loses interest fast when growth stalls.' },
};
const VC_NAMES = Object.keys(VC_PERSONA);

export interface RoundResult {
  stageName: string;
  sheets: TermSheet[];
  feedback: string[];
  round: RoundOffer;
}

/** Which VCs are interested this round, and the most each will pay. */
export function computeRound(s: GameState): RoundOffer {
  const round = s.round!;
  const stage = round.stage;
  const st = F.stages[stage];
  const f = factors(s, true);
  const gate = gateCheck(s, stage, f);
  const base: RoundOffer = { stage, stageName: st.name, basePre: 0, arr: f.arr, vcs: [], feedback: [] };
  if (!gate.ok) return { ...base, feedback: ['No term sheets. Every investor passed.', ...gate.misses] };
  const r = rng(s.seed, 'vc', round.attempt);
  const chance = clamp(F.vcBaseChance + F.vcClearBonus * gate.clearance + MODES[s.config.mode].vcChanceAdd + ERAS[s.config.era].vcChanceAdd, F.vcMinChance, F.vcMaxChance);
  const pre = Math.round(preMoney(s, stage, f));
  const names = [...VC_NAMES];
  const vcs: VcOffer[] = [];
  const fb: string[] = [];
  for (const template of ['clean', 'headline', 'small'] as SheetTemplate[]) {
    const roll = r();
    const name = pickOne(r, names);
    names.splice(names.indexOf(name), 1);
    const persona = VC_PERSONA[name];
    const memory = s.vcMemory[name] ?? 0;
    const growthPull = clamp(f.G / 1.3, 0.8, 1.3);
    let myChance = chance + 0.12 * memory;
    if (persona === 'shark') myChance += 0.05;
    if (persona === 'hype') myChance += (growthPull - 1) * 0.6;
    const r2 = r();
    // How far above the fair price this VC will stretch.
    let u = 0.85 + r2 * 0.5;
    if (persona === 'patient') u = 0.95 + r2 * 0.4;
    if (persona === 'shark') u = 0.8 + r2 * 0.3;
    if (persona === 'hype') u = (0.85 + r2 * 0.5) * growthPull;
    if (persona === 'patient' && f.fDesperation < 1) u /= f.fDesperation;
    u *= 1 + 0.05 * memory;
    const note = memory > 0 ? ' They liked working with you last time.' : memory < 0 ? ' They remember how the last round went.' : '';
    if (roll >= clamp(myChance, F.vcMinChance, F.vcMaxChance)) {
      fb.push(`${name} (${PERSONA_LABEL[persona].name.toLowerCase()}) passed. ${feedback(f)}${note}`);
      continue;
    }
    vcs.push({ investor: name, template, reservation: Math.round(pre * u), persona });
    fb.push(`${name} (${PERSONA_LABEL[persona].name.toLowerCase()}) is interested. ${feedback(f)}${note}`);
  }
  if (f.fDesperation < 1) fb.push('Every VC noticed you have under 3 months of cash. That cost you 20% on price.');
  if (vcs.length === 0) fb.unshift('No term sheets. You cleared the bar, but nobody bit this time.');
  return { ...base, basePre: pre, vcs, feedback: fb };
}

export const ASK_MIN = 0.3;
export const ASK_MAX = 3;

/** Term sheets for a pre-money ask. With no ask, every interested VC offers
 * at its own price. With an ask, a VC offers at your price if it is at or
 * under the most it will pay, and walks if not. */
export function sheetsFor(s: GameState, offer: RoundOffer, ask?: number): TermSheet[] {
  const out: TermSheet[] = [];
  for (const vc of offer.vcs) {
    if (ask !== undefined && ask > vc.reservation) continue;
    out.push(makeSheet(s, vc.template, offer.stage, ask ?? offer.basePre, vc.investor));
  }
  return out;
}

export function computeSheets(s: GameState): RoundResult {
  const round = computeRound(s);
  return { stageName: round.stageName, sheets: sheetsFor(s, round), feedback: round.feedback, round };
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
