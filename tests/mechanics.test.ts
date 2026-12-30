import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { advise, beginTurn, earnedBadges, finalize, marketBar, newGame, playGame, resolve, dailySeed, PARAMS } from '../src/engine';

describe('morale', () => {
  it('drops every month while founders are unpaid', () => {
    let s = newGame(dailySeed('2027-07-01'));
    s = { ...s, foundersCut: true };
    const start = s.morale;
    for (let i = 0; i < 3 && !s.over; i++) {
      const t = beginTurn(s);
      s = resolve(s, { moves: [], event: t.event?.choices ? 'A' : undefined, sheet: t.sheets ? -1 : undefined }, t);
    }
    expect(s.morale).toBeLessThan(start);
  });

  it('stays between 0 and 100', () => {
    const golden = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8'));
    for (const st of playGame(golden.seed, golden.decisions, golden.config).states) {
      expect(st.morale).toBeGreaterThanOrEqual(0);
      expect(st.morale).toBeLessThanOrEqual(100);
    }
  });
});

describe('market bar', () => {
  it('rises every month', () => {
    expect(marketBar(1)).toBe(PARAMS.quality.marketBarStart + PARAMS.quality.marketBarPerMonth);
    expect(marketBar(36)).toBeGreaterThan(marketBar(12));
  });
});

describe('advisor and badges', () => {
  it('gives month 1 advice and badges for a finished game', () => {
    const s = newGame(dailySeed('2027-07-02'));
    expect(advise(s, beginTurn(s)).title).toBe('Month 1');
    const golden = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8'));
    const final = playGame(golden.seed, golden.decisions, golden.config).final;
    const ids = earnedBadges(final, finalize(final)).map((b) => b.id);
    expect(ids).toContain('survivor');
    expect(ids).toContain('seed');
  });
});
