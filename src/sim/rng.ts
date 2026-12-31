/** Seeded randomness. Each day and purpose gets its own stream, so one choice never disturbs another's dice. */
export type Rng = () => number;

export function rngFor(seed: number, ...keys: (number | string)[]): Rng {
  // Two independent hashes, fully mixed, so neighbouring seeds and streams share nothing.
  let h = 0xdeadbeef ^ seed, g = 0x41c6ce57 ^ seed;
  for (const c of `${seed}|${keys.join('|')}`) { const k = c.charCodeAt(0); h = Math.imul(h ^ k, 2654435761); g = Math.imul(g ^ k, 1597334677); }
  h = Math.imul(h ^ (h >>> 16), 2246822507) ^ Math.imul(g ^ (g >>> 13), 3266489909);
  h = Math.imul(h ^ (h >>> 16), 3266489909); h ^= h >>> 16;
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const normal = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const gumbel = (r: Rng) => -Math.log(-Math.log(Math.min(1 - 1e-12, Math.max(1e-12, r()))));
export function pickWeighted<T extends string>(r: Rng, w: Record<T, number>): T {
  const e = Object.entries(w) as [T, number][];
  let x = r() * e.reduce((s, [, v]) => s + v, 0);
  for (const [k, v] of e) if ((x -= v) < 0) return k;
  return e[e.length - 1][0];
}
