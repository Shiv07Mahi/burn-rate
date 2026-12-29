"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EVENT_BY_ID = exports.EVENTS = void 0;
exports.applyEventChoice = applyEventChoice;
// Events are content: condition, weight, choices and effects. Adding an
// event never touches the engine.
const params_1 = require("./params");
const economics_1 = require("./economics");
const util_1 = require("./util");
const cost = (s, amount, what) => {
    s.oneOffs += amount;
    s.log.push(`${what}: ${(0, util_1.usd)(amount)}`);
};
const removeOne = (s, role) => {
    const i = s.hires.findIndex((h) => h.role === role);
    if (i >= 0)
        s.hires.splice(i, 1);
};
exports.EVENTS = [
    {
        id: 'engineer_quits',
        title: 'Your best engineer wants to quit',
        text: 'A competitor offered more money. They will stay if you match it.',
        weight: 3,
        eligible: (s) => (0, economics_1.headcount)(s, 'engineer') >= 1,
        A: { label: 'Counter-offer: +$3k per month on that salary', apply: (s) => { const h = s.hires.find((x) => x.role === 'engineer'); if (h)
                h.salary += 3_000; s.log.push('Matched the offer: +$3k per month'); } },
        B: { label: 'Let them go: lose the engineer, quality -5', apply: (s) => { removeOne(s, 'engineer'); s.quality = Math.max(0, s.quality - 5); s.log.push('Lost an engineer. Quality -5'); } },
    },
    {
        id: 'rival_copies',
        title: 'A rival copied your product',
        text: 'A funded competitor launched a near-identical tool at a lower price.',
        weight: 3,
        eligible: (s) => s.month >= 6,
        A: { label: 'Price war: price -15%', apply: (s) => { s.arpu = Math.round(s.arpu * 0.85 * 100) / 100; s.log.push(`Price war: price down to ${(0, util_1.usd)(s.arpu)}`); } },
        B: { label: 'Niche down: new customers -10%, churn x 0.9 for good', apply: (s) => { s.newPermMult *= 0.9; s.churnPermMult *= 0.9; s.log.push('Niched down: fewer new customers, lower churn'); } },
    },
    {
        id: 'viral_week',
        title: 'You went viral',
        text: 'A post about your product took off. Signups are pouring in and the servers are struggling.',
        weight: 2,
        eligible: () => true,
        A: { label: 'Pay $8k to scale servers: +15% customers', apply: (s) => { cost(s, 8_000, 'Scaled servers'); s.customers *= 1.15; } },
        B: { label: 'Ride it out: +15% customers, quality -5, churn +2 points for 2 months', apply: (s) => { s.customers *= 1.15; s.quality = Math.max(0, s.quality - 5); (0, util_1.addEffect)(s, 'churnAdd', 0.02, s.month, 2, 'Outage after viral week'); s.log.push('Rode out the traffic. Quality -5'); } },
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
        B: { label: 'Absorb it: gross margin -5 points for 3 months', apply: (s) => { (0, util_1.addEffect)(s, 'gmAdd', -0.05, s.month, 3, 'Cloud bill'); s.log.push('Absorbed the cloud bill: margin -5 points for 3 months'); } },
    },
    {
        id: 'processor_hold',
        title: 'Your payment processor froze payouts',
        text: 'Their risk team flagged your growth. Your money is safe but stuck.',
        weight: 1,
        eligible: (s) => (0, economics_1.mrrOf)(s) >= 10_000,
        A: { label: 'Wait: one month of revenue arrives 2 months late', apply: (s) => { const m = (0, economics_1.mrrOf)(s); s.scheduled.push({ month: s.month, kind: 'cash', value: -m, source: 'Held payouts' }); s.scheduled.push({ month: s.month + 2, kind: 'cash', value: m, source: 'Released payouts' }); s.log.push(`${(0, util_1.usd)(m)} of revenue held for 2 months`); } },
        B: { label: 'Switch processor: $5k, quality -2', apply: (s) => { cost(s, 5_000, 'Switched processor'); s.quality = Math.max(0, s.quality - 2); } },
    },
    {
        id: 'press_feature',
        title: 'A big newsletter wants to feature you',
        text: 'They have a large audience of exactly your buyers.',
        weight: 2,
        eligible: () => true,
        A: { label: 'Lean in: $5k of extra ads now, CAC -20% for 2 months', apply: (s) => { cost(s, 5_000, 'Press ads'); (0, util_1.addEffect)(s, 'cacMult', 0.8, s.month, 2, 'Press feature'); } },
        B: { label: 'Ignore it: CAC -10% for 2 months', apply: (s) => { (0, util_1.addEffect)(s, 'cacMult', 0.9, s.month, 2, 'Press feature'); s.log.push('Press feature: CAC -10% for 2 months'); } },
    },
    {
        id: 'downturn',
        title: 'The market turned',
        text: 'Tech stocks fell hard. VCs are cutting valuations.',
        weight: 1,
        eligible: (s) => s.month >= 9,
        A: { label: 'Valuations x 0.7 for 6 months', apply: (s) => { (0, util_1.addEffect)(s, 'market', 0.7, s.month, 6, 'Downturn'); s.log.push('Market downturn: valuations x 0.7 for 6 months'); } },
    },
    {
        id: 'hot_market',
        title: 'The market is hot',
        text: 'Every VC wants a SaaS deal this quarter.',
        weight: 1,
        eligible: (s) => s.month >= 9,
        A: { label: 'Valuations x 1.3 for 6 months', apply: (s) => { (0, util_1.addEffect)(s, 'market', 1.3, s.month, 6, 'Hot market'); s.log.push('Hot market: valuations x 1.3 for 6 months'); } },
    },
    {
        id: 'acquisition_offer',
        title: 'Someone wants to buy you',
        text: 'A larger company offers 4 x ARR. The game ends if you sell.',
        weight: 1,
        eligible: (s) => (0, economics_1.mrrOf)(s) >= 40_000,
        A: { label: 'Sell at 4 x ARR', apply: (s) => { s.over = true; s.outcome = 'acquired'; s.exitValue = (0, economics_1.mrrOf)(s) * 12 * params_1.PARAMS.scoring.acquisitionMultiple; s.log.push(`Sold the company for ${(0, util_1.usd)(s.exitValue)}`); } },
        B: { label: 'Decline and keep playing', apply: (s) => { s.log.push('Declined the acquisition offer'); } },
    },
    {
        id: 'cofounder_conflict',
        title: 'Your co-founder is fed up',
        text: 'No salary for months. They want it back, or they want out.',
        weight: 3,
        eligible: (s) => s.foundersCut && s.founders >= 2,
        A: { label: 'Restore salaries', apply: (s) => { s.foundersCut = false; s.log.push('Founder salaries restored'); } },
        B: { label: 'Buy them out: $30k, quality -8, one founder salary gone for good', apply: (s) => { cost(s, 30_000, 'Co-founder buyout'); s.founders = 1; s.foundersCut = false; s.quality = Math.max(0, s.quality - 8); } },
    },
    {
        id: 'security_incident',
        title: 'Security incident',
        text: 'A researcher found a hole that exposed some customer data.',
        weight: 1,
        eligible: () => true,
        A: { label: 'Fix it properly: $15k', apply: (s) => cost(s, 15_000, 'Security fix') },
        B: { label: 'Patch it: $3k, churn +2 points for 2 months', apply: (s) => { cost(s, 3_000, 'Security patch'); (0, util_1.addEffect)(s, 'churnAdd', 0.02, s.month, 2, 'Security incident'); } },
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
        eligible: (s) => (0, economics_1.headcount)(s, 'engineer') >= 2,
        A: { label: 'Match: +$4k per month', apply: (s) => { const h = [...s.hires].reverse().find((x) => x.role === 'engineer'); if (h)
                h.salary += 4_000; s.log.push('Matched big tech: +$4k per month'); } },
        B: { label: 'Lose them', apply: (s) => { removeOne(s, 'engineer'); s.log.push('Lost an engineer to big tech'); } },
    },
    {
        id: 'hiring_cools',
        title: 'The hiring market cooled',
        text: 'Layoffs elsewhere mean good people are cheaper to hire.',
        weight: 1,
        eligible: () => true,
        A: { label: 'New hires cost 10% less for 6 months', apply: (s) => { (0, util_1.addEffect)(s, 'hireDiscount', 0.9, s.month, 6, 'Hiring market'); s.log.push('New hires 10% cheaper for 6 months'); } },
    },
    {
        id: 'investor_quiet',
        title: 'Your lead investor went quiet',
        text: 'They are stuck in a partner meeting cycle.',
        weight: 2,
        eligible: (s) => !!s.round,
        A: { label: 'The round closes 1 month later', apply: (s) => { if (s.round)
                s.round.closeMonth += 1; s.log.push('Round delayed by a month'); } },
    },
    {
        id: 'referral_wave',
        title: 'Customers are telling their friends',
        text: 'Your product is good enough that referrals picked up.',
        weight: 2,
        eligible: (s) => s.quality >= 60,
        A: { label: 'Organic +3 customers per month for 3 months', apply: (s) => { (0, util_1.addEffect)(s, 'organicAdd', 3, s.month, 3, 'Referral wave'); s.log.push('Referral wave: +3 organic per month for 3 months'); } },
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
        A: { label: 'Venture debt now 16%, valuations x 0.85 for 6 months', apply: (s) => { s.debtRate = 0.16; (0, util_1.addEffect)(s, 'market', 0.85, s.month, 6, 'Rates rise'); s.log.push('Rates up: debt at 16%, valuations x 0.85'); } },
    },
    {
        id: 'big_logo_pilot',
        title: 'A big logo wants a free pilot',
        text: 'A famous company wants a custom pilot. It would tie up your engineers.',
        weight: 2,
        eligible: (s) => s.quality >= 50,
        A: { label: 'Free pilot: 2 engineers busy for 2 months, 50% chance of a 10 x ARPU customer', apply: (s) => { (0, util_1.addEffect)(s, 'pilot', 2, s.month, 2, 'Pilot'); s.scheduled.push({ month: s.month + 1, kind: 'pilotRoll', value: 0.5, source: 'Pilot' }); s.log.push('Started a free pilot'); } },
        B: { label: 'Decline', apply: (s) => { s.log.push('Declined the pilot'); } },
    },
];
exports.EVENT_BY_ID = Object.fromEntries(exports.EVENTS.map((e) => [e.id, e]));
function applyEventChoice(s, ev, choice) {
    if (ev.B) {
        if (choice !== 'A' && choice !== 'B')
            throw new Error(`Event ${ev.id} needs a choice`);
        (choice === 'A' ? ev.A : ev.B).apply(s);
    }
    else {
        ev.A.apply(s);
    }
}
