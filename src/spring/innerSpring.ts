/**
 * Spring Inner easing — bounded oscillation below the target
 *
 * innerSpring creates easing functions that oscillate around the target value
 * but never exceed it. The curve approaches 1, oscillates below it, and
 * settles exactly at 1. This is useful for animations where overshoot is
 * undesirable (e.g., opacity, colors, corner radius).
 *
 * Uses a two-phase construction:
 * 1. Cruise phase: linear segment from 0 at constant velocity v₀ = initialVelocity
 * 2. Bounded oscillation: f(t) = 1 − amp(u)·(1 + cos θ)
 *
 * Since (1 + cos θ) ≥ 0, the curve never exceeds 1.
 *
 * The internal amplitude A is derived from initialVelocity:
 *   A = (v₀ − 1) / (ωeff − 1)   where ωeff = ω − ln(retention)
 *
 * The amplitude envelope uses exponential decay: amp(u) = A·(1 − decay)^u
 * where u is the normalized position within the oscillation phase.
 *
 * Implementation: this primitive is a thin wrapper over the shared
 * `createBoundedSpringOut(+1, …)` in `springBounded.ts`, which also powers
 * `outerSpring` with `direction = −1`.
 */

import { makeCallableFamilyFromOut } from '../callableFamily';
import type { SpringBoundedConfig } from './springBounded';
import {
  boundedAmplitudeToV0,
  boundedEffectiveRate,
  boundedV0ToAmplitude,
  createBoundedSpringOut,
} from './springBounded';
import {
  DEFAULT_AMPLITUDE,
  DEFAULT_DECAY,
  MAX_AMPLITUDE,
  MAX_DECAY,
} from './springConstants';

export type { BounceCount } from '../types';
export type { SpringBoundedBase, SpringBoundedConfig } from './springBounded';
export { MAX_AMPLITUDE, MAX_DECAY };

/**
 * Compute ωeff for innerSpring: `(2·bounces + 0.5)·π − ln(1 − decay)`.
 * This is the maximum achievable initial velocity (when A = 1) and the
 * denominator in the v0 ↔ amplitude conversion.
 */
export function innerSpringEffectiveRate(
  bounces: number,
  decay: number,
): number {
  return boundedEffectiveRate(1, bounces, decay);
}

/**
 * Convert an initial velocity v0 to an amplitude for innerSpring.
 * `A = clamp(0, MAX_AMPLITUDE, (v0 − 1) / (ωeff − 1))`
 */
export function innerSpringV0ToAmplitude(
  v0: number,
  bounces: number,
  decay: number,
): number {
  return boundedV0ToAmplitude(1, v0, bounces, decay);
}

/**
 * Convert an amplitude to the equivalent initial velocity v0 for innerSpring.
 * `v0 = 1 + A·(ωeff − 1)`
 */
export function innerSpringAmplitudeToV0(
  amplitude: number,
  bounces: number,
  decay: number,
): number {
  return boundedAmplitudeToV0(1, amplitude, bounces, decay);
}

/**
 * Spring easing that oscillates below the target (never exceeds 1).
 *
 * `innerSpring.out`, `innerSpring.in`, etc. use defaults (1 bounce, 95% decay).
 * Call `innerSpring(config).out` for custom configuration.
 *
 * @example
 * ```ts
 * innerSpring.out                                    // default
 * innerSpring({ bounces: 3 }).out                   // more oscillations
 * innerSpring({ bounces: 2, decay: 0.5 }).out       // decaying oscillation
 * ```
 */
export const innerSpring = makeCallableFamilyFromOut<SpringBoundedConfig>(
  config => createBoundedSpringOut(1, config),
  {
    bounces: 1,
    decay: DEFAULT_DECAY,
    amplitude: DEFAULT_AMPLITUDE,
  },
);
