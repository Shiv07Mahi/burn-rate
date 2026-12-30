import { PARAMS } from './params';
import { initialCapTable } from './captable';
import { monthMath } from './economics';
import { pickInt, pickOne, rng } from './rng';
import type { GameState } from './state';
import { DEFAULT_CONFIG, ERAS, MODES, type GameConfig } from './config';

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

export const DEFAULT_SEED = 'default';

/** Daily seed for a UTC date written as YYYY-MM-DD. */
export function dailySeed(isoDate: string): string {
  return `burnrate-${isoDate}`;
}

export const seedDate = (seed: string): string | null => {
  const m = /^burnrate-(\d{4}-\d{2}-\d{2})$/.exec(seed);
  return m ? m[1] : null;
};

export function baseState(seed: string, config: GameConfig = DEFAULT_CONFIG): GameState {
  const st = PARAMS.start;
  return {
    seed,
    config: { ...config },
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
    morale: PARAMS.morale.start,
    founders: st.founders,
    founderSalary: st.founderSalary,
    foundersCut: false,
    hires: Array.from({ length: st.engineers }, () => ({ role: 'engineer' as const, hiredMonth: -12, salary: PARAMS.costs.engineer })),
    adSpend: st.adSpend,
    cacBase: PARAMS.growth.cacBase,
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
    debtRate: ERAS[config.era].debtRate,
    roundsRaised: 0,
    failedRaises: 0,
    raiseAttempts: 0,
    cooldownUntil: 1,
    raisedThisMonth: 0,
    captable: initialCapTable(),
    stagesRaised: [],
    rivalNews: [],
    competitionMult: 1,
    complianceDelayed: false,
    eventFires: {},
    history: [],
    peakMrr: 0,
    log: [],
  };
}

/** A new game. The seed "default" uses the exact default parameters; any
 * other seed generates a company with small, seeded shifts to them. */
export function newGame(seed: string, config: GameConfig = DEFAULT_CONFIG): GameState {
  const s = baseState(seed, config);
  if (config.rival) s.rival = newGame(`${seed}|rival`, { ...config, rival: false });
  if (seed === DEFAULT_SEED) return s;
  const c = PARAMS.company;
  const r = rng(seed, 'company', 0);
  s.company = { name: `${pickOne(r, ADJ)}${pickOne(r, NOUN)}`, product: pickOne(r, PRODUCT) };
  s.arpu = pickInt(r, c.priceMin / 10, c.priceMax / 10) * 10;
  s.arpuRef = s.arpu;
  s.baseChurn = pickInt(r, c.churnMin * 400, c.churnMax * 400) / 400;
  s.customers = pickInt(r, c.customersMin, c.customersMax);
  const runwayTarget = c.runwayMin + r() * (c.runwayMax - c.runwayMin);
  const burn = monthMath(s, 0).runwayBurn;
  s.cash = MODES[config.mode].cash ?? Math.round((burn * runwayTarget) / 10_000) * 10_000;
  return s;
}
