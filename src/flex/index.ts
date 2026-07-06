/**
 * Flex Easing
 *
 * Unified family that combines Power's exponent with Back's anticipation.
 * Internally expressed as a lerp between two consecutive monomials:
 *   f(u; blend) = (1 − blend)·u^n + blend·u^(n-1)   where blend = −strength
 *
 * Equivalently, in classical Penner Back convention:
 *   f(u; strength) = (strength+1)u^n − strength·u^(n-1)
 *
 * Factored form:
 *   f(u; strength) = u^(n-1)[(strength+1)u − strength]
 *
 * Where:
 *   - n is the power exponent (controls acceleration profile)
 *   - strength is the anticipation parameter (controls overshoot depth)
 *   - x = strength/(strength+1) is the normalized anticipation parameter, x ∈ [0, 1)
 *
 * This mathematically unifies the Power and Back easing families. For n > 1
 * and strength > 0, the curve exhibits anticipation (dips below 0) before
 * accelerating to 1.
 *
 * Key properties:
 *   - Zero crossing at u = x = strength/(strength+1)
 *   - Critical point (minimum) at u* = (n-1)x/n
 *   - Overshoot O = x^n(n-1)^(n-1) / [n^n(1-x)]
 *   - Always reaches f(1) = 1
 *   - Endpoint slopes: f'(0) = 0 (n > 2), f'(1) = n + strength
 *
 * Special cases:
 *   - strength = 0: pure power easing u^n
 *   - n ≤ 1: pure power (no overshoot possible)
 *   - n = 2: quadratic with anticipation
 *   - n = 3: cubic (classic Back)
 *
 * Designer-facing parameter range:
 *   - overshoot ∈ [0, 1] (NormalizedProgress) — anticipation regime only.
 *   - Negative overshoot (settle, peak-above-1) is not exposed; see
 *     `docs/decisions/flex-positioning-and-api-direction.md` and the
 *     research docs in `docs/research/` for the broader design space.
 */

import type {
  NormalizedProgress,
  NormalizedTime,
  NormalizedVelocity,
} from '@penner/smart-primitive';
import { makeCallableFamily } from '../callableFamily';
import type { EasingFn, StandardEasingFamily } from '../types';
import {
  mirrorEasingFnToLeft,
  mirrorEasingFnToRight,
  reverseEasingFn,
  solveMonotone1D,
} from '../utils';

// ─── Types ──────────────────────────────────────────────────────────────────

/**
 * Configuration for flex easing.
 */
export interface FlexConfig {
  /** Power exponent (must be > 1 for overshoot) */
  power: number;
  /** Overshoot depth (anticipation amount, typically 0–0.3) */
  overshoot: NormalizedProgress;
}

/**
 * Result of flex parameter calculation.
 */
export interface FlexResult {
  /** The strength parameter in the flex formula */
  strength: number;
  /** The normalized anticipation parameter x = strength/(strength+1) */
  xParameter: NormalizedProgress;
  /** Critical point (minimum) location */
  criticalPoint: NormalizedTime;
  /** Calculated overshoot depth */
  calculatedOvershoot: NormalizedProgress;
}

/**
 * One of the four standard Flex direction variants.
 * Matches the keys of StandardEasingFamily.
 */
export type FlexDirection = 'in' | 'out' | 'inOut' | 'outIn';

/**
 * Endpoint derivatives of a Flex curve.
 */
export interface FlexBoundaryVelocities {
  /** f'(0) — velocity at the start */
  v0: NormalizedVelocity;
  /** f'(1) — velocity at the end */
  v1: NormalizedVelocity;
}

// ─── Core math ──────────────────────────────────────────────────────────────

/**
 * Forward mapping: compute overshoot from x and exponent.
 *
 * Given x = s/(s+1) and exponent n, calculates the overshoot depth.
 *
 *   Critical point: u* = (n-1)x/n
 *   Overshoot: O = x^n(n-1)^(n-1) / [n^n(1-x)]
 *
 * @param x - Parameter x = s/(s+1), where x ∈ [0, 1)
 * @param n - Power exponent, must be > 1 for overshoot to exist
 * @returns Overshoot depth O = |min f_n(u; s)|
 */
export function overshootFromX(
  x: NormalizedProgress,
  n: number,
): NormalizedProgress {
  if (x <= 0) return 0;
  if (x >= 1) return Number.POSITIVE_INFINITY;
  if (n <= 1) return 0;

  // Handle edge case where n approaches 1
  if (n - 1 < 1e-10) {
    const s = x / (1 - x);
    return Math.max(0, s * Math.pow(n - 1, 2));
  }

  // Unified closed-form overshoot formula for all n > 1:
  // O = x^n(n-1)^(n-1) / [n^n(1-x)]
  const c_n = Math.pow((n - 1) / n, n - 1) / n;
  return (Math.pow(x, n) / (1 - x)) * c_n;
}

/**
 * Inverse mapping: find parameter s given overshoot and exponent.
 *
 * Uses bisection on x = s/(s+1) to solve the inverse problem:
 * given target overshoot O and exponent n, find s such that f_n(u; s)
 * has minimum value −O.
 *
 * @param overshoot - Target overshoot depth O (0 to ~1)
 * @param power - Power exponent n (must be > 1 for Back behavior)
 * @returns The strength parameter (≥ 0)
 */
export function solveFlexStrength(
  overshoot: NormalizedProgress,
  power: number,
): number {
  if (overshoot <= 0) return 0;
  // Mirror the n-1 < 1e-10 guard used in overshootFromX and evalFlexIn:
  // exponent so close to 1 that the degenerate-linear branch fires elsewhere,
  // making the bisection produce nonsensical (very large) strength values.
  if (power - 1 < 1e-10) return 0;

  const target = overshoot;
  // x = s/(s+1) lives in the bounded domain [0, 1), so the bracket is fixed.
  const x = solveMonotone1D(mid => overshootFromX(mid, power), target, {
    hi: 1 - 1e-9,
    tolerance: 0,
  });
  return x / (1 - x);
}

/**
 * Evaluate flex ease-in at a specific time.
 *
 * Internal lerp form (`blend = −strength`):
 *   f_n(u; blend) = (1 − blend)·u^n + blend·u^(n-1)
 *
 * Equivalent classical form:
 *   f_n(u; s) = (s+1)·u^n − s·u^(n-1) = u^(n-1)[(s+1)u − s]
 *
 * @param u - Normalized time (0 to 1)
 * @param power - Power exponent (n > 1 for anticipation)
 * @param strength - Strength parameter (≥ 0)
 * @returns Easing value
 */
export function evalFlexIn(
  u: NormalizedTime,
  power: number,
  strength: number,
): NormalizedProgress {
  if (u <= 0) return 0;
  if (u >= 1) return 1;

  const n = power;
  if (strength === 0 || n <= 1) return Math.pow(u, Math.max(n, 0));

  // Handle edge case where n approaches 1
  if (n - 1 < 1e-10) return (strength + 1) * u - strength;

  // Efficient lerp-style evaluation: one Math.pow, then multiply for u^n.
  //   f = (1 − blend)·u^n + blend·u^(n-1),  blend = −strength
  const u_n_minus_1 = Math.pow(u, n - 1);
  const u_n = u_n_minus_1 * u;
  const blend = -strength;
  const result = (1 - blend) * u_n + blend * u_n_minus_1;

  // Avoid -0
  return result === 0 ? 0 : result;
}

/**
 * Evaluate flex velocity (derivative) at a specific time.
 *
 *   f'_n(u; s) = u^(n-2)[n(s+1)u - (n-1)s]
 *
 * @param u - Normalized time (0 to 1)
 * @param power - Power exponent (n > 1 for anticipation)
 * @param strength - Strength parameter (≥ 0)
 * @returns Velocity (slope)
 */
export function evalFlexVelocity(
  u: NormalizedTime,
  power: number,
  strength: number,
): NormalizedVelocity {
  const n = power;
  if (u <= 0) {
    // Endpoint slope of f(u) = u^(n-1)[(s+1)u - s]:
    //   f'(u) = u^(n-2)[n(s+1)u - (n-1)s]
    // As u → 0 the overshoot term -(n-1)s · u^(n-2) decides the limit:
    //   • n > 2  → u^(n-2) → 0, so f'(0) = 0 (overshoot vanishes at the end).
    //   • n = 2  → u^0 = 1, so f'(0) = -(n-1)s = -s (finite, non-zero).
    //   • 1 < n < 2 → u^(n-2) → ∞: a vertical tangent. Report ±∞ (sign of
    //     -(n-1)s, i.e. negative for s > 0) rather than masking it as 0 —
    //     a sub-quadratic flex with overshoot lands at infinite speed.
    // With no overshoot (s = 0) the curve is pure power-in: f'(0) = 0 for
    // n > 1. The historical `n > 1 ? 0` shortcut silently dropped the n ≤ 2
    // endpoint velocity, breaking C1 hand-off to a following segment.
    if (n <= 1) return strength + 1;
    if (strength === 0) return 0;
    if (Math.abs(n - 2) < 1e-10) return -(n - 1) * strength;
    if (n > 2) return 0;
    return -Infinity;
  }
  if (u >= 1) {
    return n + strength;
  }

  if (strength === 0 || n <= 1) return n * Math.pow(u, n - 1);

  if (n - 1 < 1e-10) return strength + 1;

  // For n close to 2, handle potential numerical issues with u^(n-2)
  if (Math.abs(n - 2) < 1e-10) return 2 * (strength + 1) * u - strength;

  return (
    n * (strength + 1) * Math.pow(u, n - 1) -
    strength * (n - 1) * Math.pow(u, n - 2)
  );
}

/**
 * Calculate flex parameters given overshoot and exponent.
 *
 * @param params - Flex configuration
 * @returns Flex result with calculated parameters
 */
export function calculateFlexParams(params: FlexConfig): FlexResult {
  const { power, overshoot } = params;

  const strength = solveFlexStrength(overshoot, power);
  const x = strength / (strength + 1);
  const u_star = power > 1 ? ((power - 1) * x) / power : 0;
  const calculatedOvershoot = overshootFromX(x, power);

  return {
    strength,
    xParameter: x,
    criticalPoint: u_star,
    calculatedOvershoot,
  };
}

/**
 * Boundary derivatives for Flex easing across direction variants.
 *
 * Used primarily by downstream C1 join arithmetic — callers
 * query end velocities of a Flex segment without evaluating the curve.
 *
 * At `n ≥ 3` (the typical regime):
 *   flex.in:    (0, n + s)
 *   flex.out:   (n + s, 0)
 *   flex.inOut: (0, 0)
 *   flex.outIn: (n + s, n + s)
 *
 * At `n = 2`, `flex.in` has `f'(0) = −s` mathematically (see the
 * quadratic edge case in packages/flex-analysis/research/attic/flex-easing.md); this function
 * returns the runtime-consistent value (`0`) matching evalFlexVelocity.
 *
 * See `packages/flex-analysis/research/attic/flex-boundary-velocities.md` for derivations and join
 * arithmetic recipes.
 *
 * @param direction - Direction variant ('in' | 'out' | 'inOut' | 'outIn')
 * @param power - Power exponent
 * @param strength - Strength parameter (≥ 0)
 * @returns Endpoint derivatives
 */
export function flexBoundaryVelocities(
  direction: FlexDirection,
  power: number,
  strength: number,
): FlexBoundaryVelocities {
  const sum = power + strength;
  switch (direction) {
    case 'in':
      return { v0: 0, v1: sum };
    case 'out':
      return { v0: sum, v1: 0 };
    case 'inOut':
      return { v0: 0, v1: 0 };
    case 'outIn':
      return { v0: sum, v1: sum };
  }
}

// ─── Callable family ────────────────────────────────────────────────────────

const DEFAULT_FLEX_CONFIG: FlexConfig = {
  power: 3,
  overshoot: 0.1,
};

function createFlexFamily(config: FlexConfig): StandardEasingFamily {
  const { power, overshoot } = config;
  const strength = solveFlexStrength(overshoot, power);
  const easeIn: EasingFn = u => evalFlexIn(u, power, strength);
  // The half-span mirror constructions (inOut, outIn) render the base
  // curve's excursion at half the total span, so an uncompensated mirror
  // would draw only overshoot/2. Solve the half-curve strength for TWICE
  // the target, keeping `overshoot` a fraction of the total span in every
  // direction — the exact form of the `s *= 1.525` compensation in the
  // original 2003 easeInOutBack (exact factor at the default config:
  // 1.5235186718…).
  const halfStrength = solveFlexStrength(2 * overshoot, power);
  const halfIn: EasingFn = u => evalFlexIn(u, power, halfStrength);
  return {
    in: easeIn,
    out: reverseEasingFn(easeIn),
    inOut: mirrorEasingFnToRight(halfIn),
    outIn: mirrorEasingFnToLeft(halfIn),
  };
}

/**
 * Flex easing family with configurable power and overshoot.
 *
 * `flex.in`, `flex.out`, etc. use the defaults (power: 3, overshoot: 0.1).
 * Call `flex({ power: 4, overshoot: 0.2 }).out` for custom configuration.
 *
 * `overshoot` is a fraction of the total span in every direction: the
 * mirrored variants (`inOut`, `outIn`) internally solve a deeper
 * half-curve excursion to counteract the 1/2 scaling of the standard
 * in-out construction.
 *
 * @example
 * ```ts
 * flex.in                                          // default
 * flex({ power: 4, overshoot: 0.2 }).out       // custom
 * ```
 */
export const flex = makeCallableFamily(createFlexFamily, DEFAULT_FLEX_CONFIG);
