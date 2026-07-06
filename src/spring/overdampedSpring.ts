/**
 * Overdamped easing — normalized DHO step response in the overdamped regime.
 *
 * An overdamped spring has more damping than needed to prevent oscillation —
 * the curve approaches the target slowly, like a hydraulic door closer or
 * a piston in cold oil. Higher damping produces increasingly languid motion.
 *
 * ## Two-axis API
 *
 * - `overdamping ∈ [0, 1]`: how far past critical damping the spring sits.
 *   Squared-exponential map to the damping ratio: `ζ = 10^(overdamping²) ∈ [1, 10]`.
 *   - `0`   = critically damped (ζ = 1; sharp arrival from rest)
 *   - `0.5` = ζ = 10^0.25 ≈ 1.78 (moderate overdamping; default)
 *   - `1`   = ζ = 10 (most sluggish)
 *
 *   The cap at ζ = 10 is empirical: beyond this value the curve shape stops
 *   changing visibly (it asymptotes to a fixed ease-in-out limit), so
 *   exposing higher ζ would waste slider range. For exact-physics damping
 *   ratios use `physicsSpring({ bounces: 0 })` for the critical boundary.
 *
 * - `v0 ∈ [0, ∞)`: initial slope of the curve at t = 0. Default 0 (slow start).
 *   Negative values are clamped to 0.
 *   - `v0 = 0` = slow start (zero initial slope; default)
 *   - `0 < v0 < λ_fast` = monotonic, increasingly sharp start
 *   - `v0 ≥ λ_fast` = overshoot: curve peaks above 1 then descends to 1
 *
 *   λ_fast = k + β depends on `overdamping`. The DHO never oscillates
 *   regardless of v0; any overshoot peak is a single excursion driven by the
 *   initial impulse, not by natural-frequency ringing.
 *
 * ## Physics
 *
 * For ζ ≥ 1 with initial conditions x(0) = 0, x'(0) = v0, the (overdamped /
 * critical) DHO step response is:
 *
 *   x(t) = 1 − e^(−kt)·(cosh(βt) + (k − v0)·t·sinhc(βt))
 *
 * where k = 12 (damping rate, matching `physicsSpring`'s critically damped γ),
 * β = k·√(1 − 1/ζ²), and `sinhc(x) = sinh(x)/x` (with `sinhc(0) = 1`). At
 * β = 0 this reduces exactly to `1 − (1 + (k − v0)·t)·e^(−kt)`, the critical
 * formula with initial slope v0. No special-casing needed at the boundary.
 *
 * ## Why this form (vs the textbook A/C exponential decomposition)
 *
 * The standard form is `x(t) = 1 − A·e^(−λ_s·t) + C·e^(−λ_f·t)` with
 * `A = (k+β−v0)/(2β)` and `C = (k−β−v0)/(2β)`. Both A and C have β in their
 * denominators, so as β → 0 (the critical limit) the formula evaluates to
 * ∞ − ∞ in floating point. The textbook form forces a special-case delegation
 * at the boundary, which creates a step-discontinuity in the slider — caught
 * by property tests as a "cliff" between the math curve at small ε > 0 and
 * the delegated critical curve at exactly 0.
 *
 * The cosh/sinhc form is mathematically equivalent for any β > 0 (verifiable
 * by expanding cosh and sinh into exponentials) and exact at β = 0 via
 * `sinhc(0) = 1`. One formula, no thresholds, no cliffs — the curve family
 * is provably continuous in `overdamping` everywhere.
 *
 * Full derivation and equivalence proof: see `docs/math/overdamped-spring.md`.
 *
 * Like `exponential`, the raw response doesn't reach exactly 1 at t = 1, so the
 * curve is normalized: f(t) = x(t) / x(1).
 */

import {
  clampNormalized,
  type NormalizedProgress,
  type NormalizedVelocity,
  type WithClamped,
  type WithRangeAbove,
} from '@penner/smart-primitive';
import { makeCallableFamilyFromOut } from '../callableFamily';
import type { EasingFn } from '../types';
import { dhoCriticalOrOverdamped } from './dhoStepResponse';

/**
 * Damping rate `k` in the normalized [0, 1] time domain. Held fixed at 12
 * to match the critically damped curve produced by `physicsSpring({bounces:0})`,
 * giving continuity across the boundary where `overdamping = 0`.
 */
const SETTLING_RATE = 12;

/**
 * Maximum damping ratio ζ. Squared-exponential map: ζ = ZETA_MAX^(overdamping²) ∈ [1, ZETA_MAX].
 * Squaring concentrates slider resolution at the low end where small ζ changes
 * are most visually distinct, and compresses the high end where the curve asymptotes.
 */
const ZETA_MAX = 10;

export interface OverdampedConfig {
  /**
   * How far past critical damping the spring sits, on a normalized [0, 1] scale.
   * Squared-exponential map to the damping ratio ζ:
   *
   *   ζ = 10^(overdamping²) ∈ [1, 10]
   *
   * - `0`   = critically damped (ζ = 1; sharp arrival)
   * - `0.5` = ζ = 10^0.25 ≈ 1.78 (moderate overdamping; default)
   * - `1`   = ζ = 10 (most sluggish)
   *
   * The squaring concentrates slider resolution at the low end where small ζ
   * changes are most visually distinct, and compresses the high end where the
   * curve shape asymptotes. The curve family is continuous end-to-end.
   *
   * @default 0.5
   */
  overdamping?: NormalizedProgress;

  /**
   * Initial slope of the curve at t = 0, clamped to `[0, ∞)`.
   *
   * - `v0 = 0` — slow start (zero initial slope; default)
   * - `0 < v0 < λ_fast` — monotonic; increasingly sharp start
   * - `v0 ≥ λ_fast` — overshoot: curve peaks above 1, descends to 1
   *
   * Negative values are clamped to 0. Allowing negative v0 would require the
   * spring to first move away from the target (anticipation dip); combined with
   * high overdamping this causes the normalization to blow up or flip sign,
   * producing curves that jump discontinuously as `overdamping` changes.
   *
   * λ_fast = k + β depends on `overdamping` (k = 12 fixed). The DHO does not
   * oscillate regardless of v0; any peak is a single excursion from the
   * initial impulse.
   *
   * @default 0
   */
  v0?: NormalizedVelocity & WithRangeAbove<0> & WithClamped;
}

export function createOverdampedOut(config: OverdampedConfig = {}): EasingFn {
  const overdamping = clampNormalized(config.overdamping ?? 0.5);
  const v0 = Math.max(0, config.v0 ?? 0);
  const k = SETTLING_RATE;

  // Squared-exponential map: ζ = ZETA_MAX^(overdamping²).
  // Squaring concentrates resolution at the low end where ζ changes are most
  // visually distinct, and compresses the high end where the curve asymptotes.
  const zeta = Math.pow(ZETA_MAX, overdamping * overdamping);
  const beta = k * Math.sqrt(1 - 1 / (zeta * zeta));

  // Normalize so f(1) = 1.
  const x1 = dhoCriticalOrOverdamped(1, k, beta, v0);
  // Pathological cases: x(1) ≤ 0 (extreme negative v0 whose curve hasn't
  // recovered by t = 1) or x(1) = 0 exactly. A non-positive x(1) would flip
  // the normalization sign, turning an anticipation dip into a spurious
  // overshoot. Fall back to identity rather than invert the curve.
  const scale = x1 > 0 && Number.isFinite(x1) ? 1 / x1 : 0;

  return t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (scale === 0) return t;
    return dhoCriticalOrOverdamped(t, k, beta, v0) * scale;
  };
}

/**
 * Overdamped spring easing — non-oscillating DHO step response.
 *
 * Two axes: `overdamping ∈ [0, 1]` (mapped to ζ ∈ [1, 10], default 0.5) and
 * `v0 ∈ [0, ∞)` (initial slope, default 0; negative values clamped to 0).
 * The curve never oscillates; with positive v0 it can produce an overshoot
 * peak (v0 ≥ λ_fast).
 *
 * `overdampedSpring.out` and friends use the defaults. Call
 * `overdampedSpring(config).out` for custom configuration.
 *
 * @example
 * ```ts
 * overdampedSpring.out                                       // default
 * overdampedSpring({ overdamping: 0.3 }).out                 // sharper tail
 * overdampedSpring({ overdamping: 0.85 }).out                // languid tail
 * overdampedSpring({ overdamping: 0.5, v0: 1 }).out          // sharp start
 * overdampedSpring({ overdamping: 0.5, v0: 30 }).out         // overshoot
 * overdampedSpring({ overdamping: 0 }).out                   // critically damped
 * ```
 */
export const overdampedSpring = makeCallableFamilyFromOut<OverdampedConfig>(
  createOverdampedOut,
  { overdamping: 0.5, v0: 0 },
);
