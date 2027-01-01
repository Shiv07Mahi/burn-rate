import { PARAMS } from './params';
import { gameMonths } from './level-ids';
import { issueWarrant } from './captable';
import { headcount, marketBar, mrrOf } from './economics';
import { pickOne, rng } from './rng';
import type { GameState, HireTrait, MoveId, Role } from './state';
import { addEffect, bumpMorale, product, usd } from './util';

const M = PARAMS.moves;
const C = PARAMS.costs;

export interface MoveDef {
  id: MoveId;
  name: string;
  cost: string;
  effect: string;
  lesson: string;
  eligible: (s: GameState) => boolean;
  apply: (s: GameState) => void;
}

const FIRST_NAMES = ['Ava', 'Ben', 'Chen', 'Dara', 'Eli', 'Fatima', 'Gus', 'Hana', 'Ivan', 'Jade', 'Kofi', 'Leila', 'Mateo', 'Nia', 'Omar', 'Pia', 'Quinn', 'Ravi', 'Sofia', 'Tom', 'Uma', 'Vik', 'Wren', 'Yusuf', 'Zoe'];
export const TRAIT_LABEL: Record<HireTrait, { name: string; text: string }> = {
  steady: { name: 'Steady', text: 'Does the job. No drama.' },
  tenx: { name: '10x', text: 'Twice the output, but burns the team out: morale -1 a month.' },
  closer: { name: 'Closer', text: 'Ramps in 1 month and sells 60% more, but bruises egos: morale -1 a month.' },
  mentor: { name: 'Mentor', text: 'A bit less output, but lifts everyone: morale +1 a month.' },
  slow_burn: { name: 'Slow burn', text: 'Takes 4 months to ramp, then gives 40% more.' },
};

/** Each hire's trait and name come from their own seeded draw. */
function drawHire(s: GameState): { name: string; trait: HireTrait } {
  const r = rng(s.seed, 'hire', s.month * 10 + s.hires.length);
  const name = pickOne(r, FIRST_NAMES);
  const T = PARAMS.hireTraits;
  let x = r();
  for (const t of Object.keys(T) as HireTrait[]) {
    x -= T[t].chance;
    if (x < 0) return { name, trait: t };
  }
  return { name, trait: 'steady' };
}

function hire(s: GameState, role: Role, salary: number, fee: number) {
  const d = product(s, 'hireDiscount', s.month);
  const who = drawHire(s);
  s.hires.push({ role, hiredMonth: s.month, salary: Math.round(salary * d), ...who });
  s.oneOffs += Math.round(fee * d);
  bumpMorale(s, PARAMS.morale.hire);
  s.log.push(`Hired ${role === 'rep' ? 'a sales rep' : role === 'engineer' ? 'an engineer' : 'a marketer'}: ${who.name}, ${TRAIT_LABEL[who.trait].name.toLowerCase()}. ${usd(fee * d)} fee, ${usd(salary * d)} per month`);
}

const lastHire = (s: GameState) => s.hires[s.hires.length - 1];

export const MOVES: Record<MoveId, MoveDef> = {
  hire_engineer: {
    id: 'hire_engineer',
    name: 'Hire engineer',
    cost: '$5k fee, then $10k per month',
    effect: 'After 2 months, +2 quality per month',
    lesson: 'Hiring is a fixed cost that pays back late',
    eligible: () => true,
    apply: (s) => hire(s, 'engineer', C.engineer, C.engineerFee),
  },
  hire_rep: {
    id: 'hire_rep',
    name: 'Hire sales rep',
    cost: '$4k fee, then $8k per month',
    effect: 'After 2 months, about 3 extra customers per month',
    lesson: 'Sales payroll counts in CAC',
    eligible: () => true,
    apply: (s) => hire(s, 'rep', C.salesRep, C.salesRepFee),
  },
  hire_marketer: {
    id: 'hire_marketer',
    name: 'Hire marketer',
    cost: '$4k fee, then $7k per month',
    effect: 'Base CAC down 8%. Max 2 marketers',
    lesson: 'Efficiency beats volume',
    eligible: (s) => headcount(s, 'marketer') < M.maxMarketers,
    apply: (s) => {
      hire(s, 'marketer', C.marketer, C.marketerFee);
      s.cacBase = s.cacBase * M.marketerCacMult;
    },
  },
  boost_ads: {
    id: 'boost_ads',
    name: 'Boost ads',
    cost: '+$10k per month ad spend',
    effect: 'More paid customers at a rising CAC',
    lesson: 'Diminishing returns',
    eligible: () => true,
    apply: (s) => {
      s.adSpend += M.adStep;
      s.log.push(`Ad spend up to ${usd(s.adSpend)} per month`);
    },
  },
  cut_ads: {
    id: 'cut_ads',
    name: 'Cut ads',
    cost: '-$10k per month, floor $0',
    effect: 'Fewer paid customers',
    lesson: 'Cutting growth to extend runway',
    eligible: (s) => s.adSpend > 0,
    apply: (s) => {
      s.adSpend = Math.max(0, s.adSpend - M.adStep);
      s.log.push(`Ad spend down to ${usd(s.adSpend)} per month`);
    },
  },
  raise_price: {
    id: 'raise_price',
    name: 'Raise price 20%',
    cost: 'Free',
    effect: 'ARPU x 1.2 for everyone. Churn +3 points for the next 2 months, fewer new signups',
    lesson: 'Pricing is the cheapest growth lever',
    eligible: () => true,
    apply: (s) => {
      s.arpu = Math.round(s.arpu * M.priceUp * 100) / 100;
      addEffect(s, 'churnAdd', M.priceUpChurnPoints, s.month + 1, M.priceUpChurnMonths, 'Price rise');
      s.log.push(`Price up to ${usd(s.arpu)} per customer per month`);
    },
  },
  cut_price: {
    id: 'cut_price',
    name: 'Cut price 20%',
    cost: 'Free',
    effect: 'ARPU x 0.8, new customers x 1.3, churn a little lower',
    lesson: 'Discounting destroys LTV',
    eligible: () => true,
    apply: (s) => {
      s.arpu = Math.round(s.arpu * M.priceDown * 100) / 100;
      s.log.push(`Price down to ${usd(s.arpu)} per customer per month`);
    },
  },
  annual_plans: {
    id: 'annual_plans',
    name: 'Push annual plans',
    cost: '15% discount on annual deals',
    effect: 'For 3 months, 30% of new customers prepay 12 months',
    lesson: 'Cash is not revenue',
    eligible: (s) => !s.effects.some((e) => e.kind === 'annual' && e.until >= s.month),
    apply: (s) => {
      addEffect(s, 'annual', 1, s.month, M.annualMonths, 'Annual plans');
      s.log.push('Annual plans on for 3 months');
    },
  },
  ship_feature: {
    id: 'ship_feature',
    name: 'Ship big feature',
    cost: '$20k contractor, one-off',
    effect: '+10 quality after 2 months',
    lesson: 'Lumpy product spend',
    eligible: () => true,
    apply: (s) => {
      s.oneOffs += M.featureCost;
      s.scheduled.push({ month: s.month + M.featureDelay, kind: 'quality', value: M.featureQuality, source: 'Big feature' });
      bumpMorale(s, PARAMS.morale.shipFeature);
      s.log.push('Contractor hired for a big feature: $20k');
    },
  },
  cs_push: {
    id: 'cs_push',
    name: 'Customer success push',
    cost: '$6k per month for 6 months',
    effect: 'Churn x 0.85 for those 6 months',
    lesson: 'Retention compounds',
    eligible: (s) => !s.effects.some((e) => e.kind === 'cs' && e.until >= s.month),
    apply: (s) => {
      addEffect(s, 'cs', M.csChurnMult, s.month, M.csMonths, 'Customer success');
      s.log.push('Customer success push for 6 months');
    },
  },
  enterprise: {
    id: 'enterprise',
    name: 'Chase enterprise deal',
    cost: 'Founder time: new customers x 0.9 for 3 months',
    effect: '40% chance in month 3 of a customer at 25 x ARPU',
    lesson: 'Concentration risk',
    eligible: (s) => !s.scheduled.some((x) => x.kind === 'enterpriseRoll' && x.month >= s.month),
    apply: (s) => {
      addEffect(s, 'newMult', M.enterpriseNewMult, s.month, M.enterpriseMonths, 'Enterprise chase');
      s.scheduled.push({ month: s.month + M.enterpriseMonths - 1, kind: 'enterpriseRoll', value: M.enterpriseChance, source: 'Enterprise deal' });
      s.log.push('Chasing an enterprise deal for 3 months');
    },
  },
  partnership: {
    id: 'partnership',
    name: 'Integration partnership',
    cost: '$20k one-off',
    effect: 'Organic +1.2 customers per month, permanent',
    lesson: 'Distribution',
    eligible: (s) => s.partnerships < M.maxPartnerships,
    apply: (s) => {
      s.oneOffs += M.partnershipCost;
      s.organicBonus += M.partnershipOrganic;
      s.partnerships += 1;
      s.log.push(`Signed an integration partnership: ${usd(M.partnershipCost)}`);
    },
  },
  cut_salaries: {
    id: 'cut_salaries',
    name: 'Cut founder salaries',
    cost: 'Saves $10k per month',
    effect: 'Team morale drops every month. Co-founder conflict becomes possible',
    lesson: 'Runway versus team',
    eligible: (s) => !s.foundersCut && s.savings > 0,
    apply: (s) => {
      s.foundersCut = true;
      s.log.push('Founder salaries cut to zero. You live off your savings now.');
    },
  },
  restore_salaries: {
    id: 'restore_salaries',
    name: 'Pay the founders again',
    cost: '+$10k burn per month',
    effect: 'Morale recovers, your savings stop draining and the co-founder stays',
    lesson: 'A runway trick, not a plan',
    eligible: (s) => s.foundersCut,
    apply: (s) => {
      s.foundersCut = false;
      s.unpaidMonths = 0;
      bumpMorale(s, 6);
      s.log.push('Founder salaries restored');
    },
  },
  pivot: {
    id: 'pivot',
    name: 'Pivot',
    cost: `${usd(PARAMS.pivot.cost)}, lose ${Math.round((1 - PARAMS.pivot.keepCustomers) * 100)}% of customers`,
    effect: 'Once per game. A new market: product catches up with it, faster growth, lower churn',
    lesson: 'The last big swing',
    eligible: (s) => !s.pivoted && s.month >= PARAMS.pivot.fromMonth,
    apply: (s) => {
      const V = PARAMS.pivot;
      s.pivoted = true;
      s.flags.pivot = s.month;
      s.oneOffs += V.cost;
      s.customers = s.customers * V.keepCustomers;
      s.enterpriseMrr = Math.round(s.enterpriseMrr * V.keepCustomers);
      s.quality = Math.max(s.quality, marketBar(s.month) + 5);
      s.organicBonus += V.organicAdd;
      s.newPermMult *= V.newMult;
      s.churnPermMult *= V.churnMult;
      bumpMorale(s, -5);
      s.log.push(`Pivoted to a new market: ${usd(V.cost)}, kept ${Math.round(V.keepCustomers * 100)}% of customers`);
    },
  },
  layoff: {
    id: 'layoff',
    name: 'Lay off one person',
    cost: '1 month severance',
    effect: 'Removes the most recent hire, with their cost and output. Morale -12',
    lesson: 'Layoffs cost before they save',
    eligible: (s) => s.hires.length > 0,
    apply: (s) => {
      const h = lastHire(s);
      s.hires.pop();
      s.oneOffs += h.salary;
      bumpMorale(s, PARAMS.morale.layoff);
      if (h.role === 'engineer') s.flags.laidOffEngineer = s.month;
      if (h.role === 'marketer') s.cacBase = s.cacBase / M.marketerCacMult;
      s.log.push(`Laid off ${h.name ?? (h.role === 'rep' ? 'a sales rep' : h.role === 'engineer' ? 'an engineer' : 'a marketer')}: ${usd(h.salary)} severance`);
    },
  },
  venture_debt: {
    id: 'venture_debt',
    name: 'Venture debt',
    cost: '12% a year, 1% warrant to the lender',
    effect: '$150k now, repaid over 24 months. Needs MRR of $20k+',
    lesson: 'Non-dilutive money still costs',
    eligible: (s) => !s.debtTaken && mrrOf(s) >= M.debtMinMrr,
    apply: (s) => {
      s.debtTaken = true;
      s.debt = { balance: M.debtAmount, rate: s.debtRate, monthlyPrincipal: M.debtAmount / M.debtMonths };
      s.raisedThisMonth += M.debtAmount;
      s.captable = issueWarrant(s.captable, M.debtWarrant, 'lender', 'Debt lender (warrant)');
      s.log.push(`Took ${usd(M.debtAmount)} of venture debt at ${Math.round(s.debtRate * 100)}%`);
    },
  },
  pitch: {
    id: 'pitch',
    name: 'Pitch investors',
    cost: 'Founder time: new customers x 0.9 for 2 months',
    effect: 'Opens a round. Term sheets arrive in 2 months',
    lesson: 'Raising is a distraction with a deadline',
    eligible: (s) => !s.round && s.month >= s.cooldownUntil && s.roundsRaised < PARAMS.fundraise.stages.length && s.month <= gameMonths(s.config) - M.pitchMonths,
    apply: (s) => {
      s.raiseAttempts += 1;
      s.round = { stage: s.roundsRaised, attempt: s.raiseAttempts, openedMonth: s.month, closeMonth: s.month + M.pitchMonths };
      addEffect(s, 'newMult', M.pitchNewMult, s.month, M.pitchMonths, 'Fundraising');
      s.log.push(`Opened a ${PARAMS.fundraise.stages[s.roundsRaised].name} round. Term sheets due in month ${s.month + M.pitchMonths}`);
    },
  },
};

export const MOVE_IDS = Object.keys(MOVES) as MoveId[];
