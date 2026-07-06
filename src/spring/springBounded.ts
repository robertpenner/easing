/**
 * Shared bounded-spring implementation for `innerSpring` and `outerSpring`.
 *
 * The two bounded primitives are mirror images: one oscillates below the
 * target (`y ≤ 1`), the other above it (`y ≥ 1`). Their cruise-phase math
 * differs only in a handful of signs, so this module collapses both into a
 * single direction-parameterized implementation.
 *
 * Direction convention:
 *   `+1` ⇒ innerSpring  (oscillation lives below `y = 1`)
 *   `−1` ⇒ outerSpring   (oscillation lives above `y = 1`)
 *
 * Direction-dependent quantities:
 *   oscRate       = (2·bounces + d·0.5)·π
 *   effectiveRate = oscRate − d·ln(retention)
 *   ampDenom      = effectiveRate − d        (denominator in v0 ↔ amplitude)
 *   cruiseEnd num = 1 − d·A
 *   oscPhase      = d·π/2 + ω·u
 *   curve         = 1 − d·A·rᵘ·(1 + cos(d·π/2 + ωu))
 *
 * The amplitude → v0 → amplitude round-trip relations are likewise
 * direction-uniform; see `boundedEffectiveRate` and friends below.
 */

import {
  clampNormalized,
  type NormalizedProgress,
  type NormalizedVelocity,
  type WithRangeAbove,
} from '@penner/smart-primitive';
import type { BounceCount, EasingFn } from '../types';
import { DEFAULT_AMPLITUDE, MAX_AMPLITUDE, MAX_DECAY } from './springConstants';
import { amplitudeFromV0, v0FromAmplitude } from './springImpulse';

/** `+1` for innerSpring, `−1` for outerSpring. */
export type BoundedDirection = 1 | -1;

/** Shared shape/timing parameters for bounded spring easings. */
export interface SpringBoundedBase {
  /**
   * Number of V-shaped excursions of the curve away from y = 1 and back.
   * One bounce = one complete dip (innerSpring) or peak (outerSpring).
   *
   * @default 1
   */
  bounces?: BounceCount;

  /**
   * Per-cycle amplitude decay as a fraction (0–1). Controls how quickly
   * successive oscillations diminish.
   * - 0 = no decay (all cycles equal amplitude)
   * - 0.5 = each cycle is half the amplitude of the previous
   * - 0.95 = rapid settling; later cycles are barely visible
   *
   * Capped at 0.99999 to avoid numerical issues.
   *
   * @default 0.95
   */
  decay?: NormalizedProgress;
}

/** Velocity branch: initial slope at t = 0 sets amplitude internally. */
export interface SpringBoundedVelocityConfig extends SpringBoundedBase {
  /**
   * Initial slope of the easing curve at t = 0. Determines amplitude
   * internally via `A = (v₀ − 1) / (ωeff − d)`. Mutually exclusive with
   * `amplitude` — pass one or the other, not both.
   *
   * Must be ≥ 1. The curve opens with a linear lead-in from y = 0 at
   * slope v₀ that must reach y = 1 before the bounded oscillation can begin.
   * Below v₀ = 1 the lead-in never gets there — no oscillation can occur.
   * For arbitrary v0, use `physicsSpring`.
   *
   * - `1` = no oscillation (amplitude degenerates to 0)
   * - `3` (default) = moderate excursion
   * - Higher values produce faster starts and deeper excursion, capped at A = 1
   */
  v0: NormalizedVelocity & WithRangeAbove<1>;
  amplitude?: never;
}

/** Amplitude branch: oscillation scale set directly as a fraction (0–1). */
export interface SpringBoundedAmplitudeConfig extends SpringBoundedBase {
  /**
   * Oscillation amplitude as a fraction of the full range. Clamped to
   * `[0, 1 − 1e-8]`. Mutually exclusive with `v0` — pass one or the other,
   * not both.
   *
   * - `0` = no oscillation (linear)
   * - approaching `1` = thin cruise, deep oscillation
   *
   * The upper bound stays just below 1 so the cruise phase never fully
   * collapses; at exactly A=1 the oscillation would start at f(0⁺)=1 and
   * break C0 continuity with the boundary f(0)=0.
   *
   * When omitted, defaults to `DEFAULT_AMPLITUDE` (0.25).
   */
  amplitude?: number;
  v0?: never;
}

/**
 * Configuration for bounded spring easings (innerSpring, outerSpring).
 *
 * Specify either `v0` (initial velocity, determines amplitude) or `amplitude`
 * (direct scale) — not both.
 */
export type SpringBoundedConfig =
  | SpringBoundedVelocityConfig
  | SpringBoundedAmplitudeConfig;

/**
 * For `outerSpring` (direction = −1) the decay envelope reduces effectiveRate;
 * if it pulls effectiveRate below `oscRate/2` the oscillation collapses.
 * Cap decay at the threshold where `effectiveRate = oscRate/2`. For
 * `innerSpring` the envelope steepens effectiveRate, so no extra cap is
 * needed beyond `MAX_DECAY`.
 */
function maxDecayFor(direction: BoundedDirection, oscRate: number): number {
  if (direction === 1) return MAX_DECAY;
  return Math.min(MAX_DECAY, 1 - Math.exp(-oscRate / 2));
}

/**
 * Compute `ωeff` for a bounded spring.
 *   under (d=+1): `(2·bounces + 0.5)·π − ln(1 − decay)`  (envelope steepens)
 *   over  (d=−1): `(2·bounces − 0.5)·π + ln(1 − decay)`  (envelope softens)
 */
export function boundedEffectiveRate(
  direction: BoundedDirection,
  bounces: number,
  decay: number,
): number {
  const oscRate = (2 * Math.max(1, bounces) + direction * 0.5) * Math.PI;
  const cappedDecay = Math.min(
    maxDecayFor(direction, oscRate),
    clampNormalized(decay),
  );
  const retention = 1 - cappedDecay;
  return oscRate - direction * Math.log(retention);
}

/**
 * Convert an initial velocity v0 to an amplitude.
 *   `A = clamp(0, MAX_AMPLITUDE, (v0 − 1) / (ωeff − d))`
 */
export function boundedV0ToAmplitude(
  direction: BoundedDirection,
  v0: number,
  bounces: number,
  decay: number,
): number {
  const effectiveRate = boundedEffectiveRate(direction, bounces, decay);
  return amplitudeFromV0(v0, effectiveRate - direction);
}

/**
 * Convert an amplitude to the equivalent initial velocity v0.
 *   `v0 = 1 + A·(ωeff − d)`
 */
export function boundedAmplitudeToV0(
  direction: BoundedDirection,
  amplitude: number,
  bounces: number,
  decay: number,
): number {
  const effectiveRate = boundedEffectiveRate(direction, bounces, decay);
  return v0FromAmplitude(amplitude, effectiveRate - direction);
}

/**
 * Create a bounded ease-out function (innerSpring for `direction = +1`,
 * outerSpring for `direction = −1`).
 *
 * Two phases:
 *   1. Cruise: f(t) = cruiseSpeed · t  for t ∈ [0, cruiseEnd]
 *   2. Oscillation: f(u) = 1 − d·A·rᵘ·(1 + cos(d·π/2 + ω·u))
 *      where u = (t − cruiseEnd) / (1 − cruiseEnd) ∈ [0, 1].
 *
 * The cruise-end formula
 *   `cruiseEnd = (1 − d·A) / (1 − d·A + A·effectiveRate)`
 * places the join at the unique point where the cruise speed equals the
 * oscillation slope at u = 0, giving C0 + C1 continuity. See `innerSpring.ts`
 * for the full derivation of `effectiveRate = ωeff` (the sign of the
 * `ln(retention)` term flips with `direction`).
 */
export function createBoundedSpringOut(
  direction: BoundedDirection,
  config: SpringBoundedConfig = {},
): EasingFn {
  const bounces = Math.max(1, config.bounces ?? 1);
  const oscRate = (2 * bounces + direction * 0.5) * Math.PI;

  const decayCap = maxDecayFor(direction, oscRate);
  const decay = Math.min(decayCap, clampNormalized(config.decay ?? 0.95));
  const retention = 1 - decay;

  const effectiveRate = oscRate - direction * Math.log(retention);

  // Clamped to [0, MAX_AMPLITUDE] to keep a thin cruise; A=1 collapses
  // the cruise phase and breaks C0 continuity at t=0.
  const ampDenom = effectiveRate - direction;
  const amplitude =
    'v0' in config && config.v0 !== undefined
      ? amplitudeFromV0(config.v0, ampDenom)
      : Math.min(
          MAX_AMPLITUDE,
          Math.max(0, config.amplitude ?? DEFAULT_AMPLITUDE),
        );

  const cruiseHead = 1 - direction * amplitude;
  const cruiseEnd = cruiseHead / (cruiseHead + amplitude * effectiveRate);
  const cruiseSpeed = cruiseHead / cruiseEnd;
  const oscTimeScale = 1 / (1 - cruiseEnd);
  const phaseShift = (direction * Math.PI) / 2;

  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;

    if (t < cruiseEnd) {
      return cruiseSpeed * t;
    }

    const oscProgress = (t - cruiseEnd) * oscTimeScale;
    const oscPhase = phaseShift + oscRate * oscProgress;
    const envelope = amplitude * Math.pow(retention, oscProgress);
    return 1 - direction * envelope * (1 + Math.cos(oscPhase));
  };
}
