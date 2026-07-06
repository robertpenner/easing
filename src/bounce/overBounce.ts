/**
 * overBounce
 *
 * A physically grounded easing that launches from 0, overshoots the target
 * value of 1, then bounces above it with decaying parabolic arcs before
 * settling. Every segment shares a single gravitational constant.
 *
 * ── Arc ─────────────────────────────────────────────────────────────────────
 * One holistic freefall equation:  y(u) = v₀u − ½gu²,  u ∈ [0, 1]
 *
 * Two modes, controlled by which parameter you supply:
 *
 *   overshoot mode (default)
 *     The arc peaks at exactly 1 + overshoot. v₀ and g are derived:
 *       g² − 4g(1+2P) + 4 = 0  →  g = 2(1+2P) + 2√((1+2P)²−1)
 *       v₀ = 1 + g/2
 *
 *   v0 mode
 *     The initial velocity is specified directly. g and the actual peak
 *     are derived from the landing constraint y(1) = 1:
 *       g        = 2(v₀ − 1)          (requires v₀ > 2)
 *       P_actual = v₀² / (4(v₀−1)) − 1
 *     The bounce heights are then based on P_actual.
 *
 * ── Time budget ─────────────────────────────────────────────────────────────
 * Time-of-flight ∝ √height under constant gravity.
 *   Arc time   = √(1+P) + √P    (ascent + descent)
 *   Bounce [i] = 2 · √hᵢ        (symmetric)
 *
 * ── Bounces ─────────────────────────────────────────────────────────────────
 * Symmetric parabola:  1 + hᵢ · 4s(1−s)
 * Heights decay from the arc peak P (the throw height), not from the first
 * bounce. hᵢ = P · (1 − decay)^((i+1)/N), so the last bounce retains
 * exactly P · (1 − decay) of the original overshoot — decay measures
 * energy absorbed relative to the throw, not relative to the first bounce.
 */

import type {
  NormalizedProgress,
  NormalizedVelocity,
  WithRangeAbove,
} from '@penner/smart-primitive';
import { makeCallableFamilyFromOut } from '../callableFamily';
import type { BounceCount, EasingFn } from '../types';
import {
  evaluateBounceSeries,
  geometricHeights,
  symmetricBounceDurations,
} from './bouncePhysics';

/** Shared parameters common to both arc parameterizations. */
export interface OverBounceBaseConfig {
  /**
   * Number of bounces after the arc lands. 0 = pure arc, no bounces.
   * @default 3
   */
  bounces?: BounceCount;

  /**
   * Fraction of the arc's overshoot energy lost by the final bounce (0–1).
   *
   * The reference point is the arc peak P (the throw height above 1),
   * not the first bounce. This is the natural choice because the arc
   * is the initial energy source — all bounces decay from it.
   *
   *   h_last = P · (1 − decay)
   *
   * So decay answers: "what fraction of the throw's overshoot height is
   * absorbed by the time the last bounce finishes?"
   *
   * Intermediate bounces interpolate geometrically between P and h_last,
   * producing the same per-bounce ratio throughout.
   *
   * - 0   = no decay (all bounces same height as arc overshoot)
   * - 0.6 = last bounce retains 40% of P (default)
   * - 0.95 = near-instant settle
   * @default 0.6
   */
  decay?: NormalizedProgress;
}

/**
 * Overshoot branch: the arc peaks at exactly `1 + overshoot`.
 * Mutually exclusive with `v0`.
 */
export interface OverBounceOvershootConfig extends OverBounceBaseConfig {
  /**
   * How far above 1.0 the arc peaks. E.g. 0.3 → peak at 1.3.
   * `v₀` and `g` are derived from this constraint.
   * @default 0.3
   */
  overshoot: NormalizedProgress;
  v0?: never;
}

/**
 * Velocity branch: the initial velocity is specified directly.
 * `g` and the actual peak are derived from the landing constraint y(1) = 1.
 * Requires `v0 > 2`; approaching 2 gives near-zero overshoot.
 * Mutually exclusive with `overshoot`.
 */
export interface OverBounceV0Config extends OverBounceBaseConfig {
  /**
   * Launch velocity of the arc: the initial slope at t = 0.
   * Must be > 2 to produce overshoot: with a weaker throw the ball peaks at
   * or past the landing point and never rises above 1 before coming down.
   * At v₀ = 2 the peak coincides exactly with landing — zero overshoot;
   * above 2 the ball genuinely clears y = 1 mid-flight.
   *
   * Effective overshoot height: v₀² / (4(v₀−1)) − 1.
   */
  v0: NormalizedVelocity & WithRangeAbove<2>;
  overshoot?: never;
}

/**
 * All valid overBounce config shapes.
 * The base-only case uses `overshoot = 0.3` at runtime.
 */
export type OverBounceConfig =
  | OverBounceOvershootConfig
  | OverBounceV0Config
  | OverBounceBaseConfig;

/**
 * Create an over-bounce ease-out function.
 *
 * The ball launches from 0, flies above 1 (the target), then settles through
 * a series of parabolic bounces that all share the same gravitational constant
 * as the initial arc.
 *
 * @example
 * ```ts
 * // Default: 0.3 overshoot, 3 bounces, 60% decay
 * const fn = createOverBounceOut();
 *
 * // Pinned first peak
 * const fn = createOverBounceOut({ overshoot: 0.5, bounces: 4 });
 *
 * // Specify initial velocity instead of overshoot
 * const fn = createOverBounceOut({ v0: 4.0, bounces: 2 });
 * ```
 */
export function createOverBounceOut(config: OverBounceConfig = {}): EasingFn {
  const numBounces = Math.max(0, config.bounces ?? 3);
  const decay = Math.max(0, Math.min(1, config.decay ?? 0.6));
  const v0 = 'v0' in config ? config.v0 : undefined;

  // ── Resolve g, v0r, and effective overshoot P ────────────────────────────
  let g: number;
  let v0r: number;
  let P: number;

  if (v0 !== undefined) {
    if (v0 <= 2) {
      throw new RangeError(
        `v0 must be > 2 (got ${v0}); the arc peaks at u = v0/(2(v0-1)), ` +
          `which lies outside [0, 1] when v0 ≤ 2 — no overshoot occurs`,
      );
    }
    v0r = v0;
    g = 2 * (v0 - 1);
    P = (v0 * v0) / (2 * g) - 1; // = v0² / (4(v0−1)) − 1
  } else {
    P = ('overshoot' in config ? config.overshoot : undefined) ?? 0.3;
    const disc = (1 + 2 * P) * (1 + 2 * P) - 1;
    g = 2 * (1 + 2 * P) + 2 * Math.sqrt(disc);
    v0r = 1 + g / 2;
  }

  // ── Bounce heights ────────────────────────────────────────────────────────
  // Geometric decay from the throw peak P. Per-bounce ratio = (1−decay)^(1/N)
  // so the last bounce retains exactly P·(1−decay) of the original overshoot.
  const ratio = numBounces === 0 ? 0 : Math.pow(1 - decay, 1 / numBounces);
  const heights = geometricHeights(P, ratio, numBounces);

  // ── Time budget ───────────────────────────────────────────────────────────
  // Under constant gravity, flight time ∝ √height.
  // Arc: ascent from 0 to 1+P (height 1+P) + descent from 1+P to 1 (height P).
  const durations = symmetricBounceDurations(heights);
  const arcDuration: number = Math.sqrt(1 + P) + Math.sqrt(P);
  const totalDuration: number =
    arcDuration + durations.reduce((a, b) => a + b, 0);
  const wArc: number = arcDuration / totalDuration;

  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;

    // ── Arc phase ─────────────────────────────────────────────────────────
    if (t < wArc) {
      const u = t / wArc;
      return v0r * u - 0.5 * g * u * u;
    }

    // ── Bounces above 1 (direction = +1: right-side-up from bounce) ──────
    return evaluateBounceSeries(t, wArc, heights, durations, totalDuration, +1);
  };
}

/**
 * Over-bounce easing family.
 *
 * The ball launches from 0, overshoots 1, then settles through decaying
 * parabolic bounces — all under the same gravitational constant as the arc.
 *
 * `overBounce.out`, `overBounce.in`, etc. use defaults (0.3 overshoot, 3 bounces, 60% decay).
 * Call `overBounce(config).out` for custom configuration.
 *
 * @example
 * ```ts
 * overBounce.out                                          // default
 * overBounce({ overshoot: 0.5, bounces: 4 }).out         // higher peak, more bounces
 * overBounce({ v0: 5, bounces: 2 }).out                  // velocity-driven arc
 * overBounce({ bounces: 0 }).out                         // pure parabolic arc, no bounces
 * ```
 */
export const overBounce = makeCallableFamilyFromOut<OverBounceConfig>(
  createOverBounceOut,
  { overshoot: 0.3, bounces: 3, decay: 0.6 },
);
