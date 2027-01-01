// The campaign: ten levels that teach the game one idea at a time. Each
// level fixes the difficulty, market and length, and sets a goal. Meeting
// the goal earns one star; two harder targets earn the second and third.
// Every attempt gets a fresh company, so a level is a skill, not a puzzle
// you memorise.
import { ownership } from './captable';
import type { GameConfig } from './config';
import { mrrOf } from './economics';
import { LEVEL_MONTHS, type LevelId } from './level-ids';
import type { Result } from './score';
import type { GameState } from './state';

export interface Tracker {
  label: string;
  value: number;
  target: number;
  kind: 'usd' | 'count' | 'pct' | 'yes';
}

export interface StarRule {
  text: string;
  met: (s: GameState, r: Result) => boolean;
}

export interface LevelDef {
  id: LevelId;
  n: number;
  name: string;
  chapter: string;
  brief: string;
  /** The one idea this level teaches, shown before you start. */
  lesson: string;
  config: GameConfig;
  months: number;
  goal: StarRule;
  stars: [StarRule, StarRule];
  /** Progress towards the goal, for the bar on the play screen. */
  track: (s: GameState) => Tracker;
}

const alive = (r: Result) => r.outcome !== 'dead' && r.outcome !== 'fired';
const endMrr = (s: GameState) => mrrOf(s);
const startMrr = (s: GameState) => s.history[0] ? s.history[0].mrr : mrrOf(s);
const rivalMrr = (s: GameState) => (s.rival && !s.rival.over ? mrrOf(s.rival) : 0);
const profitable = (s: GameState) => s.history.some((h) => h.month >= 2 && h.netBurn <= 0);
const lastBurn = (s: GameState) => s.history[s.history.length - 1]?.netBurn ?? Infinity;
const k = (x: number) => (x >= 1_000_000 ? `$${x / 1_000_000}M` : `$${x / 1000}k`);

function mrrLevel(target: number, two: number, three: number) {
  return {
    goal: { text: `Reach ${k(target)} MRR by the last month`, met: (s: GameState, r: Result) => alive(r) && endMrr(s) >= target },
    stars: [
      { text: `${k(two)} MRR`, met: (s: GameState, r: Result) => alive(r) && endMrr(s) >= two },
      { text: `${k(three)} MRR`, met: (s: GameState, r: Result) => alive(r) && endMrr(s) >= three },
    ] as [StarRule, StarRule],
    track: (s: GameState): Tracker => ({ label: 'MRR goal', value: endMrr(s), target, kind: 'usd' }),
  };
}

const base = (mode: GameConfig['mode'], era: GameConfig['era'], level: LevelId, extra: Partial<GameConfig> = {}): GameConfig =>
  ({ mode, era, rival: false, sector: 'saas', level, ...extra });

const DEFS: Array<Omit<LevelDef, 'n' | 'chapter'> & { n?: number; chapter?: string }> = [
  {
    id: 'garage', name: 'Garage days', months: LEVEL_MONTHS.garage,
    brief: 'You just quit your job. You have a product, a few customers and a year of cash. Keep the lights on for 12 months.',
    lesson: 'Runway is cash divided by burn. Every hire and every ad dollar shortens it. Watch the fuse at the top.',
    config: base('easy', 'normal', 'garage'),
    goal: { text: 'Still in business at month 12', met: (_s, r) => alive(r) },
    stars: [
      { text: '$11k MRR at the end', met: (s, r) => alive(r) && endMrr(s) >= 11_000 },
      { text: '$18k MRR at the end', met: (s, r) => alive(r) && endMrr(s) >= 18_000 },
    ],
    track: (s) => ({ label: 'Months survived', value: s.month - 1, target: LEVEL_MONTHS.garage, kind: 'count' }),
  },
  {
    id: 'first_hundred', name: 'First hundred', months: LEVEL_MONTHS.first_hundred,
    brief: 'Investors keep asking how many customers you have. Get to 100 paying customers in 15 months.',
    lesson: 'New customers come from ads, sales reps and word of mouth. Churn takes them away again. Growth is the gap.',
    config: base('easy', 'normal', 'first_hundred'),
    goal: { text: '100 customers by month 15', met: (s, r) => alive(r) && Math.round(s.customers) >= 100 },
    stars: [
      { text: '140 customers', met: (s, r) => alive(r) && Math.round(s.customers) >= 140 },
      { text: '180 customers', met: (s, r) => alive(r) && Math.round(s.customers) >= 180 },
    ],
    track: (s) => ({ label: 'Customers', value: Math.round(s.customers), target: 100, kind: 'count' }),
  },
  {
    id: 'pricing', name: 'Price it right', months: LEVEL_MONTHS.pricing,
    brief: 'Now the real game: normal difficulty. Revenue is what counts. Reach $20k of monthly revenue in 18 months.',
    lesson: 'Revenue is customers times price. A price rise lifts MRR today and costs some churn. A better product earns the right to charge more.',
    config: base('medium', 'normal', 'pricing'),
    ...mrrLevel(20_000, 30_000, 45_000),
  },
  {
    id: 'seed', name: 'Raise the seed', months: LEVEL_MONTHS.seed,
    brief: 'Money is cheap and investors are hunting. Close a Seed round within 18 months without giving the company away.',
    lesson: 'VCs need $15k MRR and 25% growth over 3 months. Pitching takes 2 months. The headline valuation is not what you keep: read the term sheet.',
    config: base('medium', 'boom', 'seed'),
    goal: { text: 'Close a Seed round', met: (s, r) => alive(r) && s.stagesRaised.includes('Seed') },
    stars: [
      { text: 'Keep 60% or more', met: (s, r) => alive(r) && s.stagesRaised.includes('Seed') && ownership(s.captable, 'founders') >= 0.6 },
      { text: 'Keep 65% or more', met: (s, r) => alive(r) && s.stagesRaised.includes('Seed') && ownership(s.captable, 'founders') >= 0.65 },
    ],
    track: (s) => ({ label: 'Seed round', value: s.stagesRaised.includes('Seed') ? 1 : 0, target: 1, kind: 'yes' }),
  },
  {
    id: 'whale', name: 'The whale leaves', months: LEVEL_MONTHS.whale,
    brief: 'Half your revenue comes from one customer, and they leave in month 3. Survive 18 months and win the revenue back.',
    lesson: 'Concentration risk: one big customer is not a business. Replace them with many small ones before the cash runs out.',
    config: base('medium', 'normal', 'whale', { challenge: 'whale_leaves' }),
    goal: { text: 'Still in business at month 18', met: (_s, r) => alive(r) },
    stars: [
      { text: 'End above your starting MRR', met: (s, r) => alive(r) && endMrr(s) >= startMrr(s) },
      { text: 'End at 1.5x your starting MRR', met: (s, r) => alive(r) && endMrr(s) >= startMrr(s) * 1.5 },
    ],
    track: (s) => ({ label: 'Months survived', value: s.month - 1, target: LEVEL_MONTHS.whale, kind: 'count' }),
  },
  {
    id: 'default_alive', name: 'Default alive', months: LEVEL_MONTHS.default_alive,
    brief: 'Investors went quiet. Before month 24, make a month where revenue covers every cost, and still be standing at the end.',
    lesson: 'Default alive means you reach profit before the cash runs out, with no more funding. Cut what does not grow, keep what does.',
    config: base('medium', 'normal', 'default_alive'),
    goal: { text: 'A profitable month, and alive at month 24', met: (s, r) => alive(r) && profitable(s) },
    stars: [
      { text: 'Finish month 24 profitable', met: (s, r) => alive(r) && profitable(s) && lastBurn(s) <= 0 },
      { text: 'Without raising any money', met: (s, r) => alive(r) && profitable(s) && lastBurn(s) <= 0 && s.roundsRaised === 0 },
    ],
    track: (s) => ({ label: 'Profitable month', value: profitable(s) ? 1 : 0, target: 1, kind: 'yes' }),
  },
  {
    id: 'rival', name: 'Copycat', months: LEVEL_MONTHS.rival,
    brief: 'A well-funded copycat launched the same product. The better product wins the new customers. Out-earn them by month 24.',
    lesson: 'Quality decides market share against a rival. Engineers and features are how you win, as long as the burn does not kill you first.',
    config: base('medium', 'normal', 'rival', { rival: true, sector: 'fintech' }),
    goal: { text: 'More MRR than the rival at the end', met: (s, r) => alive(r) && endMrr(s) > rivalMrr(s) },
    stars: [
      { text: 'Double their MRR, or outlive them', met: (s, r) => alive(r) && endMrr(s) >= 2 * rivalMrr(s) },
      { text: 'Outlive them', met: (s, r) => alive(r) && !!s.rival && s.rival.over && s.rival.outcome === 'dead' },
    ],
    track: (s) => ({ label: 'Your MRR vs rival', value: endMrr(s), target: Math.max(1, rivalMrr(s)), kind: 'usd' }),
  },
  {
    id: 'winter', name: 'Funding winter', months: LEVEL_MONTHS.winter,
    brief: 'Hard mode in a rate-hike market. Shocks with no warning, and investors who want a path to profit. Stay alive for 24 months.',
    lesson: 'In a downturn the burn multiple matters more than growth: every dollar burned must buy new revenue.',
    config: base('hard', 'hikes', 'winter'),
    goal: { text: 'Still in business at month 24', met: (_s, r) => alive(r) },
    stars: [
      { text: '$30k MRR at the end', met: (s, r) => alive(r) && endMrr(s) >= 30_000 },
      { text: '$50k MRR at the end', met: (s, r) => alive(r) && endMrr(s) >= 50_000 },
    ],
    track: (s) => ({ label: 'Months survived', value: s.month - 1, target: LEVEL_MONTHS.winter, kind: 'count' }),
  },
  {
    id: 'series_a', name: 'The exit', months: LEVEL_MONTHS.series_a,
    brief: 'The full 36 months on normal difficulty. Build something worth buying and take real money home: $1M or more.',
    lesson: 'Your payout is what is left after debt and every investor preference. Series A needs $60k MRR, 33% growth over 3 months and a burn multiple under 3.',
    config: base('medium', 'normal', 'series_a'),
    goal: { text: 'Take home $1M or more', met: (_s, r) => alive(r) && r.founderPayout >= 1_000_000 },
    stars: [
      { text: 'Take home $3M or more', met: (_s, r) => alive(r) && r.founderPayout >= 3_000_000 },
      { text: 'Take home $6M or more', met: (_s, r) => alive(r) && r.founderPayout >= 6_000_000 },
    ],
    track: (s) => ({ label: 'Months survived', value: s.month - 1, target: LEVEL_MONTHS.series_a, kind: 'count' }),
  },
  {
    id: 'crash', name: 'The crash', months: LEVEL_MONTHS.crash,
    brief: 'Nightmare difficulty in a 2008-style crash. Churn spikes, shocks land most months and buyers lowball. Walk away with $250k or more.',
    lesson: 'Everything you learned, at once. Stay lean, fix churn first, and only raise when the numbers clear the bar with room to spare.',
    config: base('brutal', 'crash', 'crash'),
    goal: { text: 'Take home $250k or more', met: (_s, r) => alive(r) && r.founderPayout >= 250_000 },
    stars: [
      { text: 'Take home $1M or more', met: (_s, r) => alive(r) && r.founderPayout >= 1_000_000 },
      { text: 'Take home $2M or more', met: (_s, r) => alive(r) && r.founderPayout >= 2_000_000 },
    ],
    track: (s) => ({ label: 'Months survived', value: s.month - 1, target: LEVEL_MONTHS.crash, kind: 'count' }),
  },
];

/** Play order, easiest first, checked with the level simulation. */
const ORDER: LevelId[] = ['garage', 'first_hundred', 'pricing', 'whale', 'seed', 'rival', 'winter', 'default_alive', 'series_a', 'crash'];
const CHAPTERS = ['Chapter 1 · The garage', 'Chapter 1 · The garage', 'Chapter 2 · Product market fit', 'Chapter 2 · Product market fit', 'Chapter 2 · Product market fit',
  'Chapter 3 · The hard years', 'Chapter 3 · The hard years', 'Chapter 3 · The hard years', 'Chapter 4 · The endgame', 'Chapter 4 · The endgame'];

export const LEVELS: LevelDef[] = ORDER.map((id, i) => ({ ...DEFS.find((d) => d.id === id)!, n: i + 1, chapter: CHAPTERS[i] }));

export const LEVEL_BY_ID: Record<string, LevelDef> = Object.fromEntries(LEVELS.map((l) => [l.id, l]));

/** Stars for a finished level game: 0 if the goal was missed, else 1 to 3. */
export function levelStars(level: LevelDef, s: GameState, r: Result): number {
  if (!level.goal.met(s, r)) return 0;
  return 1 + (level.stars[0].met(s, r) ? 1 : 0) + (level.stars[1].met(s, r) ? 1 : 0);
}

/** A fresh seed for one attempt at a level. */
export const levelSeed = (id: string, salt: string) => `level-${id}-${salt}`;

/** Level n is open once level n-1 has at least one star. */
export function levelUnlocked(stars: Record<string, number>, n: number): boolean {
  if (n <= 1) return true;
  const prev = LEVELS[n - 2];
  return (stars[prev.id] ?? 0) >= 1;
}

export const MAX_STARS = LEVELS.length * 3;
export const totalStars = (stars: Record<string, number>) => LEVELS.reduce((a, l) => a + Math.min(3, stars[l.id] ?? 0), 0);
