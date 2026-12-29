"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedDate = exports.DEFAULT_SEED = void 0;
exports.dailySeed = dailySeed;
exports.baseState = baseState;
exports.newGame = newGame;
const params_1 = require("./params");
const captable_1 = require("./captable");
const economics_1 = require("./economics");
const rng_1 = require("./rng");
const ADJ = ['Quiet', 'Bright', 'Lumen', 'Orbit', 'Cedar', 'Signal', 'Harbor', 'Vector', 'Atlas', 'Pilot', 'Mosaic', 'Copper', 'Nimbus', 'Ledger', 'Kite', 'Folio'];
const NOUN = ['Desk', 'Stack', 'Loop', 'Works', 'Base', 'Flow', 'Layer', 'Hub', 'Grid', 'Lane', 'Forge', 'Board', 'Path', 'Shelf'];
const PRODUCT = [
    'Scheduling software for physio clinics',
    'Invoicing for freelance designers',
    'Inventory tracking for small breweries',
    'Shift planning for restaurant groups',
    'Contract review for property managers',
    'Booking and payments for driving schools',
    'Expense reports for construction crews',
    'Customer support inbox for online shops',
    'Compliance checklists for dental practices',
    'Lead tracking for wedding photographers',
    'Payroll prep for nail salons',
    'Route planning for local couriers',
];
exports.DEFAULT_SEED = 'default';
/** Daily seed for a UTC date written as YYYY-MM-DD. */
function dailySeed(isoDate) {
    return `burnrate-${isoDate}`;
}
const seedDate = (seed) => {
    const m = /^burnrate-(\d{4}-\d{2}-\d{2})$/.exec(seed);
    return m ? m[1] : null;
};
exports.seedDate = seedDate;
function baseState(seed) {
    const st = params_1.PARAMS.start;
    return {
        seed,
        month: 1,
        over: false,
        company: { name: 'Default Co', product: 'B2B software, sold per customer per month' },
        cash: st.cash,
        customers: st.customers,
        arpu: st.arpu,
        arpuRef: st.arpu,
        grossMargin: st.grossMargin,
        baseChurn: st.baseChurn,
        quality: st.quality,
        founders: st.founders,
        founderSalary: st.founderSalary,
        foundersCut: false,
        hires: Array.from({ length: st.engineers }, () => ({ role: 'engineer', hiredMonth: -12, salary: params_1.PARAMS.costs.engineer })),
        adSpend: st.adSpend,
        cacBase: params_1.PARAMS.growth.cacBase,
        organicBonus: 0,
        newPermMult: 1,
        churnPermMult: 1,
        enterpriseMrr: 0,
        partnerships: 0,
        effects: [],
        scheduled: [],
        prepaid: [],
        oneOffs: 0,
        debtTaken: false,
        debtRate: params_1.PARAMS.moves.debtRate,
        roundsRaised: 0,
        failedRaises: 0,
        raiseAttempts: 0,
        cooldownUntil: 1,
        raisedThisMonth: 0,
        captable: (0, captable_1.initialCapTable)(),
        stagesRaised: [],
        complianceDelayed: false,
        eventFires: {},
        history: [],
        peakMrr: 0,
        log: [],
    };
}
/** A new game. The seed "default" uses the exact default parameters; any
 * other seed generates a company with small, seeded shifts to them. */
function newGame(seed) {
    const s = baseState(seed);
    if (seed === exports.DEFAULT_SEED)
        return s;
    const c = params_1.PARAMS.company;
    const r = (0, rng_1.rng)(seed, 'company', 0);
    s.company = { name: `${(0, rng_1.pickOne)(r, ADJ)}${(0, rng_1.pickOne)(r, NOUN)}`, product: (0, rng_1.pickOne)(r, PRODUCT) };
    s.arpu = (0, rng_1.pickInt)(r, c.priceMin / 10, c.priceMax / 10) * 10;
    s.arpuRef = s.arpu;
    s.baseChurn = (0, rng_1.pickInt)(r, c.churnMin * 400, c.churnMax * 400) / 400;
    s.customers = (0, rng_1.pickInt)(r, c.customersMin, c.customersMax);
    const runwayTarget = c.runwayMin + r() * (c.runwayMax - c.runwayMin);
    const burn = (0, economics_1.monthMath)(s, 0).runwayBurn;
    s.cash = Math.round((burn * runwayTarget) / 10_000) * 10_000;
    return s;
}
