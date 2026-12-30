// Seeded random numbers. cyrb128 hashes a string to four 32-bit words and
// sfc32 turns them into uniform numbers in [0, 1). Both use only integer and
// bit operations, so every JavaScript engine gives the same output.

export type Rand = () => number;

export function cyrb128(str: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

export function sfc32(a: number, b: number, c: number, d: number): Rand {
  return () => {
    a |= 0;
    b |= 0;
    c |= 0;
    d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

export type Stream = 'company' | 'offers' | 'events' | 'noise' | 'deal' | 'vc' | 'fine' | 'morale' | 'board' | 'exit' | 'shock' | 'hire' | 'trait';

/** One independent stream per purpose and month, so a different decision in
 * month 7 never shifts the luck in month 8. */
export function rng(seed: string, stream: Stream, n: number): Rand {
  const r = sfc32(...cyrb128(`${seed}|${stream}|${n}`));
  // Warm up: the first few outputs of sfc32 are weakly mixed.
  for (let i = 0; i < 12; i++) r();
  return r;
}

export function pickInt(r: Rand, lo: number, hi: number): number {
  return lo + Math.floor(r() * (hi - lo + 1));
}

export function pickOne<T>(r: Rand, items: readonly T[]): T {
  return items[Math.floor(r() * items.length)];
}

export function pickWeighted<T>(r: Rand, items: readonly T[], weight: (t: T) => number): T | undefined {
  let total = 0;
  for (const it of items) total += weight(it);
  if (total <= 0) return undefined;
  let x = r() * total;
  for (const it of items) {
    x -= weight(it);
    if (x < 0) return it;
  }
  return items[items.length - 1];
}
