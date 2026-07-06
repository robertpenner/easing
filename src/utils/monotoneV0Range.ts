import type { EasingFn } from '../types';
import { createVelocityFn } from './createVelocityFn';

/**
 * The closed interval of `v0` values for which `withV0(f, v0)` remains
 * monotone non-decreasing, derived from the velocity extremes of `f`.
 *
 * Derivation: `g = withV0(f, v0)` has `g'(t) = v0 + (1 − v0)·f'(t)`.
 * With `f' ∈ [m, M]` on [0, 1], `g' ≥ 0` everywhere iff
 *
 *   v0 ∈ [ −m / (1 − m),  M / (M − 1) ]
 *
 * where the lower bound is −∞ when `m ≥ 1` and the upper bound is +∞ when
 * `M ≤ 1`. For the common ease-in families with `f'(0) = 0` (power, sine,
 * circular, flex, back) the lower bound is exactly 0 — any negative `v0`
 * introduces anticipation (local backtracking), as `withV0`'s docs describe.
 *
 * (Breadcrumb: since `withV0(f, v0)` is a gain-blend `u + k·p` with
 * `k = 1 − v0` and `p = f − u`, this is the monotonicity criterion
 * `k·p' ≥ −1` from a broader gain-family framework, solved for `v0`;
 * the interval endpoints are where the gained curve touches the danger
 * line `p' = −1`.)
 */
export type V0Range = {
  /** Smallest monotone-preserving v0 (−Infinity when unbounded below). */
  min: number;
  /** Largest monotone-preserving v0 (+Infinity when unbounded above). */
  max: number;
};

/**
 * Closed-form monotone `v0` range from known velocity extremes of the base
 * easing. Use this when the family exposes analytical endpoint/extreme
 * velocities (e.g. power `n`: `m = 0`, `M = n` → range `[0, n/(n−1)]`).
 */
export function monotoneV0Range({
  minVelocity,
  maxVelocity,
}: {
  minVelocity: number;
  maxVelocity: number;
}): V0Range {
  const min =
    minVelocity >= 1
      ? Number.NEGATIVE_INFINITY
      : -minVelocity / (1 - minVelocity);
  const max =
    maxVelocity <= 1
      ? Number.POSITIVE_INFINITY
      : maxVelocity / (maxVelocity - 1);
  return { min, max };
}

/**
 * Sampled fallback: estimates the velocity extremes of `easeIn` with the
 * standard numerical derivative, then applies `monotoneV0Range`. Prefer the
 * closed form when the family's velocity extremes are known analytically.
 */
export function monotoneV0RangeOf(easeIn: EasingFn, samples = 1024): V0Range {
  const velocity = createVelocityFn(easeIn);
  let minVelocity = Number.POSITIVE_INFINITY;
  let maxVelocity = Number.NEGATIVE_INFINITY;
  for (let i = 0; i <= samples; i++) {
    const v = velocity((i / samples) as Parameters<typeof velocity>[0]);
    if (v < minVelocity) minVelocity = v;
    if (v > maxVelocity) maxVelocity = v;
  }
  return monotoneV0Range({ minVelocity, maxVelocity });
}
