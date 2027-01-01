// Campaign level ids and their lengths, kept apart from the level
// definitions so config, moves and the game loop can use them without cycles.
import { PARAMS } from './params';

/** Months each level lasts, in play order (levels.ts holds the order too). */
export const LEVEL_MONTHS = {
  garage: 12,
  first_hundred: 15,
  pricing: 18,
  whale: 18,
  seed: 18,
  rival: 24,
  winter: 24,
  default_alive: 24,
  series_a: 36,
  crash: 36,
} as const;

export type LevelId = keyof typeof LEVEL_MONTHS;
export const LEVEL_IDS = Object.keys(LEVEL_MONTHS) as string[];

/** How many months this game lasts: a level's length, or the full 36. */
export function gameMonths(config: { level?: string } | undefined): number {
  const id = config?.level;
  return id && id in LEVEL_MONTHS ? LEVEL_MONTHS[id as LevelId] : PARAMS.months;
}
