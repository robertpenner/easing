/**
 * Back easing functions - overshoot-based animations
 *
 * Back easings create an overshoot effect where the animation temporarily
 * goes beyond its target before settling into place. This is useful for
 * creating playful, bouncy animations.
 */

import type {
  NormalizedProgress,
  NormalizedTime,
  NormalizedVelocity,
} from '@penner/smart-primitive';
import { makeCallableFamily } from '../callableFamily';
import type { EasingFn, StandardEasingFamily } from '../types';

export interface BackConfig {
  /** Overshoot as a fraction of total distance (e.g. 0.10 = 10%) @default 0.1 */
  overshoot?: NormalizedProgress;
}

/**
 * Solve for the Back easing strength parameter from a desired overshoot amount.
 * Uses a closed-form cubic root solution to invert the overshoot relationship.
 *
 * @param overshoot - The desired overshoot as a fraction (e.g., 0.10 = 10%)
 * @returns The strength parameter for the Back easing function
 */
export function solveBackStrength(overshoot: NormalizedProgress = 1): number {
  if (overshoot <= 0) return 0;

  // The back ease-out is f(t) = (s+1)·(t−1)³ + s·(t−1)² + 1.
  // Its minimum (the overshoot) occurs at t* = s/(3(s+1)), giving
  //   overshoot = x² / (4(1−x))   where x = s/(s+1).
  //
  // Rearranging: 4*overshoot*x² − x² + 4*overshoot = 0  →  depressed cubic in x.
  //
  // A depressed cubic has no x² term (x³ + px + q = 0), solved by Cardano's formula:
  //   x = ∛(−q/2 + √(q²/4 + p³/27)) + ∛(−q/2 − √(q²/4 + p³/27))
  const halfQ = (27 * overshoot) / 8; // −q/2 from the depressed cubic
  const discRoot = Math.sqrt(1 + overshoot); // √(q²/4 + p³/27) normalized by halfQ
  const strengthRatio =
    Math.cbrt(halfQ * (1 + discRoot)) + Math.cbrt(halfQ * (1 - discRoot));

  // Convert strengthRatio = s/(s+1) back to s = ratio/(1−ratio), guarding against ratio → 1
  return strengthRatio >= 0.999999999
    ? Number.POSITIVE_INFINITY
    : strengthRatio / (1 - strengthRatio);
}

/**
 * Derivative of back ease-in: f'(t) = t * (3(s+1)·t − 2s)
 */
export function backEaseInVelocity(
  t: NormalizedTime,
  strength: number,
): NormalizedVelocity {
  return t * (3 * (strength + 1) * t - 2 * strength);
}

function createBackFamily({
  overshoot = 0.1,
}: BackConfig = {}): StandardEasingFamily {
  const s = solveBackStrength(overshoot);
  const sPlus1 = s + 1;
  // inOut/outIn double the half-range overshoot to preserve global visual overshoot
  const sInOut = solveBackStrength(overshoot * 2);
  const sInOutPlus1 = sInOut + 1;
  const twoSInOutPlus1 = 2 * sInOutPlus1;

  // f(t) = t² · ((s+1)t − s)
  const easeIn: EasingFn = t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t * t * (sPlus1 * t - s);
  };

  // f(t) = (t−1)² · ((s+1)(t−1) + s) + 1  (analytic 1 − easeIn(1−t))
  const easeOut: EasingFn = t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const u = t - 1;
    return u * u * (sPlus1 * u + s) + 1;
  };

  // Piecewise, inlined:
  //   t < 0.5: 0.5 · easeIn(2t)       = 2t² · (2(s+1)t − s)
  //   t ≥ 0.5: 1 − 0.5 · easeIn(2−2t) = 1 − 2u² · (2(s+1)u − s),  u = 1−t
  const easeInOut: EasingFn = t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (t < 0.5) {
      return 2 * t * t * (twoSInOutPlus1 * t - sInOut);
    }
    const u = 1 - t;
    return 1 - 2 * u * u * (twoSInOutPlus1 * u - sInOut);
  };

  // Piecewise, inlined:
  //   t < 0.5: 0.5 · (1 − easeIn(1−2t)) = 0.5 − 0.5 · u² · ((s+1)u − s),  u = 1−2t
  //   t ≥ 0.5: 0.5 + 0.5 · easeIn(2t−1) = 0.5 + 0.5 · u² · ((s+1)u − s),  u = 2t−1
  const easeOutIn: EasingFn = t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (t < 0.5) {
      const u = 1 - 2 * t;
      return 0.5 - 0.5 * u * u * (sInOutPlus1 * u - sInOut);
    }
    const u = 2 * t - 1;
    return 0.5 + 0.5 * u * u * (sInOutPlus1 * u - sInOut);
  };

  return { in: easeIn, out: easeOut, inOut: easeInOut, outIn: easeOutIn };
}

/**
 * Back easing family with configurable overshoot.
 *
 * `back.in`, `back.out`, etc. use the default 10% overshoot.
 * Call `back({ overshoot: 0.2 }).in` for a custom overshoot.
 *
 * @example
 * ```ts
 * back.out                        // default overshoot (10%)
 * back({ overshoot: 0.2 }).out   // custom overshoot (20%)
 * ```
 */
export const back = makeCallableFamily(createBackFamily, {});
