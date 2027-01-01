// Badges earned over a game, computed from the final state and its history.
import { ownership } from './captable';
import { gameMonths } from './level-ids';
import { PARAMS } from './params';
import type { Result } from './score';
import type { GameState } from './state';

export interface Badge {
  id: string;
  name: string;
  text: string;
}

export const BADGES: Badge[] = [
  { id: 'default_alive', name: 'Default alive', text: 'A month where revenue covered every cost' },
  { id: 'ramen', name: 'Ramen profitable', text: 'Default alive with founders on salary' },
  { id: 'seed', name: 'Seeded', text: 'Raised a Seed round' },
  { id: 'series_a', name: 'Series A', text: 'Raised a Series A' },
  { id: 'series_b', name: 'Series B', text: 'Raised a Series B' },
  { id: 'bootstrapped', name: 'Bootstrapped', text: 'Reached month 36 without raising' },
  { id: 'survivor', name: 'Survivor', text: 'Reached month 36' },
  { id: 'exit', name: 'Exit', text: 'Sold the company' },
  { id: 'phoenix', name: 'Phoenix', text: 'Fell under 3 months of runway and lived' },
  { id: 'majority', name: 'Still in charge', text: 'Kept over 50% of the company to the end' },
  { id: 'eight_figures', name: 'Eight figures', text: 'Walked away with $10M or more' },
  { id: 'dream_team', name: 'Dream team', text: 'Finished with morale of 80 or more' },
];

export function earnedBadges(s: GameState, r: Result): Badge[] {
  const got = new Set<string>();
  const alive = r.outcome !== 'dead';
  const full = gameMonths(s.config) === PARAMS.months; // month-36 badges only count in a full game
  for (const h of s.history) {
    if (h.netBurn <= 0) got.add('default_alive');
  }
  if (got.has('default_alive') && !s.foundersCut && s.history.some((h) => h.netBurn <= 0)) got.add('ramen');
  if (s.stagesRaised.includes('Seed')) got.add('seed');
  if (s.stagesRaised.includes('Series A')) got.add('series_a');
  if (s.stagesRaised.includes('Series B')) got.add('series_b');
  if (full && (r.outcome === 'survivor' || r.outcome === 'zombie' || r.outcome === 'ipo') && s.stagesRaised.length === 0) got.add('bootstrapped');
  if (full && (r.outcome === 'survivor' || r.outcome === 'zombie' || r.outcome === 'ipo')) got.add('survivor');
  if (r.outcome === 'acquired') got.add('exit');
  if (alive && s.history.some((h) => h.runway < 3)) got.add('phoenix');
  if (alive && ownership(s.captable, 'founders') > 0.5) got.add('majority');
  if (r.founderPayout >= 10_000_000) got.add('eight_figures');
  if (alive && s.morale >= 80) got.add('dream_team');
  return BADGES.filter((b) => got.has(b.id));
}
