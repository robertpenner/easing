/**
 * Sine easing (sin-based)
 * Defined in natural "out" form, others derived
 */

import type { StandardEasingFamily } from '../types';

const HALF_PI = Math.PI / 2;

export const sine: StandardEasingFamily = {
  // f(t) = 1 − cos(t·π/2)
  // Guard at t=1: cos(π/2) returns ~6.12e-17 (not exactly 0), so 1 − cos(π/2)
  // rounds to 0.9999999999999999 and breaks the easing contract.
  in: t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return 1 - Math.cos(t * HALF_PI);
  },

  // f(t) = sin(t·π/2) — sin(π/2) is exactly 1 in V8, so no guard needed.
  out: t => Math.sin(t * HALF_PI),

  // f(t) = 0.5·(1 − cos(πt))
  inOut: t => 0.5 * (1 - Math.cos(Math.PI * t)),

  // mirrorEasingFnToLeft(easeIn) inlined via trig identities:
  //   t ≤ 0.5: 0.5 − 0.5·(1 − cos((1−2t)·π/2)) = 0.5·cos(π/2 − πt) = 0.5·sin(πt)
  //   t > 0.5: 0.5 + 0.5·(1 − cos((2t−1)·π/2)) = 1 − 0.5·cos(πt − π/2) = 1 − 0.5·sin(πt)
  outIn: t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const half = 0.5 * Math.sin(Math.PI * t);
    return t <= 0.5 ? half : 1 - half;
  },
};
