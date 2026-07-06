/**
 * Spring Outer easing — oscillation that overshoots above the target
 *
 * outerSpring creates easing functions that overshoot above the target value
 * and oscillate back down to settle at 1. After the initial cruise phase,
 * the curve always stays at or above 1 in the oscillation phase.
 *
 * Uses a two-phase construction:
 * 1. Cruise phase: linear segment from 0 to (1 + A) where A is the base amplitude
 * 2. Above-bound oscillation: f(t) = 1 + amp(u)·(1 + cos θ)
 *
 * Since (1 + cos θ) ≥ 0, the oscillation stays ≥ 1 after the cruise phase.
 *
 * The amplitude envelope uses exponential decay: amp(u) = A·(1 − decay)^u
 * where u is the normalized position within the oscillation phase.
 *
 * Implementation: this primitive is a thin wrapper over the shared
 * `createBoundedSpringOut(−1, …)` in `springBounded.ts`, which also powers
 * `innerSpring` with `direction = +1`.
 */

import { makeCallableFamilyFromOut } from '../callableFamily';
import type { SpringBoundedConfig } from './springBounded';
import {
  boundedAmplitudeToV0,
  boundedEffectiveRate,
  boundedV0ToAmplitude,
  createBoundedSpringOut,
} from './springBounded';
import { DEFAULT_AMPLITUDE } from './springConstants';

/**
 * Compute ωeff for outerSpring: `(2·bounces − 0.5)·π + ln(1 − decay)`.
 * The denominator in the v0 ↔ amplitude conversion.
 */
export function outerSpringEffectiveRate(
  bounces: number,
  decay: number,
): number {
  return boundedEffectiveRate(-1, bounces, decay);
}

/**
 * Convert an initial velocity v0 to an amplitude for outerSpring.
 * `A = clamp(0, MAX_AMPLITUDE, (v0 − 1) / (1 + ωeff))`
 */
export function outerSpringV0ToAmplitude(
  v0: number,
  bounces: number,
  decay: number,
): number {
  return boundedV0ToAmplitude(-1, v0, bounces, decay);
}

/**
 * Convert an amplitude to the equivalent initial velocity v0 for outerSpring.
 * `v0 = 1 + A·(1 + ωeff)`
 */
export function outerSpringAmplitudeToV0(
  amplitude: number,
  bounces: number,
  decay: number,
): number {
  return boundedAmplitudeToV0(-1, amplitude, bounces, decay);
}

/**
 * Spring easing that overshoots above the target (≥ 1 after initial approach).
 *
 * `outerSpring.out`, `outerSpring.in`, etc. use defaults (1 bounce, 95% decay).
 * Call `outerSpring(config).out` for custom configuration.
 *
 * @example
 * ```ts
 * outerSpring.out                                     // default
 * outerSpring({ bounces: 3 }).out                    // more oscillations
 * outerSpring({ bounces: 2, decay: 0.5 }).out        // less aggressive decay
 * ```
 */
export const outerSpring = makeCallableFamilyFromOut<SpringBoundedConfig>(
  createBoundedSpringOut.bind(null, -1),
  {
    bounces: 1,
    decay: 0.95,
    amplitude: DEFAULT_AMPLITUDE,
  },
);
