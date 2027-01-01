import { PARAMS } from './params';
import { ERAS, MODES } from './config';
import type { GameState, MonthRecord, Role } from './state';
import { active, cents, clamp, interp, product, sum, usd } from './util';

const P = PARAMS;

export const mrrOf = (s: GameState) => s.customers * s.arpu + s.enterpriseMrr;

/** Output of the ramped-up hires in a role, weighted by trait. A steady hire counts 1. */
export function ramped(s: GameState, role: Role, month: number): number {
  let out = 0;
  for (const h of s.hires) {
    if (h.role !== role) continue;
    const t = P.hireTraits[h.trait ?? 'steady'];
    const ramp = h.trait ? t.ramp : P.growth.rampMonths;
    if (month - h.hiredMonth >= ramp) out += t.output;
  }
  return out;
}

/** Morale change a month from hire traits. */
export const traitMorale = (s: GameState) => s.hires.reduce((a, h) => a + P.hireTraits[h.trait ?? 'steady'].morale, 0);

export const headcount = (s: GameState, role: Role) => s.hires.filter((h) => h.role === role).length;

export const qualityMult = (q: number) => P.quality.multMin + (P.quality.multSpan * q) / 100;

export function grossMarginNow(s: GameState, month: number) {
  return clamp(s.grossMargin + sum(s, 'gmAdd', month), 0, 1);
}

export const marketBar = (month: number) => P.quality.marketBarStart + P.quality.marketBarPerMonth * month;

export function churnRate(s: GameState, month: number): number {
  const e = interp(P.elasticity, s.arpu / s.arpuRef);
  const gap = Math.max(0, marketBar(month) - s.quality);
  const base = s.baseChurn * ERAS[s.config.era].churnMult * (MODES[s.config.mode].churnMult ?? 1) * (1.5 - s.quality / 100) * e * s.churnPermMult * product(s, 'churnMult', month) * product(s, 'cs', month) * (1 + P.quality.marketGapChurn * gap);
  return clamp(base + sum(s, 'churnAdd', month), 0, 1);
}

export function payroll(s: GameState) {
  const founders = s.foundersCut ? 0 : s.founders * s.founderSalary;
  return founders + s.hires.reduce((t, h) => t + h.salary, 0);
}

export function debtService(s: GameState) {
  if (!s.debt || s.debt.balance <= 0) return { interest: 0, principal: 0 };
  const interest = (s.debt.balance * s.debt.rate) / 12;
  const principal = Math.min(s.debt.balance, s.debt.monthlyPrincipal);
  return { interest, principal };
}

export function cacEffective(s: GameState, month: number) {
  return s.cacBase * ERAS[s.config.era].cacMult * product(s, 'cacMult', month) * (1 + s.adSpend / P.growth.adSaturation);
}

export interface MonthMath {
  mrr: number;
  cogs: number;
  payroll: number;
  opex: number;
  netBurn: number;
  debtInterest: number;
  debtPrincipal: number;
  prepaidWithheld: number;
  scheduledCash: number;
  prepaidUpfront: number;
  newPaid: number;
  newSales: number;
  newOrganic: number;
  newTotal: number;
  churn: number;
  churned: number;
  cacEff: number;
  gm: number;
  qualityNext: number;
  cashEnd: number;
  runwayBurn: number;
}

/** One month of the cash flow model, without changing the state. */
export function monthMath(s: GameState, eps: number): MonthMath {
  const t = s.month;
  const mQ = qualityMult(s.quality);
  const mrr = mrrOf(s);
  const gm = grossMarginNow(s, t);
  const cogs = (1 - gm) * mrr;
  const pay = payroll(s);
  const cs = active(s, 'cs', t).length > 0 ? P.moves.csCost : 0;
  const opex = pay + s.adSpend + P.costs.fixedOpex + s.oneOffs + cs;
  const netBurn = opex + cogs - mrr;

  const cacEff = cacEffective(s, t);
  const newPaid = s.adSpend > 0 ? (s.adSpend / cacEff) * mQ : 0;
  const newSales = ramped(s, 'rep', t) * P.growth.repCustomersPerMonth * mQ;
  const newOrganic = (P.growth.organicBase + P.growth.organicPerCustomer * s.customers + s.organicBonus + sum(s, 'organicAdd', t)) * mQ;
  const newMult = s.newPermMult * ERAS[s.config.era].newMult * s.competitionMult * product(s, 'newMult', t) * Math.max(0.2, interp(P.conversion, s.arpu / s.arpuRef));
  const newTotal = Math.max(0, (newPaid + newSales + newOrganic) * newMult * (1 + eps));

  const churn = churnRate(s, t);
  const churned = churn * s.customers;

  const { interest, principal } = debtService(s);
  let prepaidWithheld = 0;
  for (const c of s.prepaid) if (c.from <= t && t <= c.until) prepaidWithheld += c.monthly;
  prepaidWithheld = Math.min(prepaidWithheld, s.customers * s.arpu);
  let scheduledCash = 0;
  for (const x of s.scheduled) if (x.month === t && x.kind === 'cash') scheduledCash += x.value;

  const annual = active(s, 'annual', t).length > 0;
  const prepaidCount = annual ? newTotal * P.moves.annualShare : 0;
  const prepaidUpfront = prepaidCount * s.arpu * 12 * (1 - P.moves.annualDiscount);

  const engOut = Math.max(0, ramped(s, 'engineer', t) - sum(s, 'pilot', t));
  let qBump = 0;
  for (const x of s.scheduled) if (x.month === t && x.kind === 'quality') qBump += x.value;
  const moraleQ = s.morale < P.morale.lowThreshold ? -1 : s.morale > P.morale.highThreshold ? 1 : 0;
  const qualityNext = clamp(s.quality + P.quality.perEngineer * engOut - P.quality.decay + moraleQ + qBump, 0, 100);

  const cashEnd = s.cash - netBurn - interest - principal - prepaidWithheld + scheduledCash + prepaidUpfront + s.raisedThisMonth;
  const runwayBurn = netBurn + interest + principal + prepaidWithheld;

  return {
    mrr, cogs, payroll: pay, opex, netBurn, debtInterest: interest, debtPrincipal: principal, prepaidWithheld, scheduledCash,
    prepaidUpfront, newPaid, newSales, newOrganic, newTotal, churn, churned, cacEff, gm, qualityNext, cashEnd, runwayBurn,
  };
}

export const runwayMonths = (cash: number, burn: number) => (burn <= 0 ? Infinity : Math.max(0, cash) / burn);

/** Apply one month of the model to the state (mutates) and return its record. */
export function applyMonth(s: GameState, eps: number): MonthRecord {
  const t = s.month;
  const m = monthMath(s, eps);
  const cashStart = s.cash;

  s.cash = cents(m.cashEnd);
  s.customers = Math.max(0, s.customers + m.newTotal - m.churned);
  s.quality = m.qualityNext;

  if (m.prepaidUpfront > 0) {
    const count = m.newTotal * P.moves.annualShare;
    s.prepaid.push({ monthly: count * s.arpu, from: t + 1, until: t + 12 });
  }
  if (s.debt) {
    s.debt.balance = cents(Math.max(0, s.debt.balance - m.debtPrincipal));
  }
  s.peakMrr = Math.max(s.peakMrr, m.mrr);
  // Morale drifts back toward its resting level; unpaid founders drag it down.
  let morale = s.morale + (P.morale.rest - s.morale) * P.morale.drift + traitMorale(s);
  if (s.foundersCut) morale += P.morale.unpaidFounders;
  s.morale = Math.round(clamp(morale, 0, 100));

  // Founders without a salary live off their savings, and a co-founder only waits so long.
  if (s.foundersCut) {
    s.unpaidMonths += 1;
    s.savings = Math.max(0, s.savings - P.founders.livingCost * s.founders);
    if (s.founders >= 2 && s.unpaidMonths >= P.founders.cofounderLeavesAfter) {
      s.founders -= 1;
      s.quality = Math.max(0, s.quality - 8);
      s.morale = Math.max(0, s.morale - 15);
      s.flags.cofounderLeft = t;
      s.log.push(`Your co-founder walked out after ${s.unpaidMonths} months without pay. Quality -8, morale -15.`);
    }
    if (s.savings <= 0) {
      s.foundersCut = false;
      s.unpaidMonths = 0;
      s.morale = Math.max(0, s.morale - 5);
      s.log.push('Your savings ran out, so the founders are back on salary.');
    }
  } else {
    s.unpaidMonths = 0;
  }
  for (const x of s.scheduled) {
    if (x.month === t && x.kind === 'whaleLeaves') {
      s.log.push(`The whale left: ${usd(s.enterpriseMrr)} of monthly revenue gone`);
      s.enterpriseMrr = 0;
    }
  }

  const paidAndSales = m.newPaid + m.newSales;
  const salesPay = s.hires.filter((h) => h.role === 'rep' || h.role === 'marketer').reduce((a, h) => a + h.salary, 0);
  const ltv = m.churn > 0 ? (s.arpu * m.gm) / m.churn : Infinity;
  const cacBlended = paidAndSales > 0 ? (s.adSpend + salesPay) / paidAndSales : 0;
  const rec: MonthRecord = {
    month: t,
    cashStart,
    cashEnd: s.cash,
    mrr: cents(m.mrr),
    netBurn: cents(m.netBurn),
    runwayBurn: cents(m.runwayBurn),
    customers: s.customers,
    newCustomers: m.newTotal,
    churned: m.churned,
    churnRate: m.churn,
    quality: s.quality,
    morale: s.morale,
    cacPaid: m.cacEff,
    cacBlended,
    ltv,
    payback: s.arpu * m.gm > 0 ? cacBlended / (s.arpu * m.gm) : Infinity,
    grossMargin: m.gm,
    raised: s.raisedThisMonth,
    debtService: m.debtInterest + m.debtPrincipal,
    prepaidWithheld: m.prepaidWithheld,
    prepaidUpfront: m.prepaidUpfront,
    scheduledCash: m.scheduledCash,
    runway: runwayMonths(s.cash, m.runwayBurn),
  };
  s.history.push(rec);
  s.oneOffs = 0;
  s.raisedThisMonth = 0;
  return rec;
}

/** MRR in a played month (1-based), or the current MRR for the month about to be played. */
export function mrrAt(s: GameState, month: number): number {
  if (month >= s.month) return mrrOf(s);
  if (month < 1) return s.history.length ? s.history[0].mrr : mrrOf(s);
  return s.history[month - 1].mrr;
}

/** Plain 3-month growth ratio G = MRR_t / MRR_{t-3}. */
export function growthRatio(s: GameState): number {
  const now = mrrOf(s);
  const before = mrrAt(s, s.month - 3);
  return before > 0 ? now / before : 1;
}

/** Net burn of the last 3 played months divided by net new MRR over those months. */
export function burnMultiple(s: GameState): number {
  const now = mrrOf(s);
  const before = mrrAt(s, s.month - 3);
  const delta = now - before;
  if (delta <= 0) return Infinity;
  let burn = 0;
  for (let m = s.month - 3; m < s.month; m++) if (m >= 1) burn += s.history[m - 1].netBurn;
  return Math.max(0, burn) / delta;
}
