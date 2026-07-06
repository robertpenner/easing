/**
 * Spring easing — unbounded damped oscillation around the target
 *
 * Unlike `innerSpring` (bounded below 1) and `outerSpring` (bounded above 1),
 * `spring` oscillates both above and below the target. This produces
 * the classic spring/elastic feel where the animation overshoots in both
 * directions before settling.
 *
 * Uses a two-phase construction:
 * 1. Cruise phase: linear ramp from 0 at slope = v₀
 * 2. Damped sine oscillation: f(u) = 1 + A·retention^u·sin(ω·u)
 *
 * Since sin(0) = 0, the oscillation departs from exactly 1 at the join point,
 * giving a clean C¹ handoff from the cruise phase. The sine swings both
 * positive and negative, producing both overshoot and undershoot.
 *
 * The amplitude is derived from initial velocity:
 *   A = (v₀ − 1) / ω   where ω = bounces·π
 *
 * This is simpler than innerSpring's formula because sin'(0) = ω (the
 * ln(retention) envelope correction vanishes since sin(0) = 0).
 */

import {
  clampNormalized,
  type NormalizedProgress,
  type NormalizedVelocity,
  type WithRangeAbove,
} from '@penner/smart-primitive';
import { standardFamilyFromOut } from '../callableFamily';
import type { EasingFn, StandardEasingFamily } from '../types';
import type { BounceCount } from './innerSpring';
import {
  DEFAULT_DECAY,
  DEFAULT_OVERSHOOT,
  MAX_AMPLITUDE,
  MAX_DECAY,
} from './springConstants';
import { amplitudeFromV0, v0FromAmplitude } from './springImpulse';

/** Shared shape/timing parameters for the spring easing. */
export interface SpringBaseConfig {
  /**
   * Number of V-shaped excursions of the curve away from y = 1 and back.
   * Each bounce produces one overshoot and one undershoot (a full sine
   * half-cycle in both directions).
   *
   * The default of 4 matches `physicsSpring` — both two-sided primitives
   * share the same visual signature of multiple visible oscillations.
   *
   * @default 4
   */
  bounces?: BounceCount;

  /**
   * Per-cycle amplitude decay as a fraction (0–1). Controls how quickly
   * successive oscillations diminish.
   * - 0 = no decay (all cycles equal amplitude)
   * - 0.95 = rapid settling; later cycles are barely visible (default)
   *
   * Capped at 0.99999 to avoid numerical issues.
   *
   * @default 0.95
   */
  decay?: NormalizedProgress;
}

/** Velocity branch: initial slope at t = 0 sets amplitude internally. */
export interface SpringVelocityConfig extends SpringBaseConfig {
  /**
   * Initial slope of the easing curve at t = 0. Determines amplitude
   * internally via `A = (v₀ − 1) / ω`. Mutually exclusive with `amplitude` and `overshoot`.
   *
   * Must be ≥ 1. The curve opens with a linear lead-in from y = 0 at
   * slope v₀ that must reach y = 1 before the spring can start oscillating.
   * Below v₀ = 1 the lead-in never gets there — no oscillation can occur.
   * For arbitrary v0 (including negatives for anticipation), use `physicsSpring`.
   *
   * - `1` = no oscillation (amplitude degenerates to 0)
   * - `3` (default) = moderate oscillation
   * - Higher values produce faster starts and deeper oscillation, capped at A ≈ 1
   */
  v0: NormalizedVelocity & WithRangeAbove<1>;
  amplitude?: never;
  overshoot?: never;
}

/** Amplitude branch: oscillation scale set directly as a fraction (0–1). */
export interface SpringAmplitudeConfig extends SpringBaseConfig {
  /**
   * Oscillation amplitude as a fraction of the full range (0–1). Mutually
   * exclusive with `v0` and `overshoot`.
   *
   * - `0` = no oscillation (linear)
   * - `1` = full oscillation (no cruise phase)
   */
  amplitude: number;
  v0?: never;
  overshoot?: never;
}

/** Overshoot branch: guarantees the first local maximum is at exactly `1 + overshoot`. */
export interface SpringOvershootConfig extends SpringBaseConfig {
  /**
   * Desired height of the first oscillation peak above the target (1).
   * The spring will reach `1 + overshoot` at its first local maximum,
   * regardless of `bounces` and `decay`.
   *
   * Converted to amplitude internally via `overshoot / M(bounces, decay)`,
   * where M is the decayed envelope value at the first sine crest.
   * Mutually exclusive with `v0` and `amplitude`.
   */
  overshoot: number;
  v0?: never;
  amplitude?: never;
}

/**
 * All valid spring config shapes: the three explicit parameterizations plus the
 * base-only case (just `bounces` and/or `decay`, no parameterization field).
 * The base case uses `overshoot = DEFAULT_OVERSHOOT` at runtime.
 */
export type SpringConfig =
  | SpringVelocityConfig
  | SpringAmplitudeConfig
  | SpringOvershootConfig
  | SpringBaseConfig;

/**
 * The public type of the `spring` export: a `StandardEasingFamily` that is also
 * callable with four overloads covering every config shape.
 *
 * Mutual exclusivity of the three parameterized branches is enforced by the
 * `? never` fields on each config interface, surfaced as overload-resolution
 * errors at call sites.
 */
export type SpringFamily = StandardEasingFamily & {
  (config: SpringOvershootConfig): StandardEasingFamily;
  (config: SpringVelocityConfig): StandardEasingFamily;
  (config: SpringAmplitudeConfig): StandardEasingFamily;
  (config?: SpringBaseConfig): StandardEasingFamily;
};

/**
 * Compute M — the unscaled value of the oscillation envelope at the first peak.
 *
 * For `f(u) = A · retention^u · sin(ω·u)`, the first maximum occurs at:
 *   u* = atan2(ω, k) / ω   where k = −ln(retention)
 *
 * M = retention^u* · sin(ω·u*) is the envelope value at that point.
 * Using atan2 rather than atan handles k = 0 (decay = 0) correctly:
 *   atan2(ω, 0) = π/2  →  u* = 1/(2·bounces),  M = sin(π/2) = 1.
 *
 * Therefore: overshoot = amplitude × M, amplitude = overshoot / M.
 */
function peakFactor(oscRate: number, retention: number): number {
  const k = -Math.log(Math.max(retention, Number.EPSILON));
  const uStar = Math.atan2(oscRate, k) / oscRate;
  return Math.pow(retention, uStar) * Math.sin(oscRate * uStar);
}

/**
 * Convert an oscillation amplitude to the equivalent first-peak overshoot for `spring`.
 * `overshoot = amplitude × M(bounces, decay)`
 *
 * M is the decayed envelope value at the first sine crest; see `peakFactor`.
 */
export function springAmplitudeToOvershoot(
  amplitude: number,
  bounces: number,
  decay: number,
): number {
  const oscRate = Math.max(1, bounces) * Math.PI;
  const retention = 1 - clampNormalized(decay);
  return amplitude * peakFactor(oscRate, retention);
}

/**
 * Convert a desired first-peak overshoot to the amplitude needed for `spring`.
 * `amplitude = overshoot / M(bounces, decay)`
 */
export function springOvershootToAmplitude(
  overshoot: number,
  bounces: number,
  decay: number,
): number {
  const oscRate = Math.max(1, bounces) * Math.PI;
  const retention = 1 - clampNormalized(decay);
  return overshoot / peakFactor(oscRate, retention);
}

/**
 * Convert an initial velocity v0 to an amplitude for the spring.
 * `A = clamp(0, 1, (v0 − 1) / ω)` where `ω = bounces·π`
 *
 * Decay does not affect this conversion because the spring's
 * amplitude depends only on ω = bounces·π (the ln(retention) envelope
 * term vanishes at the cruise→oscillation join where sin(0) = 0).
 */
export function springV0ToAmplitude(v0: number, bounces: number): number {
  const oscRate = Math.max(1, bounces) * Math.PI;
  return amplitudeFromV0(v0, oscRate);
}

/**
 * Convert an amplitude to the equivalent initial velocity v0.
 * `v0 = 1 + A·ω` where `ω = bounces·π`
 *
 * Decay does not affect this conversion — see {@link springV0ToAmplitude}.
 * The cruise phase speed equals v0 = 1 + A·ω.
 */
export function springAmplitudeToV0(
  amplitude: number,
  bounces: number,
): number {
  const oscRate = Math.max(1, bounces) * Math.PI;
  return v0FromAmplitude(amplitude, oscRate);
}

/**
 * Create a spring ease-out function.
 *
 * ## Two-phase construction
 *
 * Phase 1 — cruise phase: f(t) = cruiseSpeed · t  for t ∈ [0, cruiseEnd]
 * Phase 2 — sine oscillation: f(u) = 1 + A·retention^u·sin(ω·u)
 *   where u = (t − cruiseEnd) / (1 − cruiseEnd) ∈ [0, 1]
 *   and ω = bounces·π
 *
 * ## C¹ join condition
 *
 * At the cruise→oscillation boundary:
 *   f_osc(0) = 1 + A·sin(0) = 1  ← matches cruise endpoint
 *   f_osc'(0) = A·ω              (ln(retention) term vanishes since sin(0)=0)
 *
 * Setting cruise speed = oscillation slope in t-space:
 *   cruiseSpeed = A·ω / (1 − cruiseEnd)
 *
 * With cruiseEnd = 1/(1+A·ω), cruiseSpeed = 1 + A·ω = v₀.
 * At A=1: cruiseSpeed = 1+ω (maximum velocity), cruiseEnd → 0.
 */
export function createSpringOut(config: SpringConfig = {}): EasingFn {
  const bounces = Math.max(1, config.bounces ?? 4);
  const decay = Math.min(
    MAX_DECAY,
    clampNormalized(config.decay ?? DEFAULT_DECAY),
  );

  const oscRate = bounces * Math.PI;
  const retention = 1 - decay;

  // The initial oscillation slope is A·ω (the ln(retention) term vanishes at
  // the cruise join because sin(0) = 0), so all branches resolve to amplitude.
  let amplitude: number;

  if ('v0' in config && config.v0 !== undefined) {
    // v0 sets the cruise speed directly: A = (v0 − 1) / ω, floored at v0 = 1.
    // Capped at MAX_AMPLITUDE so the cruise phase never collapses to zero length.
    amplitude = amplitudeFromV0(config.v0, oscRate);
  } else if ('overshoot' in config && config.overshoot !== undefined) {
    // overshoot pins the first-peak height: A = overshoot / M.
    // Not clamped — the contract is to guarantee 1 + overshoot exactly, even
    // if that requires A > 1 (cruise phase just shortens; it never reaches 0).
    amplitude = Math.max(0, config.overshoot / peakFactor(oscRate, retention));
  } else if ('amplitude' in config && config.amplitude !== undefined) {
    // Direct amplitude knob, capped at MAX_AMPLITUDE.
    amplitude = Math.min(MAX_AMPLITUDE, Math.max(0, config.amplitude));
  } else {
    // No parameterization supplied. Defaults: bounces = 4, decay = 0.95,
    // overshoot = DEFAULT_OVERSHOOT (0.25). oscRate and retention already
    // reflect those defaults, so peakFactor gives the correct M.
    amplitude = Math.max(0, DEFAULT_OVERSHOOT / peakFactor(oscRate, retention));
  }

  // cruiseEnd = 1/(1 + A·ω), cruiseSpeed = 1/cruiseEnd = 1 + A·ω = v0.
  // For v0/amplitude A ≤ MAX_AMPLITUDE < 1, keeping cruiseEnd bounded away from 0.
  // For the overshoot branch A can exceed 1, giving a shorter but non-zero cruise.
  const cruiseEnd = 1 / (1 + amplitude * oscRate);
  const cruiseSpeed = 1 / cruiseEnd;
  const oscTimeScale = 1 / (1 - cruiseEnd);

  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;

    if (t < cruiseEnd) {
      return cruiseSpeed * t;
    }

    const oscProgress = (t - cruiseEnd) * oscTimeScale;
    return (
      1 +
      amplitude *
        Math.pow(retention, oscProgress) *
        Math.sin(oscRate * oscProgress)
    );
  };
}

/** Build the four standard variants from the out factory. */
function buildSpringFamily(config: SpringConfig): StandardEasingFamily {
  return standardFamilyFromOut(createSpringOut(config));
}

/**
 * Overloaded callable for `spring`. Each call signature corresponds to one
 * config branch; mutual exclusivity is enforced by the `? never` fields on the
 * config interfaces. The variable type is the intersection of four call
 * signatures, so callers see four overloads while the implementation takes the
 * full `SpringConfig` union.
 */
const callSpring: {
  (config: SpringOvershootConfig): StandardEasingFamily;
  (config: SpringVelocityConfig): StandardEasingFamily;
  (config: SpringAmplitudeConfig): StandardEasingFamily;
  (config?: SpringBaseConfig): StandardEasingFamily;
} = (config: SpringConfig = {}): StandardEasingFamily =>
  buildSpringFamily(config);

/**
 * Spring easing — damped oscillation both above and below the target.
 *
 * `spring.out`, `spring.in`, etc. use defaults (4 bounces, 95% decay, overshoot 0.25).
 * Call `spring(config).out` for custom configuration.
 *
 * For strict DHO physics without a cruise phase, use `physicsSpring`.
 *
 * @example
 * ```ts
 * spring.out                                          // default
 * spring({ bounces: 3, decay: 0.7 }).out              // more oscillations
 * spring({ v0: 5, bounces: 2 }).out                   // fast start
 * spring({ amplitude: 0.5, bounces: 2 }).out          // controlled amplitude
 * spring({ overshoot: 0.4, bounces: 2 }).out          // pinned first peak
 * ```
 */
export const spring: SpringFamily = Object.assign(
  callSpring,
  buildSpringFamily({
    bounces: 4,
    decay: DEFAULT_DECAY,
    overshoot: DEFAULT_OVERSHOOT,
  }),
);
