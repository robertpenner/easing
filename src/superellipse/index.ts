/**
 * Superellipse easing (Lamé curve, parametric exponent)
 *
 * Generalises circular easing (n = 2) via the superellipse |x|ⁿ + |y|ⁿ = 1.
 * The curve always passes through (0, 0) and (1, 1).
 *
 * At n = 2 the results are identical to the `circular` family.
 * As n → ∞ the curve approaches the square corners (step-like).
 * At n = 1 the curve is linear.
 */

import type { StandardEasingFamily } from '../types';

export interface SuperellipseConfig {
  /** Superellipse exponent (1 = linear, 2 = circular, →∞ = square) */
  power: number;
}

export function superellipse({
  power: n,
}: SuperellipseConfig): StandardEasingFamily {
  const inv = 1 / n;

  return {
    // 1 − (1 − tⁿ)^(1/n)
    in: t => 1 - Math.pow(1 - Math.pow(t, n), inv),

    // (1 − (1−t)ⁿ)^(1/n)
    out: t => Math.pow(1 - Math.pow(1 - t, n), inv),

    //   t ≤ 0.5: 0.5·(1 − (1 − (2t)ⁿ)^(1/n))
    //   t > 0.5: 0.5 + 0.5·(1 − (2(1−t))ⁿ)^(1/n)
    inOut: t => {
      if (t <= 0.5) return 0.5 * (1 - Math.pow(1 - Math.pow(2 * t, n), inv));
      return 0.5 + 0.5 * Math.pow(1 - Math.pow(2 * (1 - t), n), inv);
    },

    //   u = |2t − 1|; r = 0.5·(1 − uⁿ)^(1/n)
    //   t ≤ 0.5: r,  t > 0.5: 1 − r
    outIn: t => {
      const u = Math.abs(2 * t - 1);
      const r = 0.5 * Math.pow(1 - Math.pow(u, n), inv);
      return t <= 0.5 ? r : 1 - r;
    },
  };
}
