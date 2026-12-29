import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { waterfall, type Holder } from '../src/engine';

const holders = fc.array(
  fc.record({ shares: fc.integer({ min: 1, max: 5_000_000 }), invested: fc.integer({ min: 100_000, max: 20_000_000 }), multiple: fc.constantFrom(1, 2), participating: fc.boolean() }),
  { minLength: 0, maxLength: 3 },
);

function capFrom(rounds: Array<{ shares: number; invested: number; multiple: number; participating: boolean }>): Holder[] {
  const cap: Holder[] = [
    { id: 'founders', name: 'F', kind: 'founder', shares: 8_500_000 },
    { id: 'angels', name: 'A', kind: 'angel', shares: 1_000_000 },
    { id: 'pool', name: 'P', kind: 'pool', shares: 500_000 },
  ];
  rounds.forEach((r, i) => cap.push({ id: `r${i}`, name: `R${i}`, kind: 'investor', shares: r.shares, pref: { invested: r.invested, multiple: r.multiple, participating: r.participating, round: i + 1 } }));
  return cap;
}

describe('waterfall properties', () => {
  it('never pays out more than the exit value', () => {
    fc.assert(
      fc.property(holders, fc.integer({ min: 0, max: 500_000_000 }), fc.integer({ min: 0, max: 200_000 }), (rounds, exit, debt) => {
        const w = waterfall(capFrom(rounds), exit, debt);
        const total = w.payouts.reduce((t, p) => t + p.total, 0);
        expect(total).toBeLessThanOrEqual(exit + 0.01);
        if (exit > debt) expect(total).toBeGreaterThan(exit - 0.01);
      }),
      { numRuns: 500 },
    );
  });

  it('a higher exit never pays any holder less', () => {
    fc.assert(
      fc.property(holders, fc.integer({ min: 0, max: 300_000_000 }), fc.integer({ min: 0, max: 100_000_000 }), (rounds, exit, extra) => {
        const cap = capFrom(rounds);
        const lo = waterfall(cap, exit, 0);
        const hi = waterfall(cap, exit + extra, 0);
        for (const p of lo.payouts) {
          const q = hi.payouts.find((x) => x.id === p.id)!;
          expect(q.total).toBeGreaterThanOrEqual(p.total - 0.01);
        }
      }),
      { numRuns: 500 },
    );
  });
});
