import type { StandardEasingFamily } from '../types';

export interface PowerConfig {
  /** Polynomial exponent (e.g. 2 = quadratic, 3 = cubic) */
  power: number;
}

export function power({ power }: PowerConfig): StandardEasingFamily {
  return {
    // t^n
    in: t => Math.pow(t, power),

    // 1 - (1-t)^n
    out: t => 1 - Math.pow(1 - t, power),

    // t<0.5: 0.5·(2t)^n | t≥0.5: 0.5 + 0.5·(1-(2(1-t))^n)
    inOut: t =>
      t <= 0.5
        ? 0.5 * Math.pow(2 * t, power)
        : 0.5 + 0.5 * (1 - Math.pow(2 * (1 - t), power)),

    // t<0.5: 0.5·(1-(1-2t)^n) | t≥0.5: 0.5 + 0.5·(2t-1)^n
    outIn: t =>
      t <= 0.5
        ? 0.5 * (1 - Math.pow(1 - 2 * t, power))
        : 0.5 + 0.5 * Math.pow(2 * t - 1, power),
  };
}

// Analytic quadratic/cubic use multiplication chains instead of Math.pow.
// Benchmarks show t*t is ~2x faster than Math.pow(t, 2) in V8.

/** Quadratic easing (t²) */
export const quadratic: StandardEasingFamily = {
  // t²
  in: t => t * t,

  // 1-(1-t)² = t(2-t) — Horner form; ~7% faster in V8
  out: t => t * (2 - t),

  // t<0.5: 2t² | t≥0.5: 1-2(1-t)² — factored u=1-t in second half
  inOut: t => {
    if (t <= 0.5) return 2 * t * t;
    const u = 1 - t;
    return 1 - 2 * u * u;
  },

  // t<0.5: 0.5·(1-u²) | t≥0.5: 0.5+0.5·u² where u=|2t-1|
  outIn: t => {
    const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
    return t <= 0.5 ? 0.5 * (1 - u * u) : 0.5 + 0.5 * u * u;
  },
};

/** Cubic easing (t³) */
export const cubic: StandardEasingFamily = {
  // t³
  in: t => t * t * t,

  // 1-(1-t)³ = t(3-t(3-t)) — Horner form; ~7% faster in V8
  out: t => t * (3 - t * (3 - t)),

  // t<0.5: 4t³ | t≥0.5: 1-4(1-t)³ — factored u=1-t in second half
  inOut: t => {
    if (t <= 0.5) return 4 * t * t * t;
    const u = 1 - t;
    return 1 - 4 * u * u * u;
  },

  // t<0.5: 0.5·(1-u³) | t≥0.5: 0.5+0.5·u³ where u=|2t-1|
  outIn: t => {
    const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
    return t <= 0.5 ? 0.5 * (1 - u * u * u) : 0.5 + 0.5 * u * u * u;
  },
};

// Analytic quartic/quintic use squared intermediates (t2=t*t) to reduce
// dependent multiplies. Benchmarks show ~2x faster than Math.pow in V8 for .in.

/** Quartic easing (t⁴) */
export const quartic: StandardEasingFamily = {
  // t⁴ = (t²)²
  in: t => {
    const t2 = t * t;
    return t2 * t2;
  },

  // 1-(1-t)⁴
  out: t => {
    const u = 1 - t;
    const u2 = u * u;
    return 1 - u2 * u2;
  },

  // t<0.5: 8t⁴ | t≥0.5: 1-8(1-t)⁴
  inOut: t => {
    if (t <= 0.5) {
      const t2 = t * t;
      return 8 * t2 * t2;
    }
    const u = 1 - t;
    const u2 = u * u;
    return 1 - 8 * u2 * u2;
  },

  // t<0.5: 0.5·(1-u⁴) | t≥0.5: 0.5+0.5·u⁴ where u=|2t-1|
  outIn: t => {
    const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
    const u2 = u * u;
    return t <= 0.5 ? 0.5 * (1 - u2 * u2) : 0.5 + 0.5 * u2 * u2;
  },
};

/** Quintic easing (t⁵) */
export const quintic: StandardEasingFamily = {
  // t⁵ = (t²)²·t
  in: t => {
    const t2 = t * t;
    return t2 * t2 * t;
  },

  // 1-(1-t)⁵
  out: t => {
    const u = 1 - t;
    const u2 = u * u;
    return 1 - u2 * u2 * u;
  },

  // t<0.5: 16t⁵ | t≥0.5: 1-16(1-t)⁵
  inOut: t => {
    if (t <= 0.5) {
      const t2 = t * t;
      return 16 * t2 * t2 * t;
    }
    const u = 1 - t;
    const u2 = u * u;
    return 1 - 16 * u2 * u2 * u;
  },

  // t<0.5: 0.5·(1-u⁵) | t≥0.5: 0.5+0.5·u⁵ where u=|2t-1|
  outIn: t => {
    const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
    const u2 = u * u;
    return t <= 0.5 ? 0.5 * (1 - u2 * u2 * u) : 0.5 + 0.5 * u2 * u2 * u;
  },
};
