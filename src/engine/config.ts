// Game modes and market eras. Eras are stylised scenarios inspired by
// real periods, not historical data.
import { cyrb128 } from './rng';
import { LEVEL_IDS } from './level-ids';

export type Mode = 'easy' | 'medium' | 'hard' | 'brutal';
export type Era = 'normal' | 'boom' | 'hikes' | 'crash';

export interface GameConfig {
  mode: Mode;
  era: Era;
  /** A computer-run rival startup chasing the same customers. */
  rival: boolean;
  /** Missing means B2B software. */
  sector?: Sector;
  /** A weekly crisis challenge id. */
  challenge?: string;
  /** A campaign level id. Levels set their own length and goal. */
  level?: string;
}

export const DEFAULT_CONFIG: GameConfig = { mode: 'medium', era: 'normal', rival: false };

export interface ModeDef {
  name: string;
  title: string;
  blurb: string;
  cash: number | null; // null: daily company sets cash for 16 to 20 months of runway
  eventChance: number;
  calmMonths: number; // only good events in these first months
  shockChance: number; // unannounced shocks after your moves
  vcChanceAdd: number;
  valuationMult: number;
  maxBurnMultiple: number; // every round also needs a burn multiple at or under this
  gateGAdd: number;
  explain: boolean; // the advisor explains every move card
  churnMult?: number; // missing means 1
}

export const MODES: Record<Mode, ModeDef> = {
  easy: {
    name: 'Easy', title: 'Garage',
    blurb: '$700k in the bank, a calm first 6 months, and the advisor explains every move.',
    cash: 700_000, eventChance: 0.3, calmMonths: 6, shockChance: 0, vcChanceAdd: 0.1, valuationMult: 1, maxBurnMultiple: Infinity, gateGAdd: 0, explain: true,
  },
  medium: {
    name: 'Medium', title: 'Seed',
    blurb: 'The standard game: about 18 months of runway and a market that does not care about you.',
    cash: null, eventChance: 0.45, calmMonths: 0, shockChance: 0, vcChanceAdd: 0, valuationMult: 1, maxBurnMultiple: Infinity, gateGAdd: 0, explain: false,
  },
  hard: {
    name: 'Hard', title: 'Funding winter',
    blurb: '$400k, investors who want a path to profit, and shocks that hit without warning.',
    cash: 400_000, eventChance: 0.5, calmMonths: 0, shockChance: 0.15, vcChanceAdd: -0.1, valuationMult: 0.8, maxBurnMultiple: 2, gateGAdd: 0.05, explain: false,
  },
  brutal: {
    name: 'Nightmare', title: 'Down round',
    blurb: '$350k, shocks one month in five, customers who leave at the first excuse, and investors who only fund a path to profit.',
    cash: 350_000, eventChance: 0.55, calmMonths: 0, shockChance: 0.2, vcChanceAdd: -0.15, valuationMult: 0.7, maxBurnMultiple: 1.5, gateGAdd: 0.08, explain: false, churnMult: 1.1,
  },
};

export interface EraDef {
  name: string;
  short: string;
  blurb: string;
  cacMult: number;
  newMult: number;
  churnMult: number;
  valuationMult: number;
  vcChanceAdd: number;
  debtRate: number;
  exitMult: number;
}

export const ERAS: Record<Era, EraDef> = {
  normal: { name: 'Normal market', short: 'Normal', blurb: 'Nothing special. Your numbers do the talking.', cacMult: 1, newMult: 1, churnMult: 1, valuationMult: 1, vcChanceAdd: 0, debtRate: 0.12, exitMult: 1 },
  boom: { name: '2021-style boom', short: 'Boom', blurb: 'Cheap money. Ads convert, VCs pay up and buyers are keen. Easy to raise, easy to overspend.', cacMult: 0.85, newMult: 1.1, churnMult: 0.95, valuationMult: 1.5, vcChanceAdd: 0.15, debtRate: 0.1, exitMult: 1.3 },
  hikes: { name: '2022-style rate hikes', short: 'Rate hikes', blurb: 'Money got expensive. Ads cost more, debt costs 16% and valuations shrink.', cacMult: 1.15, newMult: 0.95, churnMult: 1.05, valuationMult: 0.65, vcChanceAdd: -0.1, debtRate: 0.16, exitMult: 0.8 },
  crash: { name: '2008-style crash', short: 'Crash', blurb: 'Customers cut budgets and churn spikes. VCs barely write cheques and buyers lowball.', cacMult: 1.1, newMult: 0.8, churnMult: 1.25, valuationMult: 0.5, vcChanceAdd: -0.2, debtRate: 0.14, exitMult: 0.6 },
};

export const MODE_IDS = Object.keys(MODES) as Mode[];
export const ERA_IDS = Object.keys(ERAS) as Era[];

/** Today's market for the daily runs: the same for everyone on a UTC date. */
export function dailyEra(isoDate: string): Era {
  const x = cyrb128(`era|${isoDate}`)[0] % 10;
  if (x < 4) return 'normal';
  if (x < 6) return 'boom';
  if (x < 8) return 'hikes';
  return 'crash';
}

export const dailyConfig = (mode: Mode, isoDate: string): GameConfig => ({ mode, era: dailyEra(isoDate), rival: false, sector: dailySector(isoDate) });
export const weeklyConfig = (week: string): GameConfig => ({ mode: 'medium', era: weeklyChallenge(week).id === 'crash_landing' ? 'crash' : 'normal', rival: false, challenge: weeklyChallenge(week).id });

export function isConfig(x: unknown): x is GameConfig {
  if (!x || typeof x !== 'object') return false;
  const c = x as Record<string, unknown>;
  return (MODE_IDS as string[]).includes(c.mode as string) && (ERA_IDS as string[]).includes(c.era as string) && typeof c.rival === 'boolean'
    && (c.sector === undefined || (SECTOR_IDS as string[]).includes(c.sector as string))
    && (c.challenge === undefined || CHALLENGES.some((x) => x.id === c.challenge))
    && (c.level === undefined || (typeof c.level === 'string' && LEVEL_IDS.includes(c.level)));
}

// ---------- Sectors and company traits ----------

export type Sector = 'saas' | 'consumer' | 'fintech' | 'hardware';

export interface SectorDef {
  name: string;
  blurb: string;
  arpuMult: number;
  customersMult: number;
  churnMult: number;
  grossMargin: number;
  cacMult: number;
  organicAdd: number;
  valuationMult: number;
  products: string[];
}

export const SECTORS: Record<Sector, SectorDef> = {
  saas: {
    name: 'B2B software', blurb: 'Steady subscriptions from small businesses. The classic startup.',
    arpuMult: 1, customersMult: 1, churnMult: 1, grossMargin: 0.75, cacMult: 1, organicAdd: 0, valuationMult: 1, products: [],
  },
  consumer: {
    name: 'Consumer app', blurb: 'Cheap plans, lots of users, cheap ads, and people leave fast. Growth is easy, keeping users is not.',
    arpuMult: 0.12, customersMult: 8, churnMult: 1.6, grossMargin: 0.7, cacMult: 0.14, organicAdd: 4, valuationMult: 0.85,
    products: ['Habit tracker for runners', 'Meal planning app for students', 'Language practice app for commuters', 'Budgeting app for couples'],
  },
  fintech: {
    name: 'Fintech', blurb: 'Bigger contracts and sticky customers, thinner margins, and VCs love it. Regulators do not.',
    arpuMult: 1.5, customersMult: 0.8, churnMult: 0.7, grossMargin: 0.6, cacMult: 1.4, organicAdd: 0, valuationMult: 1.2,
    products: ['Payments for independent gyms', 'Cash flow forecasting for agencies', 'Payroll cards for gig workers', 'Invoice financing for wholesalers'],
  },
  hardware: {
    name: 'Hardware', blurb: 'Expensive devices with a subscription. Customers rarely leave, but every unit costs you, and VCs pay less for it.',
    arpuMult: 2, customersMult: 0.6, churnMult: 0.55, grossMargin: 0.45, cacMult: 1.8, organicAdd: 0, valuationMult: 0.6,
    products: ['Smart sensors for cold storage', 'Connected scales for bakeries', 'Air quality monitors for schools', 'Tracking tags for rental bikes'],
  },
};

export const SECTOR_IDS = Object.keys(SECTORS) as Sector[];

export type Trait = 'none' | 'whale' | 'great_product' | 'viral' | 'expensive_team' | 'lean';

export const TRAITS: Record<Trait, { name: string; blurb: string }> = {
  none: { name: 'No quirks', blurb: 'A normal company. Your choices make the difference.' },
  whale: { name: 'One whale customer', blurb: 'One big customer pays 40% of your revenue. Lose them and it hurts.' },
  great_product: { name: 'Great product, no sales', blurb: 'The product is excellent, but nobody has ever sold it and you spend nothing on ads.' },
  viral: { name: 'Viral but leaky', blurb: 'Word of mouth brings people in. Plenty of them leave again.' },
  expensive_team: { name: 'Expensive team', blurb: 'Senior engineers: better product, bigger payroll.' },
  lean: { name: 'Lean start', blurb: 'Less cash in the bank, and a cheaper company to run.' },
};

export const TRAIT_IDS = Object.keys(TRAITS) as Trait[];

/** Today's sector for the daily runs. Mostly B2B software, with the others mixed in. */
export function dailySector(isoDate: string): Sector {
  const x = cyrb128(`sector|${isoDate}`)[1] % 10;
  if (x < 5) return 'saas';
  if (x < 7) return 'consumer';
  if (x < 9) return 'fintech';
  return 'hardware';
}

// ---------- Weekly crisis challenges ----------

export interface ChallengeDef {
  id: string;
  name: string;
  brief: string;
}

export const CHALLENGES: ChallengeDef[] = [
  { id: 'series_a_fell', name: 'The Series A fell through', brief: 'Your lead investor pulled out. You have 4 months of cash, a bigger team than you can afford, and investors who heard. Survive to month 36.' },
  { id: 'whale_leaves', name: 'The whale is leaving', brief: 'Half your revenue comes from one customer, and they just gave notice for month 3. Replace them before the cash runs out.' },
  { id: 'crash_landing', name: 'Crash landing', brief: 'You raised at the top. Now the market has crashed, VCs are gone and churn is climbing. Make it to month 36.' },
  { id: 'solo_founder', name: 'Solo founder', brief: 'Your co-founder left with the best engineer. The product is behind and you are on your own. Rebuild it.' },
  { id: 'blitzscale', name: 'Blitzscale hangover', brief: 'You grew fast on ad money. Now ads are expensive, burn is huge and you have 6 months. Find a profitable shape.' },
];

/** Days since 1970-01-01 for a civil date, without the clock or Date. */
function daysFromCivil(y: number, m: number, d: number): number {
  y -= m <= 2 ? 1 : 0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** ISO week label, like 2027-W03, for a date written as YYYY-MM-DD. */
export function isoWeek(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const days = daysFromCivil(y, m, d);
  const weekday = (((days + 3) % 7) + 7) % 7; // Monday = 0
  const thursday = days - weekday + 3;
  // The ISO year is the year of that Thursday.
  let ty = y;
  if (thursday < daysFromCivil(y, 1, 1)) ty = y - 1;
  else if (thursday >= daysFromCivil(y + 1, 1, 1)) ty = y + 1;
  const week = Math.floor((thursday - daysFromCivil(ty, 1, 1)) / 7) + 1;
  return `${ty}-W${String(week).padStart(2, '0')}`;
}

export function weeklyChallenge(week: string): ChallengeDef {
  return CHALLENGES[cyrb128(`challenge|${week}`)[2] % CHALLENGES.length];
}
