// Events are content: condition, weight, choices and effects. Adding an
// event never touches the engine.
import { PARAMS } from './params';
import { headcount, mrrOf } from './economics';
import type { Choice, GameState } from './state';
import { addEffect, bumpMorale, usd } from './util';

export interface EventChoice {
  label: string;
  apply: (s: GameState) => void;
}

export interface EventDef {
  id: string;
  title: string;
  text: string;
  weight: number;
  eligible: (s: GameState) => boolean;
  /** Two-choice events have A and B. No-choice events have only A. */
  A: EventChoice;
  B?: EventChoice;
}

const cost = (s: GameState, amount: number, what: string) => {
  s.oneOffs += amount;
  s.log.push(`${what}: ${usd(amount)}`);
};

const removeOne = (s: GameState, role: 'engineer') => {
  const i = s.hires.findIndex((h) => h.role === role);
  if (i >= 0) s.hires.splice(i, 1);
};

export const EVENTS: EventDef[] = [
  {
    id: 'engineer_quits',
    title: 'Your best engineer wants to quit',
    text: 'A competitor offered more money. They will stay if you match it.',
    weight: 3,
    eligible: (s) => headcount(s, 'engineer') >= 1,
    A: { label: 'Counter-offer: +$3k per month on that salary', apply: (s) => { const h = s.hires.find((x) => x.role === 'engineer'); if (h) h.salary += 3_000; s.log.push('Matched the offer: +$3k per month'); } },
    B: { label: 'Let them go: lose the engineer, quality -5', apply: (s) => { removeOne(s, 'engineer'); s.quality = Math.max(0, s.quality - 5); bumpMorale(s, -5); s.log.push('Lost an engineer. Quality -5'); } },
  },
  {
    id: 'rival_copies',
    title: 'A rival copied your product',
    text: 'A funded competitor launched a near-identical tool at a lower price.',
    weight: 3,
    eligible: (s) => s.month >= 6,
    A: { label: 'Price war: price -15%', apply: (s) => { s.arpu = Math.round(s.arpu * 0.85 * 100) / 100; s.log.push(`Price war: price down to ${usd(s.arpu)}`); } },
    B: { label: 'Niche down: new customers -10%, churn x 0.9 for good', apply: (s) => { s.newPermMult *= 0.9; s.churnPermMult *= 0.9; s.log.push('Niched down: fewer new customers, lower churn'); } },
  },
  {
    id: 'viral_week',
    title: 'You went viral',
    text: 'A post about your product took off. Signups are pouring in and the servers are struggling.',
    weight: 2,
    eligible: () => true,
    A: { label: 'Pay $8k to scale servers: +15% customers', apply: (s) => { cost(s, 8_000, 'Scaled servers'); s.customers *= 1.15; bumpMorale(s, 5); } },
    B: { label: 'Ride it out: +15% customers, quality -5, churn +2 points for 2 months', apply: (s) => { s.customers *= 1.15; s.quality = Math.max(0, s.quality - 5); addEffect(s, 'churnAdd', 0.02, s.month, 2, 'Outage after viral week'); s.log.push('Rode out the traffic. Quality -5'); } },
  },
  {
    id: 'big_customer_churns',
    title: 'Your biggest customer is leaving',
    text: 'They got acquired, and the new owner uses a rival tool. They might stay for a big discount.',
    weight: 2,
    eligible: (s) => s.customers >= 40,
    A: { label: 'Accept it: lose 3% of MRR', apply: (s) => { s.customers *= 0.97; s.log.push('Lost the biggest customer: -3% MRR'); } },
    B: { label: 'Discount to keep them: their price -40%', apply: (s) => { s.customers *= 0.988; s.log.push('Kept the biggest customer at 40% off: -1.2% MRR'); } },
  },
  {
    id: 'cloud_bill',
    title: 'Your cloud bill doubled',
    text: 'A runaway job and a price change hit at the same time.',
    weight: 2,
    eligible: () => true,
    A: { label: 'Spend $10k on optimisation', apply: (s) => cost(s, 10_000, 'Cloud optimisation') },
    B: { label: 'Absorb it: gross margin -5 points for 3 months', apply: (s) => { addEffect(s, 'gmAdd', -0.05, s.month, 3, 'Cloud bill'); s.log.push('Absorbed the cloud bill: margin -5 points for 3 months'); } },
  },
  {
    id: 'processor_hold',
    title: 'Your payment processor froze payouts',
    text: 'Their risk team flagged your growth. Your money is safe but stuck.',
    weight: 1,
    eligible: (s) => mrrOf(s) >= 10_000,
    A: { label: 'Wait: one month of revenue arrives 2 months late', apply: (s) => { const m = mrrOf(s); s.scheduled.push({ month: s.month, kind: 'cash', value: -m, source: 'Held payouts' }); s.scheduled.push({ month: s.month + 2, kind: 'cash', value: m, source: 'Released payouts' }); s.log.push(`${usd(m)} of revenue held for 2 months`); } },
    B: { label: 'Switch processor: $5k, quality -2', apply: (s) => { cost(s, 5_000, 'Switched processor'); s.quality = Math.max(0, s.quality - 2); } },
  },
  {
    id: 'press_feature',
    title: 'A big newsletter wants to feature you',
    text: 'They have a large audience of exactly your buyers.',
    weight: 2,
    eligible: () => true,
    A: { label: 'Lean in: $5k of extra ads now, CAC -20% for 2 months', apply: (s) => { cost(s, 5_000, 'Press ads'); addEffect(s, 'cacMult', 0.8, s.month, 2, 'Press feature'); } },
    B: { label: 'Ignore it: CAC -10% for 2 months', apply: (s) => { addEffect(s, 'cacMult', 0.9, s.month, 2, 'Press feature'); s.log.push('Press feature: CAC -10% for 2 months'); } },
  },
  {
    id: 'downturn',
    title: 'The market turned',
    text: 'Tech stocks fell hard. VCs are cutting valuations.',
    weight: 1,
    eligible: (s) => s.month >= 9,
    A: { label: 'Valuations x 0.7 for 6 months', apply: (s) => { addEffect(s, 'market', 0.7, s.month, 6, 'Downturn'); s.log.push('Market downturn: valuations x 0.7 for 6 months'); } },
  },
  {
    id: 'hot_market',
    title: 'The market is hot',
    text: 'Every VC wants a SaaS deal this quarter.',
    weight: 1,
    eligible: (s) => s.month >= 9,
    A: { label: 'Valuations x 1.3 for 6 months', apply: (s) => { addEffect(s, 'market', 1.3, s.month, 6, 'Hot market'); s.log.push('Hot market: valuations x 1.3 for 6 months'); } },
  },
  {
    id: 'acquisition_offer',
    title: 'Someone wants to buy you',
    text: 'A larger company offers 4 x ARR. The game ends if you sell.',
    weight: 1,
    eligible: (s) => mrrOf(s) >= 40_000,
    A: { label: 'Sell at 4 x ARR', apply: (s) => { s.over = true; s.outcome = 'acquired'; s.exitValue = mrrOf(s) * 12 * PARAMS.scoring.acquisitionMultiple; s.log.push(`Sold the company for ${usd(s.exitValue)}`); } },
    B: { label: 'Decline and keep playing', apply: (s) => { s.log.push('Declined the acquisition offer'); } },
  },
  {
    id: 'cofounder_conflict',
    title: 'Your co-founder is fed up',
    text: 'No salary for months. They want it back, or they want out.',
    weight: 3,
    eligible: (s) => s.foundersCut && s.founders >= 2,
    A: { label: 'Restore salaries', apply: (s) => { s.foundersCut = false; bumpMorale(s, 6); s.log.push('Founder salaries restored'); } },
    B: { label: 'Buy them out: $30k, quality -8, one founder salary gone for good', apply: (s) => { cost(s, 30_000, 'Co-founder buyout'); s.founders = 1; s.foundersCut = false; s.quality = Math.max(0, s.quality - 8); bumpMorale(s, -10); } },
  },
  {
    id: 'security_incident',
    title: 'Security incident',
    text: 'A researcher found a hole that exposed some customer data.',
    weight: 1,
    eligible: () => true,
    A: { label: 'Fix it properly: $15k', apply: (s) => cost(s, 15_000, 'Security fix') },
    B: { label: 'Patch it: $3k, churn +2 points for 2 months', apply: (s) => { cost(s, 3_000, 'Security patch'); addEffect(s, 'churnAdd', 0.02, s.month, 2, 'Security incident'); } },
  },
  {
    id: 'compliance',
    title: 'A new compliance rule',
    text: 'Your customers now need you certified. Audits are not cheap.',
    weight: 1,
    eligible: (s) => s.month >= 12 && !s.complianceDelayed,
    A: { label: 'Comply: $12k', apply: (s) => cost(s, 12_000, 'Compliance audit') },
    B: { label: 'Delay: 20% chance each month of a $40k fine until you pay one', apply: (s) => { s.complianceDelayed = true; s.log.push('Delayed compliance'); } },
  },
  {
    id: 'engineer_poached',
    title: 'Big tech is poaching',
    text: 'A big tech company offered one of your engineers a lot more money.',
    weight: 2,
    eligible: (s) => headcount(s, 'engineer') >= 2,
    A: { label: 'Match: +$4k per month', apply: (s) => { const h = [...s.hires].reverse().find((x) => x.role === 'engineer'); if (h) h.salary += 4_000; s.log.push('Matched big tech: +$4k per month'); } },
    B: { label: 'Lose them', apply: (s) => { removeOne(s, 'engineer'); bumpMorale(s, -4); s.log.push('Lost an engineer to big tech'); } },
  },
  {
    id: 'hiring_cools',
    title: 'The hiring market cooled',
    text: 'Layoffs elsewhere mean good people are cheaper to hire.',
    weight: 1,
    eligible: () => true,
    A: { label: 'New hires cost 10% less for 6 months', apply: (s) => { addEffect(s, 'hireDiscount', 0.9, s.month, 6, 'Hiring market'); s.log.push('New hires 10% cheaper for 6 months'); } },
  },
  {
    id: 'investor_quiet',
    title: 'Your lead investor went quiet',
    text: 'They are stuck in a partner meeting cycle.',
    weight: 2,
    eligible: (s) => !!s.round,
    A: { label: 'The round closes 1 month later', apply: (s) => { if (s.round) s.round.closeMonth += 1; s.log.push('Round delayed by a month'); } },
  },
  {
    id: 'referral_wave',
    title: 'Customers are telling their friends',
    text: 'Your product is good enough that referrals picked up.',
    weight: 2,
    eligible: (s) => s.quality >= 60,
    A: { label: 'Organic +3 customers per month for 3 months', apply: (s) => { addEffect(s, 'organicAdd', 3, s.month, 3, 'Referral wave'); s.log.push('Referral wave: +3 organic per month for 3 months'); } },
  },
  {
    id: 'office_flood',
    title: 'The office flooded',
    text: 'A pipe burst over the weekend.',
    weight: 1,
    eligible: () => true,
    A: { label: 'Pay $5k for repairs', apply: (s) => cost(s, 5_000, 'Flood repairs') },
  },
  {
    id: 'rates_rise',
    title: 'Interest rates went up',
    text: 'Money is more expensive for everyone.',
    weight: 1,
    eligible: (s) => s.month >= 6,
    A: { label: 'Venture debt now 16%, valuations x 0.85 for 6 months', apply: (s) => { s.debtRate = 0.16; addEffect(s, 'market', 0.85, s.month, 6, 'Rates rise'); s.log.push('Rates up: debt at 16%, valuations x 0.85'); } },
  },
  {
    id: 'big_logo_pilot',
    title: 'A big logo wants a free pilot',
    text: 'A famous company wants a custom pilot. It would tie up your engineers.',
    weight: 2,
    eligible: (s) => s.quality >= 50,
    A: { label: 'Free pilot: 2 engineers busy for 2 months, 50% chance of a 10 x ARPU customer', apply: (s) => { addEffect(s, 'pilot', 2, s.month, 2, 'Pilot'); s.scheduled.push({ month: s.month + 1, kind: 'pilotRoll', value: 0.5, source: 'Pilot' }); s.log.push('Started a free pilot'); } },
    B: { label: 'Decline', apply: (s) => { s.log.push('Declined the pilot'); } },
  },
  // ---- Founder dilemmas: a choice, not a random hit ----
  {
    id: 'discount_demand',
    title: 'Your biggest customers want a discount',
    text: 'Three of your largest accounts got together. They want 25% off, or they go to a cheaper rival.',
    weight: 3,
    eligible: (s) => s.customers >= 20 && s.month >= 4,
    A: { label: 'Give the discount: price x 0.92 for everyone (word gets around)', apply: (s) => { s.arpu = Math.round(s.arpu * 0.92); s.flags.gaveDiscount = s.month; s.log.push('Gave the discount. Price down 8% across the board.'); } },
    B: { label: 'Refuse: lose 8% of customers now', apply: (s) => { s.customers *= 0.92; s.flags.refusedDiscount = s.month; s.log.push('Refused the discount. 8% of customers left.'); } },
  },
  {
    id: 'cofounder_equity',
    title: 'Your co-founder wants more equity',
    text: 'They say they do more than half the work and want the split to show it. Saying no will cost you their energy.',
    weight: 2,
    eligible: (s) => s.founders >= 2 && s.month >= 6 && !s.flags.cofounderEquity,
    A: { label: 'Agree: $15k in legal fees, morale +10', apply: (s) => { s.flags.cofounderEquity = s.month; cost(s, 15_000, 'Legal fees for the new split'); bumpMorale(s, 10); } },
    B: { label: 'Refuse: quality -4 and morale -10', apply: (s) => { s.flags.cofounderEquity = s.month; s.flags.cofounderBitter = s.month; s.quality = Math.max(0, s.quality - 4); bumpMorale(s, -10); s.log.push('Your co-founder took it badly.'); } },
  },
  {
    id: 'acquihire_offer',
    title: 'Big Tech wants your best engineer',
    text: 'A giant offered your top engineer double their salary. They came to you first.',
    weight: 2,
    eligible: (s) => headcount(s, 'engineer') >= 2,
    A: { label: 'Match it: +$6k a month on payroll', apply: (s) => { const h = s.hires.find((x) => x.role === 'engineer'); if (h) h.salary += 6_000; s.log.push('Matched the offer. Payroll +$6k a month.'); } },
    B: { label: 'Let them go, with your blessing', apply: (s) => { removeOne(s, 'engineer'); s.flags.engineerLeftForBigTech = s.month; bumpMorale(s, -4); s.log.push('Your best engineer left for Big Tech.'); } },
  },
  {
    id: 'hype_conference',
    title: 'Speak at a big conference?',
    text: 'You were offered a keynote slot. It costs a week of your time and $12k to get there and build a booth.',
    weight: 2,
    eligible: (s) => s.month >= 3,
    A: { label: 'Go: $12k, organic +3 customers a month for 4 months', apply: (s) => { cost(s, 12_000, 'Conference booth and travel'); addEffect(s, 'organicAdd', 3, s.month, 4, 'Conference buzz'); s.log.push('The keynote landed.'); } },
    B: { label: 'Stay home and ship: quality +3', apply: (s) => { s.quality = Math.min(100, s.quality + 3); s.log.push('Stayed home and shipped.'); } },
  },
  // ---- Consequences: earlier choices come back ----
  {
    id: 'ex_employee_rival',
    title: 'Your ex-engineer launched a rival',
    text: 'Remember the engineer you laid off? They built a cheaper copy of your product, and they know your weak spots.',
    weight: 8,
    eligible: (s) => s.flags.laidOffEngineer !== undefined && s.month >= s.flags.laidOffEngineer + 6 && !s.eventFires.ex_employee_rival,
    A: { label: 'New customers x 0.9 for good', apply: (s) => { s.newPermMult *= 0.9; s.log.push('A rival built by your ex-engineer is taking new customers.'); } },
  },
  {
    id: 'discount_returns',
    title: 'The customers you refused came back',
    text: 'The accounts that left over the discount found the cheaper rival worse. Some want to return, at full price.',
    weight: 8,
    eligible: (s) => s.flags.refusedDiscount !== undefined && s.month >= s.flags.refusedDiscount + 4 && s.quality >= 50 && !s.eventFires.discount_returns,
    A: { label: 'Welcome them back: +5% customers', apply: (s) => { s.customers *= 1.05; s.log.push('Customers who left over the discount came back.'); } },
  },
  {
    id: 'discount_spiral',
    title: 'Everyone wants the discount now',
    text: 'Word got around that you cut prices when pushed. Now smaller customers are asking too.',
    weight: 8,
    eligible: (s) => s.flags.gaveDiscount !== undefined && s.month >= s.flags.gaveDiscount + 3 && !s.eventFires.discount_spiral,
    A: { label: 'Hold firm: churn +1 point for 3 months', apply: (s) => { addEffect(s, 'churnAdd', 0.01, s.month, 3, 'Discount spiral'); s.log.push('Held firm against more discount requests.'); } },
    B: { label: 'Cave: price x 0.95', apply: (s) => { s.arpu = Math.round(s.arpu * 0.95); s.log.push('Gave in again. Price down 5%.'); } },
  },
  {
    id: 'bigtech_competitor',
    title: 'Big Tech is building your feature',
    text: 'The engineer who left for Big Tech is now building a free version of your core feature.',
    weight: 8,
    eligible: (s) => s.flags.engineerLeftForBigTech !== undefined && s.month >= s.flags.engineerLeftForBigTech + 8 && !s.eventFires.bigtech_competitor,
    A: { label: 'Ship faster: quality -5 now, the market bar moves up', apply: (s) => { s.quality = Math.max(0, s.quality - 5); s.log.push('Big Tech copied your core feature.'); } },
  },
  {
    id: 'bitter_cofounder',
    title: 'Your co-founder is talking to recruiters',
    text: 'Since the equity fight, they have been quiet in meetings and loud on LinkedIn.',
    weight: 8,
    eligible: (s) => s.flags.cofounderBitter !== undefined && s.month >= s.flags.cofounderBitter + 5 && s.founders >= 2 && !s.eventFires.bitter_cofounder,
    A: { label: 'Make peace: $20k and morale +8', apply: (s) => { cost(s, 20_000, 'Equity top-up for your co-founder'); bumpMorale(s, 8); } },
    B: { label: 'Let them go: quality -8, one less salary', apply: (s) => { s.founders -= 1; s.quality = Math.max(0, s.quality - 8); bumpMorale(s, -8); s.log.push('Your co-founder left.'); } },
  },
  {
    id: 'pivot_doubts',
    title: 'Old customers miss the old product',
    text: 'Some customers from before the pivot are loud about it online.',
    weight: 6,
    eligible: (s) => s.flags.pivot !== undefined && s.month === s.flags.pivot + 2,
    A: { label: 'Churn +1 point for 2 months', apply: (s) => { addEffect(s, 'churnAdd', 0.01, s.month, 2, 'Pivot backlash'); } },
  },
];

export const EVENT_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

export function applyEventChoice(s: GameState, ev: EventDef, choice: Choice | undefined) {
  if (ev.B) {
    if (choice !== 'A' && choice !== 'B') throw new Error(`Event ${ev.id} needs a choice`);
    (choice === 'A' ? ev.A : ev.B).apply(s);
  } else {
    ev.A.apply(s);
  }
}
