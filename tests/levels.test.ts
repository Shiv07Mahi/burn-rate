import { describe, expect, it } from 'vitest';
import {
  LEVELS, LEVEL_IDS, MODES, beginTurn, expertPolicy, finalize, gameMonths, isConfig, levelSeed, levelStars, levelUnlocked, newGame, resolve, totalStars, type GameState,
} from '../src/engine';
import { EMPTY_PROGRESS, mergeProgress } from '../server/auth';

function playOut(s: GameState, policy = expertPolicy) {
  while (!s.over) {
    const t = beginTurn(s);
    s = resolve(s, policy(s, t), t);
  }
  return s;
}

describe('campaign levels', () => {
  it('has ten levels, numbered in order, with valid configs', () => {
    expect(LEVELS).toHaveLength(10);
    LEVELS.forEach((l, i) => {
      expect(l.n).toBe(i + 1);
      expect(isConfig(l.config)).toBe(true);
      expect(gameMonths(l.config)).toBe(l.months);
    });
    expect(new Set(LEVEL_IDS)).toEqual(new Set(LEVELS.map((l) => l.id)));
  });

  it('ends a level game at the level length, and rates it 0 to 3 stars', () => {
    const l = LEVELS[0];
    const s = playOut(newGame(levelSeed(l.id, 'test1'), l.config));
    const r = finalize(s);
    expect(s.history.length).toBeLessThanOrEqual(l.months);
    if (r.outcome !== 'dead') expect(s.history.length).toBe(l.months);
    const stars = levelStars(l, s, r);
    expect(stars).toBeGreaterThanOrEqual(0);
    expect(stars).toBeLessThanOrEqual(3);
  });

  it('opens each level after the one before it', () => {
    expect(levelUnlocked({}, 1)).toBe(true);
    expect(levelUnlocked({}, 2)).toBe(false);
    expect(levelUnlocked({ garage: 1 }, 2)).toBe(true);
    expect(totalStars({ garage: 3, first_hundred: 2, made_up: 3 })).toBe(5);
  });

  it('keeps full games at 36 months', () => {
    expect(gameMonths({})).toBe(36);
    expect(gameMonths({ level: 'nope' })).toBe(36);
    expect(isConfig({ mode: 'medium', era: 'normal', rival: false, level: 'nope' })).toBe(false);
  });

  it('plays Nightmare with its own cash', () => {
    expect(newGame('burnrate-2027-08-01', { mode: 'brutal', era: 'normal', rival: false }).cash).toBe(MODES.brutal.cash);
  });
});

describe('account sync of campaign stars', () => {
  it('keeps the best stars per level and drops junk', () => {
    const a = mergeProgress({ ...EMPTY_PROGRESS }, { levels: { garage: 2, pricing: 9, made_up: 3 } });
    expect(a.levels).toEqual({ garage: 2 });
    const b = mergeProgress(a, { levels: { garage: 1, first_hundred: 3 } });
    expect(b.levels).toEqual({ garage: 2, first_hundred: 3 });
  });

  it('accepts campaign runs in history', () => {
    const today = new Date().toISOString().slice(0, 10);
    const p = mergeProgress({ ...EMPTY_PROGRESS }, { history: [{ id: 'x1', date: today, kind: 'campaign', mode: 'easy', seed: 'level-first_hundred-abc', company: 'KiteFlow', outcome: 'survivor', payout: 1, month: 15, peakMrr: 9000, level: 'first_hundred', stars: 2 }] });
    expect(p.history[0]).toMatchObject({ kind: 'campaign', level: 'first_hundred', stars: 2 });
  });

  it('still reads an account saved before the campaign existed', () => {
    const old = { ...EMPTY_PROGRESS } as Record<string, unknown>;
    delete old.levels;
    const p = mergeProgress(old as never, { best: { brutal: 500 } });
    expect(p.levels).toEqual({});
    expect(p.best.brutal).toBe(500);
  });
});
