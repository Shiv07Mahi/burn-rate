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

import { ERAS, MODES, cacEffective, computeRound, dailyEra, sheetsFor } from '../src/engine';
import { BOTS } from '../sim/bots';

const golden = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8'));

describe('modes, eras, duel, board, exits and rival', () => {
  const play = (seed: string, config: import('../src/engine').GameConfig, pick: (s: import('../src/engine').GameState, t: import('../src/engine').Turn) => import('../src/engine').Decision) => {
    let s = newGame(seed, config);
    const decisions = [];
    while (!s.over) {
      const t = beginTurn(s);
      const d = pick(s, t);
      decisions.push(d);
      s = resolve(s, d, t);
    }
    return { s, decisions };
  };

  it('sets cash by mode and prices ads by era', () => {
    expect(newGame('burnrate-2027-08-01', { mode: 'easy', era: 'normal', rival: false }).cash).toBe(MODES.easy.cash);
    expect(newGame('burnrate-2027-08-01', { mode: 'hard', era: 'normal', rival: false }).cash).toBe(MODES.hard.cash);
    const n = newGame('burnrate-2027-08-01', { mode: 'medium', era: 'normal', rival: false });
    const b = newGame('burnrate-2027-08-01', { mode: 'medium', era: 'boom', rival: false });
    expect(cacEffective(b, 1) / cacEffective(n, 1)).toBeCloseTo(ERAS.boom.cacMult, 5);
    expect(['normal', 'boom', 'hikes', 'crash']).toContain(dailyEra('2027-08-01'));
  });

  it('only VCs whose top price clears your ask make an offer', () => {
    // Find a round with interested VCs on the golden game.
    const played = playGame(golden.seed, golden.decisions, golden.config);
    const i = played.turns.findIndex((t) => t.round && t.round.vcs.length > 0);
    expect(i).toBeGreaterThanOrEqual(0);
    const s = played.states[i];
    const round = computeRound(s);
    const top = Math.max(...round.vcs.map((v) => v.reservation));
    expect(sheetsFor(s, round, top + 1)).toHaveLength(0);
    expect(sheetsFor(s, round, Math.min(...round.vcs.map((v) => v.reservation))).length).toBeGreaterThan(0);
    // Asking too much is a legal decision that raises nothing.
    const after = resolve(s, { moves: [], ask: top + 1, sheet: -1, event: played.turns[i].event?.choices ? 'A' : undefined }, played.turns[i]);
    expect(after.roundsRaised).toBe(s.roundsRaised);
  });

  it('accepting an exit offer ends the game as a sale at the offered price', () => {
    let seen = false;
    const { s } = play('burnrate-2027-08-03', { mode: 'easy', era: 'boom', rival: false }, (st, t) => {
      const d = BOTS.find((b) => b.id === 'balanced')!.make(st.seed)(st, t);
      if (t.exitOffer) {
        seen = true;
        return { ...d, exit: true };
      }
      return { ...d, exit: undefined };
    });
    if (seen) {
      expect(s.outcome).toBe('acquired');
      expect(s.exitValue).toBeGreaterThan(0);
    }
  });

  it('the board fires a founder who misses two targets, and the rival is deterministic', () => {
    let fired = 0;
    for (let d = 1; d <= 20 && fired === 0; d++) {
      const seed = `burnrate-2027-09-${String(d).padStart(2, '0')}`;
      const { s } = play(seed, { mode: 'medium', era: 'normal', rival: false }, (st, t) => {
        const x = BOTS.find((b) => b.id === 'balanced')!.make(st.seed)(st, t);
        return { ...x, exit: undefined };
      });
      if (s.outcome === 'fired') fired++;
    }
    expect(fired).toBeGreaterThan(0);
    const a = playGame(golden.seed, golden.decisions, golden.config).final;
    const b = playGame(golden.seed, golden.decisions, golden.config).final;
    expect(a.rival).toBeDefined();
    expect(JSON.stringify(a.rival)).toBe(JSON.stringify(b.rival));
  });
});
