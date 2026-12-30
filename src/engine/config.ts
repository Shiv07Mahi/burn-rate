// Game modes and market eras. Eras are stylised scenarios inspired by
// real periods, not historical data.
import { cyrb128 } from './rng';

export type Mode = 'easy' | 'medium' | 'hard';
export type Era = 'normal' | 'boom' | 'hikes' | 'crash';

export interface GameConfig {
  mode: Mode;
  era: Era;
  /** A computer-run rival startup chasing the same customers. */
  rival: boolean;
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
}

export const MODES: Record<Mode, ModeDef> = {
  easy: {
    name: 'Easy', title: 'Garage',
    blurb: '$1M in the bank, a calm first 6 months, and the advisor explains every move.',
    cash: 1_000_000, eventChance: 0.3, calmMonths: 6, shockChance: 0, vcChanceAdd: 0.1, valuationMult: 1, maxBurnMultiple: Infinity, gateGAdd: 0, explain: true,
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

export const dailyConfig = (mode: Mode, isoDate: string): GameConfig => ({ mode, era: dailyEra(isoDate), rival: false });

export function isConfig(x: unknown): x is GameConfig {
  if (!x || typeof x !== 'object') return false;
  const c = x as Record<string, unknown>;
  return (MODE_IDS as string[]).includes(c.mode as string) && (ERA_IDS as string[]).includes(c.era as string) && typeof c.rival === 'boolean';
}
