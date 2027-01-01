import { PARAMS } from './params';
import { initialCapTable } from './captable';
import { monthMath } from './economics';
import { pickInt, pickOne, rng } from './rng';
import type { GameState } from './state';
import { DEFAULT_CONFIG, ERAS, MODES, SECTORS, TRAIT_IDS, type GameConfig } from './config';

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

/** Daily seed for a UTC date written as YYYY-MM-DD. The server adds a
 * secret key on the day, so nobody can solve tomorrow's company today. */
export function dailySeed(isoDate: string, key = ''): string {
  return key ? `burnrate-${isoDate}-${key}` : `burnrate-${isoDate}`;
}

export const seedDate = (seed: string): string | null => {
  const m = /^burnrate-(\d{4}-\d{2}-\d{2})(?:-[a-z0-9]{6,16})?$/.exec(seed);
  return m ? m[1] : null;
};

/** Weekly challenge seed, like weekly-2027-W03 or weekly-2027-W03-abc123. */
export function weeklySeed(week: string, key = ''): string {
  return key ? `weekly-${week}-${key}` : `weekly-${week}`;
}

export const seedWeek = (seed: string): string | null => {
  const m = /^weekly-(\d{4}-W\d{2})(?:-[a-z0-9]{6,16})?$/.exec(seed);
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
    trait: 'none',
    flags: {},
    unpaidMonths: 0,
    savings: PARAMS.founders.savings,
    pivoted: false,
    vcMemory: {},
    stagnationStrikes: 0,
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
  const sec = SECTORS[config.sector ?? 'saas'];
  const name = `${pickOne(r, ADJ)}${pickOne(r, NOUN)}`;
  const product = pickOne(r, PRODUCT);
  s.company = { name, product: sec.products.length ? pickOne(r, sec.products) : product };
  s.arpu = Math.max(5, Math.round((pickInt(r, c.priceMin / 10, c.priceMax / 10) * 10 * sec.arpuMult) / 5) * 5);
  s.arpuRef = s.arpu;
  s.baseChurn = (pickInt(r, c.churnMin * 400, c.churnMax * 400) / 400) * sec.churnMult;
  s.customers = Math.round(pickInt(r, c.customersMin, c.customersMax) * sec.customersMult);
  s.grossMargin = sec.grossMargin;
  s.cacBase = s.cacBase * sec.cacMult;
  s.organicBonus += sec.organicAdd;
  const runwayTarget = c.runwayMin + r() * (c.runwayMax - c.runwayMin);

  // A quirk for this company.
  const tr = rng(seed, 'trait', 0);
  s.trait = config.challenge ? 'none' : TRAIT_IDS[Math.floor(tr() * TRAIT_IDS.length)];
  if (s.trait === 'whale') s.enterpriseMrr = Math.round((s.customers * s.arpu * 0.4) / 0.6);
  if (s.trait === 'great_product') { s.quality = 80; s.adSpend = 0; s.organicBonus = Math.max(0, s.organicBonus - 1); }
  if (s.trait === 'viral') { s.organicBonus += 2; s.baseChurn *= 1.3; }
  if (s.trait === 'expensive_team') { s.quality += 12; s.hires = s.hires.map((h) => ({ ...h, salary: Math.round(h.salary * 1.3) })); }
  if (s.trait === 'lean') { s.adSpend = Math.round(s.adSpend / 2); }

  const burn = monthMath(s, 0).runwayBurn;
  s.cash = MODES[config.mode].cash ?? Math.round((burn * runwayTarget) / 10_000) * 10_000;
  if (s.trait === 'lean') s.cash = Math.round((s.cash * 0.8) / 10_000) * 10_000;
  if (config.challenge) applyChallenge(s, config.challenge);
  if (config.level) applyLevel(s, config.level);
  return s;
}

/** Small starting tweaks that make a campaign level play the way it teaches. */
function applyLevel(s: GameState, id: string) {
  if (id === 'whale') s.cash = Math.round((s.cash * 1.4) / 1_000) * 1_000;
  if (id === 'winter') s.cash = 500_000;
  if (id === 'crash') s.cash = 600_000;
}

/** Starting positions for the weekly crisis challenges. */
function applyChallenge(s: GameState, id: string) {
  const burnOf = () => monthMath(s, 0).runwayBurn;
  if (id === 'series_a_fell') {
    s.customers *= 3;
    s.hires.push({ role: 'engineer', hiredMonth: -6, salary: PARAMS.costs.engineer, name: 'Priya', trait: 'steady' });
    s.hires.push({ role: 'rep', hiredMonth: -6, salary: PARAMS.costs.salesRep, name: 'Marcus', trait: 'steady' });
    s.adSpend = 15_000;
    s.failedRaises = 1;
    s.cooldownUntil = 4;
    s.morale = 45;
    s.cash = Math.round(burnOf() * 4);
  } else if (id === 'whale_leaves') {
    s.enterpriseMrr = s.customers * s.arpu;
    s.scheduled.push({ month: 3, kind: 'whaleLeaves', value: 0, source: 'The whale' });
    s.cash = Math.round(burnOf() * 9);
  } else if (id === 'crash_landing') {
    s.customers *= 2;
    s.hires.push({ role: 'engineer', hiredMonth: -6, salary: PARAMS.costs.engineer, name: 'Lena', trait: 'steady' });
    s.cash = Math.round(burnOf() * 10);
  } else if (id === 'solo_founder') {
    s.founders = 1;
    s.hires = [];
    s.quality = 28;
    s.morale = 50;
    s.cash = Math.round(burnOf() * 14);
  } else if (id === 'blitzscale') {
    s.customers *= 4;
    s.adSpend = 30_000;
    s.cacBase *= 1.3;
    s.hires.push({ role: 'marketer', hiredMonth: -6, salary: PARAMS.costs.marketer, name: 'Jo', trait: 'steady' });
    s.cash = Math.round(burnOf() * 6);
  }
  s.cash = Math.round(s.cash / 1_000) * 1_000;
}
