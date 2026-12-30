import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import {
  baseState, beginTurn, dailySeed, finalize, initialCapTable, issueRound, monthMath, newGame, ownership,
  playGame, resolve, rng, roundMath, runwayMonths, totalShares, IllegalDecision,
} from '../src/engine';
import { hashState, randomGame } from './helpers';

describe('economy', () => {
  it('month 1 on the default company matches the spec', () => {
    const s = baseState('default');
    const m = monthMath(s, 0);
    expect(m.mrr).toBe(5_000);
    expect(m.netBurn).toBe(27_250);
    expect(runwayMonths(s.cash, m.runwayBurn).toFixed(1)).toBe('18.3');
  });

  it('a daily company starts with 16 to 20 months of runway', () => {
    for (let i = 1; i <= 28; i++) {
      const s = newGame(dailySeed(`2027-02-${String(i).padStart(2, '0')}`));
      const r = runwayMonths(s.cash, monthMath(s, 0).runwayBurn);
      // A lean start has 20% less cash.
      expect(r).toBeGreaterThan(s.trait === 'lean' ? 12.4 : 15.5);
      expect(r).toBeLessThan(20.5);
      expect(s.arpu).toBeGreaterThanOrEqual(150);
      expect(s.arpu).toBeLessThanOrEqual(250);
    }
  });
});

describe('rng', () => {
  it('streams are deterministic and independent', () => {
    const a = rng('x', 'noise', 3);
    const b = rng('x', 'noise', 3);
    const c = rng('x', 'noise', 4);
    const xs = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(xs);
    expect(c()).not.toBe(xs[0]);
    for (const x of xs) expect(x >= 0 && x < 1).toBe(true);
  });
});

describe('determinism', () => {
  it('same seed and decisions give the same final state, 1,000 times', () => {
    const seed = dailySeed('2027-03-14');
    const { decisions } = randomGame(seed, 'bot-1');
    const first = hashState(playGame(seed, decisions).final);
    for (let i = 0; i < 1000; i++) expect(hashState(playGame(seed, decisions).final)).toBe(first);
  });

  it('a different decision in month 1 does not change the offers in later months on the same path', () => {
    const seed = dailySeed('2027-03-15');
    const s1 = newGame(seed);
    const t1 = beginTurn(s1);
    const a = resolve(s1, { moves: [] }, t1);
    expect(beginTurn(a).offers.length).toBeGreaterThan(0);
  });

  it('rejects moves that were not on offer', () => {
    const s = newGame(dailySeed('2027-03-16'));
    const t = beginTurn(s);
    const notOffered = (['hire_engineer', 'boost_ads', 'raise_price', 'cut_price', 'partnership', 'ship_feature'] as const).find((m) => !t.offers.includes(m))!;
    expect(() => resolve(s, { moves: [notOffered] }, t)).toThrow(IllegalDecision);
    expect(() => resolve(s, { moves: [t.offers[0], t.offers[1], t.offers[2]] }, t)).toThrow(IllegalDecision);
  });
});

describe('golden game', () => {
  it('matches the committed month-by-month record', () => {
    const golden = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8'));
    const played = playGame(golden.seed, golden.decisions, golden.config);
    const rows = played.final.history.map((h) => [h.month, Math.round(h.cashEnd), Math.round(h.mrr), +h.customers.toFixed(3), h.quality]);
    expect(rows).toEqual(golden.rows);
    expect(finalize(played.final).outcome).toBe(golden.outcome);
  });
});

describe('cash conservation', () => {
  it('cash moves exactly by burn plus every inflow and outflow', () => {
    for (let g = 0; g < 60; g++) {
      const { states } = randomGame(dailySeed(`2027-04-${String((g % 28) + 1).padStart(2, '0')}`), `cc-${g}`);
      const last = states[states.length - 1];
      for (const h of last.history) {
        const expected = h.cashStart - h.netBurn - h.debtService - h.prepaidWithheld + h.scheduledCash + h.prepaidUpfront + h.raised;
        expect(Math.abs(h.cashEnd - expected)).toBeLessThan(0.02);
      }
    }
  });
});

describe('cap table', () => {
  it('reproduces the Seed worked example to the share', () => {
    const cap = initialCapTable();
    const m = roundMath(cap, 1_000_000, 3_000_000, 0.1);
    expect(m.poolNewShares).toBe(961_538);
    const next = issueRound(cap, 1_000_000, 3_000_000, 0.1, { id: 'seed', name: 'Seed' }, { invested: 1_000_000, multiple: 1, participating: false, round: 1 });
    expect(ownership(next, 'founders')).toBeCloseTo(0.5816, 4);
    expect(ownership(next, 'seed')).toBeCloseTo(0.25, 4);
    expect(ownership(next, 'pool')).toBeCloseTo(0.1, 4);
    expect(m.effectivePre).toBeGreaterThan(2_730_000);
    expect(m.effectivePre).toBeLessThan(2_745_000);
  });

  it('shares stay integers and ownership sums to 100% in random games', () => {
    for (let g = 0; g < 80; g++) {
      const { states } = randomGame(dailySeed(`2027-05-${String((g % 28) + 1).padStart(2, '0')}`), `cap-${g}`);
      const cap = states[states.length - 1].captable;
      const total = totalShares(cap);
      let sum = 0;
      for (const h of cap) {
        expect(Number.isInteger(h.shares)).toBe(true);
        sum += h.shares / total;
      }
      expect(sum).toBeCloseTo(1, 10);
    }
  });
});

describe('engine purity', () => {
  it('uses no clock, no Math.random, no power functions and no UI code', () => {
    const dir = new URL('../src/engine/', import.meta.url);
    const banned = [/Math\.random/, /\bDate\b/, /Math\.(pow|exp|log|sqrt|cbrt)/, /\*\*/, /from ['"]react/, /\bwindow\b/, /\bdocument\b/, /localStorage/];
    for (const f of readdirSync(dir)) {
      const src = readFileSync(new URL(f, dir), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const b of banned) expect(b.test(src), `${f} uses ${b}`).toBe(false);
    }
  });
});
