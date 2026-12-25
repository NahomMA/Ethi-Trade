/**
 * Deterministic randomness and maths.
 *
 * Every visitor must compute the same market, so nothing here may depend on a
 * browser's Math.exp/log/sin, whose last bits are implementation-defined.
 * Only + - * / and Math.sqrt/imul/floor, which are exact everywhere.
 */
export type Rng = () => number;

export function hash(...parts: number[]): number {
  let h = 0x9e3779b9;
  for (const part of parts) {
    h = Math.imul(h ^ (part | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

/** Uniform on [0, 1). */
export function createRng(seed: number): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Approximately N(0, 1): six uniforms, rescaled to unit variance. */
export function gaussian(rng: Rng): number {
  return (rng() + rng() + rng() + rng() + rng() + rng() - 3) * Math.SQRT2;
}

/** Heavy-tailed positive draw: P(X > x) falls as 1 / (1 + x)^2. */
export function pareto(rng: Rng): number {
  return 1 / Math.sqrt(1 - rng()) - 1;
}

export function exp(x: number): number {
  const y = x / 1024;
  let r = 1 + y * (1 + y * (1 / 2 + y * (1 / 6 + y / 24)));
  for (let i = 0; i < 10; i++) r *= r;
  return r;
}

export function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}
