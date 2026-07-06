/**
 * Circular easing (sqrt-based)
 * Defined in natural "in" form, others derived
 */

import type { StandardEasingFamily } from '../types';

export const circular: StandardEasingFamily = {
  in: t => 1 - Math.sqrt(1 - t * t),

  // Optimized code is equivalent to:
  // 1 - Math.sqrt(1 - (1 - t) * (1 - t)) or
  // 1 - Math.sqrt(2 * t - t * t)
  out: t => Math.sqrt(1 - --t * t),

  //   t ≤ 0.5: (1 − sqrt(1 − 4t²)) / 2
  //   t > 0.5: (sqrt(1 − 4(t−1)²) + 1) / 2
  inOut: t => {
    if (t <= 0.5) return (1 - Math.sqrt(1 - 4 * t * t)) / 2;
    return (Math.sqrt(1 - 4 * --t * t) + 1) / 2;
  },

  //   u = 2t − 1; r = 0.5·sqrt(1 − u²)
  //   t ≤ 0.5: r,  t > 0.5: 1 − r
  outIn: t => {
    const u = 2 * t - 1;
    const r = 0.5 * Math.sqrt(1 - u * u);
    return t <= 0.5 ? r : 1 - r;
  },
};
