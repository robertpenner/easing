/**
 * Canonical normalized exponential ease-out (Responsive Easing Model)
 *
 * This is the exact normalized exponential ease-out, not the old `1 - 2^(-10t)`
 * Penner implementation. The public parameter is `decay`, meaning the
 * fraction of initial velocity lost over the segment.
 *
 * Mathematical definition:
 *   retained = 1 - decay
 *   negK = ln(retained) = log1p(-decay)       // negative or zero
 *   f(t) = expm1(negK * t) / expm1(negK)
 *
 * Equivalent form:
 *   f(t) = (1 - (1 - decay)^t) / decay
 *
 * Special cases:
 *   decay = 0  => linear
 *   decay = 1  => limiting step-like case (t <= 0 => 0, t > 0 => 1)
 *
 * Penner's classic expo-out corresponds to a much more extreme decay near:
 *   1 - 1/1024 ~= 0.9990234375
 *
 * This replaces the implicit hidden-decay style of classic Penner exponential easing
 * with an explicit, design-friendly `decay` parameter.
 */

import { NormalizedProgress } from '@penner/smart-primitive';
import type { EasingFn, StandardEasingFamily } from '../types';
import {
  mirrorEasingFnToLeft,
  mirrorEasingFnToRight,
  reverseEasingFn,
} from '../utils';

// NaN-propagating clamp for construction-time parameters only.
// Clamps finite values into [0, 1]; lets NaN propagate.
const clamp01 = (x: number): number =>
  x !== x ? x : x <= 0 ? 0 : x >= 1 ? 1 : x;

/**
 * Create a canonical normalized exponential ease-out function.
 *
 * @param decay - Fraction of initial velocity lost over the segment, in [0, 1].
 *   - 0 = linear (no decay)
 *   - 0.99 = typical smooth deceleration (default)
 *   - 1 = step-like limit
 * @returns An easing function `(t: number) => number`
 *
 * Algebra:
 *   negK = log(1 - decay)           // = log1p(-decay)
 *   exp(negK) = 1 - decay
 *   f(t) = expm1(negK * t) / expm1(negK)
 *        = (1 - (1 - decay)^t) / decay
 *
 * Numerical precision:
 *   log1p(-decay) and expm1(x) preserve accuracy near their respective
 *   special points: log1p avoids cancellation when decay ≈ 0 (retained ≈ 1),
 *   and expm1 avoids cancellation when negK * t ≈ 0 (small t or small decay).
 */
const DEFAULT_DECAY = 0.99;

export const makeExponentialEaseOut = (
  decay: number = DEFAULT_DECAY,
): EasingFn => {
  decay = clamp01(decay);

  // decay = 0 => linear
  if (decay === 0) {
    return t => t as NormalizedProgress;
  }

  // decay = 1 => step-like limit: t > 0 => 1, t <= 0 => 0
  if (decay === 1) {
    return t => {
      if (t !== t) return NaN;
      if (t > 0) return 1;
      return 0;
    };
  }

  // Precompute constant values outside of the hot path
  const negK = Math.log1p(-decay);
  const scale = 1 / Math.expm1(negK);

  return t => Math.expm1(negK * t) * scale;
};

/**
 * Start slope of the exponential ease-out curve.
 *
 * For decay = 0, the slope is 1 (linear).
 * Otherwise: startSlope = -log1p(-decay) / decay = k / decay
 */
export const getExponentialEaseOutStartSlope = (decay: number): number => {
  if (decay === 0) return 1;
  return -Math.log1p(-decay) / decay;
};

/**
 * End slope of the exponential ease-out curve.
 *
 * endSlope = (1 - decay) * startSlope
 */
export const getExponentialEaseOutEndSlope = (decay: number): number => {
  return (1 - decay) * getExponentialEaseOutStartSlope(decay);
};

/**
 * Metadata for a given decay value, useful for analysis and visualization.
 */
/**
 * Exponential easing family using the canonical normalized exponential model.
 * Default decay: 0.99
 */
const expoOut = makeExponentialEaseOut(DEFAULT_DECAY);
const expoIn = reverseEasingFn(expoOut);

export const exponential: StandardEasingFamily = {
  in: expoIn,

  out: expoOut,

  inOut: mirrorEasingFnToLeft(expoOut),

  outIn: mirrorEasingFnToRight(expoOut),
};

export const getExponentialEaseOutMetadata = (decay: number) => {
  const negK = Math.log1p(-decay);
  const startSlope = getExponentialEaseOutStartSlope(decay);

  return {
    decay,
    retainedVelocity: 1 - decay,
    negK,
    k: -negK,
    startSlope,
    endSlope: (1 - decay) * startSlope,
  };
};
