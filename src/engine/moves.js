"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MOVE_IDS = exports.MOVES = void 0;
const params_1 = require("./params");
const captable_1 = require("./captable");
const economics_1 = require("./economics");
const util_1 = require("./util");
const M = params_1.PARAMS.moves;
const C = params_1.PARAMS.costs;
function hire(s, role, salary, fee) {
    const d = (0, util_1.product)(s, 'hireDiscount', s.month);
    s.hires.push({ role, hiredMonth: s.month, salary: Math.round(salary * d) });
    s.oneOffs += Math.round(fee * d);
    s.log.push(`Hired ${role === 'rep' ? 'a sales rep' : role === 'engineer' ? 'an engineer' : 'a marketer'}: ${(0, util_1.usd)(fee * d)} fee, ${(0, util_1.usd)(salary * d)} per month`);
}
const lastHire = (s) => s.hires[s.hires.length - 1];
exports.MOVES = {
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
        eligible: (s) => (0, economics_1.headcount)(s, 'marketer') < M.maxMarketers,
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
            s.log.push(`Ad spend up to ${(0, util_1.usd)(s.adSpend)} per month`);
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
            s.log.push(`Ad spend down to ${(0, util_1.usd)(s.adSpend)} per month`);
        },
    },
    raise_price: {
        id: 'raise_price',
        name: 'Raise price 20%',
        cost: 'Free',
        effect: 'ARPU x 1.2 for everyone. Churn +3 points next month, fewer new signups',
        lesson: 'Pricing is the cheapest growth lever',
        eligible: () => true,
        apply: (s) => {
            s.arpu = Math.round(s.arpu * M.priceUp * 100) / 100;
            (0, util_1.addEffect)(s, 'churnAdd', M.priceUpChurnPoints, s.month + 1, 1, 'Price rise');
            s.log.push(`Price up to ${(0, util_1.usd)(s.arpu)} per customer per month`);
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
            s.log.push(`Price down to ${(0, util_1.usd)(s.arpu)} per customer per month`);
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
            (0, util_1.addEffect)(s, 'annual', 1, s.month, M.annualMonths, 'Annual plans');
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
            (0, util_1.addEffect)(s, 'cs', M.csChurnMult, s.month, M.csMonths, 'Customer success');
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
            (0, util_1.addEffect)(s, 'newMult', M.enterpriseNewMult, s.month, M.enterpriseMonths, 'Enterprise chase');
            s.scheduled.push({ month: s.month + M.enterpriseMonths - 1, kind: 'enterpriseRoll', value: M.enterpriseChance, source: 'Enterprise deal' });
            s.log.push('Chasing an enterprise deal for 3 months');
        },
    },
    partnership: {
        id: 'partnership',
        name: 'Integration partnership',
        cost: '$15k one-off',
        effect: 'Organic +1.5 customers per month, permanent',
        lesson: 'Distribution',
        eligible: (s) => s.partnerships < M.maxPartnerships,
        apply: (s) => {
            s.oneOffs += M.partnershipCost;
            s.organicBonus += M.partnershipOrganic;
            s.partnerships += 1;
            s.log.push(`Signed an integration partnership: ${(0, util_1.usd)(M.partnershipCost)}`);
        },
    },
    cut_salaries: {
        id: 'cut_salaries',
        name: 'Cut founder salaries',
        cost: 'Saves $10k per month',
        effect: 'Quality -1 extra per month from burnout. Co-founder conflict becomes possible',
        lesson: 'Runway versus team',
        eligible: (s) => !s.foundersCut,
        apply: (s) => {
            s.foundersCut = true;
            s.log.push('Founder salaries cut to zero');
        },
    },
    layoff: {
        id: 'layoff',
        name: 'Lay off one person',
        cost: '1 month severance',
        effect: 'Removes the most recent hire, with their cost and output',
        lesson: 'Layoffs cost before they save',
        eligible: (s) => s.hires.length > 0,
        apply: (s) => {
            const h = lastHire(s);
            s.hires.pop();
            s.oneOffs += h.salary;
            if (h.role === 'marketer')
                s.cacBase = s.cacBase / M.marketerCacMult;
            s.log.push(`Laid off ${h.role === 'rep' ? 'a sales rep' : h.role === 'engineer' ? 'an engineer' : 'a marketer'}: ${(0, util_1.usd)(h.salary)} severance`);
        },
    },
    venture_debt: {
        id: 'venture_debt',
        name: 'Venture debt',
        cost: '12% a year, 1% warrant to the lender',
        effect: '$150k now, repaid over 24 months. Needs MRR of $20k+',
        lesson: 'Non-dilutive money still costs',
        eligible: (s) => !s.debtTaken && (0, economics_1.mrrOf)(s) >= M.debtMinMrr,
        apply: (s) => {
            s.debtTaken = true;
            s.debt = { balance: M.debtAmount, rate: s.debtRate, monthlyPrincipal: M.debtAmount / M.debtMonths };
            s.raisedThisMonth += M.debtAmount;
            s.captable = (0, captable_1.issueWarrant)(s.captable, M.debtWarrant, 'lender', 'Debt lender (warrant)');
            s.log.push(`Took ${(0, util_1.usd)(M.debtAmount)} of venture debt at ${Math.round(s.debtRate * 100)}%`);
        },
    },
    pitch: {
        id: 'pitch',
        name: 'Pitch investors',
        cost: 'Founder time: new customers x 0.9 for 2 months',
        effect: 'Opens a round. Term sheets arrive in 2 months',
        lesson: 'Raising is a distraction with a deadline',
        eligible: (s) => !s.round && s.month >= s.cooldownUntil && s.roundsRaised < params_1.PARAMS.fundraise.stages.length && s.month <= params_1.PARAMS.months - M.pitchMonths,
        apply: (s) => {
            s.raiseAttempts += 1;
            s.round = { stage: s.roundsRaised, attempt: s.raiseAttempts, openedMonth: s.month, closeMonth: s.month + M.pitchMonths };
            (0, util_1.addEffect)(s, 'newMult', M.pitchNewMult, s.month, M.pitchMonths, 'Fundraising');
            s.log.push(`Opened a ${params_1.PARAMS.fundraise.stages[s.roundsRaised].name} round. Term sheets due in month ${s.month + M.pitchMonths}`);
        },
    },
};
exports.MOVE_IDS = Object.keys(exports.MOVES);
