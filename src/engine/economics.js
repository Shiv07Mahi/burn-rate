"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runwayMonths = exports.qualityMult = exports.headcount = exports.mrrOf = void 0;
exports.ramped = ramped;
exports.grossMarginNow = grossMarginNow;
exports.churnRate = churnRate;
exports.payroll = payroll;
exports.debtService = debtService;
exports.cacEffective = cacEffective;
exports.monthMath = monthMath;
exports.applyMonth = applyMonth;
exports.mrrAt = mrrAt;
exports.growthRatio = growthRatio;
exports.burnMultiple = burnMultiple;
const params_1 = require("./params");
const util_1 = require("./util");
const P = params_1.PARAMS;
const mrrOf = (s) => s.customers * s.arpu + s.enterpriseMrr;
exports.mrrOf = mrrOf;
function ramped(s, role, month) {
    return s.hires.filter((h) => h.role === role && month - h.hiredMonth >= P.growth.rampMonths).length;
}
const headcount = (s, role) => s.hires.filter((h) => h.role === role).length;
exports.headcount = headcount;
const qualityMult = (q) => P.quality.multMin + (P.quality.multSpan * q) / 100;
exports.qualityMult = qualityMult;
function grossMarginNow(s, month) {
    return (0, util_1.clamp)(s.grossMargin + (0, util_1.sum)(s, 'gmAdd', month), 0, 1);
}
function churnRate(s, month) {
    const e = (0, util_1.interp)(P.elasticity, s.arpu / s.arpuRef);
    const base = s.baseChurn * (1.5 - s.quality / 100) * e * s.churnPermMult * (0, util_1.product)(s, 'churnMult', month) * (0, util_1.product)(s, 'cs', month);
    return (0, util_1.clamp)(base + (0, util_1.sum)(s, 'churnAdd', month), 0, 1);
}
function payroll(s) {
    const founders = s.foundersCut ? 0 : s.founders * s.founderSalary;
    return founders + s.hires.reduce((t, h) => t + h.salary, 0);
}
function debtService(s) {
    if (!s.debt || s.debt.balance <= 0)
        return { interest: 0, principal: 0 };
    const interest = (s.debt.balance * s.debt.rate) / 12;
    const principal = Math.min(s.debt.balance, s.debt.monthlyPrincipal);
    return { interest, principal };
}
function cacEffective(s, month) {
    return s.cacBase * (0, util_1.product)(s, 'cacMult', month) * (1 + s.adSpend / P.growth.adSaturation);
}
/** One month of the cash flow model, without changing the state. */
function monthMath(s, eps) {
    const t = s.month;
    const mQ = (0, exports.qualityMult)(s.quality);
    const mrr = (0, exports.mrrOf)(s);
    const gm = grossMarginNow(s, t);
    const cogs = (1 - gm) * mrr;
    const pay = payroll(s);
    const cs = (0, util_1.active)(s, 'cs', t).length > 0 ? P.moves.csCost : 0;
    const opex = pay + s.adSpend + P.costs.fixedOpex + s.oneOffs + cs;
    const netBurn = opex + cogs - mrr;
    const cacEff = cacEffective(s, t);
    const newPaid = s.adSpend > 0 ? (s.adSpend / cacEff) * mQ : 0;
    const newSales = ramped(s, 'rep', t) * P.growth.repCustomersPerMonth * mQ;
    const newOrganic = (P.growth.organicBase + P.growth.organicPerCustomer * s.customers + s.organicBonus + (0, util_1.sum)(s, 'organicAdd', t)) * mQ;
    const newMult = s.newPermMult * (0, util_1.product)(s, 'newMult', t) * Math.max(0.2, (0, util_1.interp)(P.conversion, s.arpu / s.arpuRef));
    const newTotal = Math.max(0, (newPaid + newSales + newOrganic) * newMult * (1 + eps));
    const churn = churnRate(s, t);
    const churned = churn * s.customers;
    const { interest, principal } = debtService(s);
    let prepaidWithheld = 0;
    for (const c of s.prepaid)
        if (c.from <= t && t <= c.until)
            prepaidWithheld += c.monthly;
    prepaidWithheld = Math.min(prepaidWithheld, s.customers * s.arpu);
    let scheduledCash = 0;
    for (const x of s.scheduled)
        if (x.month === t && x.kind === 'cash')
            scheduledCash += x.value;
    const annual = (0, util_1.active)(s, 'annual', t).length > 0;
    const prepaidCount = annual ? newTotal * P.moves.annualShare : 0;
    const prepaidUpfront = prepaidCount * s.arpu * 12 * (1 - P.moves.annualDiscount);
    const engOut = Math.max(0, ramped(s, 'engineer', t) - (0, util_1.sum)(s, 'pilot', t));
    let qBump = 0;
    for (const x of s.scheduled)
        if (x.month === t && x.kind === 'quality')
            qBump += x.value;
    const burnout = s.foundersCut ? P.quality.burnout : 0;
    const qualityNext = (0, util_1.clamp)(s.quality + P.quality.perEngineer * engOut - P.quality.decay - burnout + qBump, 0, 100);
    const cashEnd = s.cash - netBurn - interest - principal - prepaidWithheld + scheduledCash + prepaidUpfront + s.raisedThisMonth;
    const runwayBurn = netBurn + interest + principal + prepaidWithheld;
    return {
        mrr, cogs, payroll: pay, opex, netBurn, debtInterest: interest, debtPrincipal: principal, prepaidWithheld, scheduledCash,
        prepaidUpfront, newPaid, newSales, newOrganic, newTotal, churn, churned, cacEff, gm, qualityNext, cashEnd, runwayBurn,
    };
}
const runwayMonths = (cash, burn) => (burn <= 0 ? Infinity : Math.max(0, cash) / burn);
exports.runwayMonths = runwayMonths;
/** Apply one month of the model to the state (mutates) and return its record. */
function applyMonth(s, eps) {
    const t = s.month;
    const m = monthMath(s, eps);
    const cashStart = s.cash;
    s.cash = (0, util_1.cents)(m.cashEnd);
    s.customers = Math.max(0, s.customers + m.newTotal - m.churned);
    s.quality = m.qualityNext;
    if (m.prepaidUpfront > 0) {
        const count = m.newTotal * P.moves.annualShare;
        s.prepaid.push({ monthly: count * s.arpu, from: t + 1, until: t + 12 });
    }
    if (s.debt) {
        s.debt.balance = (0, util_1.cents)(Math.max(0, s.debt.balance - m.debtPrincipal));
    }
    s.peakMrr = Math.max(s.peakMrr, m.mrr);
    const paidAndSales = m.newPaid + m.newSales;
    const salesPay = s.hires.filter((h) => h.role === 'rep' || h.role === 'marketer').reduce((a, h) => a + h.salary, 0);
    const ltv = m.churn > 0 ? (s.arpu * m.gm) / m.churn : Infinity;
    const cacBlended = paidAndSales > 0 ? (s.adSpend + salesPay) / paidAndSales : 0;
    const rec = {
        month: t,
        cashStart,
        cashEnd: s.cash,
        mrr: (0, util_1.cents)(m.mrr),
        netBurn: (0, util_1.cents)(m.netBurn),
        runwayBurn: (0, util_1.cents)(m.runwayBurn),
        customers: s.customers,
        newCustomers: m.newTotal,
        churned: m.churned,
        churnRate: m.churn,
        quality: s.quality,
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
        runway: (0, exports.runwayMonths)(s.cash, m.runwayBurn),
    };
    s.history.push(rec);
    s.oneOffs = 0;
    s.raisedThisMonth = 0;
    return rec;
}
/** MRR in a played month (1-based), or the current MRR for the month about to be played. */
function mrrAt(s, month) {
    if (month >= s.month)
        return (0, exports.mrrOf)(s);
    if (month < 1)
        return s.history.length ? s.history[0].mrr : (0, exports.mrrOf)(s);
    return s.history[month - 1].mrr;
}
/** Plain 3-month growth ratio G = MRR_t / MRR_{t-3}. */
function growthRatio(s) {
    const now = (0, exports.mrrOf)(s);
    const before = mrrAt(s, s.month - 3);
    return before > 0 ? now / before : 1;
}
/** Net burn of the last 3 played months divided by net new MRR over those months. */
function burnMultiple(s) {
    const now = (0, exports.mrrOf)(s);
    const before = mrrAt(s, s.month - 3);
    const delta = now - before;
    if (delta <= 0)
        return Infinity;
    let burn = 0;
    for (let m = s.month - 3; m < s.month; m++)
        if (m >= 1)
            burn += s.history[m - 1].netBurn;
    return Math.max(0, burn) / delta;
}
