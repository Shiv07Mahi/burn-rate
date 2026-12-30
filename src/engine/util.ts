import type { Effect, EffectKind, GameState } from './state';

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Round a dollar value to whole cents. */
export const cents = (x: number) => Math.round(x * 100) / 100;

/** Straight-line interpolation over sorted [x, y] points, flat beyond the
 * first point and extended along the last segment beyond the last point. */
export function interp(table: ReadonlyArray<readonly [number, number]>, x: number): number {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    if (x <= x1) {
      const [x0, y0] = table[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  const [xa, ya] = table[table.length - 2];
  const [xb, yb] = table[table.length - 1];
  return yb + ((yb - ya) * (x - xb)) / (xb - xa);
}

/** Step lookup: first row whose upper bound is above x. */
export function band(table: ReadonlyArray<readonly [number, number]>, x: number): number {
  for (const [upper, v] of table) if (x < upper) return v;
  return table[table.length - 1][1];
}

export function active(s: GameState, kind: EffectKind, month: number): Effect[] {
  return s.effects.filter((e) => e.kind === kind && e.from <= month && month <= e.until);
}

export function product(s: GameState, kind: EffectKind, month: number): number {
  let p = 1;
  for (const e of active(s, kind, month)) p *= e.value;
  return p;
}

export function sum(s: GameState, kind: EffectKind, month: number): number {
  let t = 0;
  for (const e of active(s, kind, month)) t += e.value;
  return t;
}

export function addEffect(s: GameState, kind: EffectKind, value: number, from: number, months: number, source: string) {
  s.effects.push({ kind, value, from, until: from + months - 1, source });
}

export function bumpMorale(s: GameState, delta: number) {
  s.morale = Math.round(clamp(s.morale + delta, 0, 100));
}

export function clone<T>(x: T): T {
  return structuredClone(x);
}

export const usd = (x: number) => {
  const sign = x < 0 ? '-' : '';
  const a = Math.abs(x);
  if (a >= 1_000_000) return `${sign}$${(a / 1_000_000).toFixed(a >= 10_000_000 ? 1 : 2)}M`;
  if (a >= 10_000) return `${sign}$${Math.round(a / 1000)}k`;
  if (a >= 1_000) return `${sign}$${(a / 1000).toFixed(1)}k`;
  return `${sign}$${Math.round(a)}`;
};

export const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`;
