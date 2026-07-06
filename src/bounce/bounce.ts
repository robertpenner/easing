/**
 * Bounce easing functions - mathematical bouncing animations
 *
 * Bounce easings use parabolic physics with a restitution coefficient
 * derived from the total amplitude decay, matching the parameter conventions
 * of this author's physics-based bounce implementation.
 */

import type {
  NormalizedProgress,
  NormalizedVelocity,
} from '@penner/smart-primitive';
import { makeCallableFamily, standardFamilyFromOut } from '../callableFamily';
import type { BounceCount, EasingFn, StandardEasingFamily } from '../types';
import {
  evaluateBounceSeries,
  geometricHeights,
  symmetricBounceDurations,
} from './bouncePhysics';

/**
 * Configuration for bounce easing
 */
export type BounceConfig = {
  /**
   * Number of bounces after the initial fall
   * @default 4
   */
  bounces?: BounceCount;

  /**
   * Total decay of bounce height from first to last bounce, as a fraction (0–1).
   * Represents the fraction of height lost over the full series of bounces.
   * - 0 = no decay (all bounces same height — unrealistic but valid)
   * - 0.95 = 95% of height lost; last bounce retains 5% of first (default)
   * - 1 = full decay (no visible bouncing)
   * @default 0.95
   */
  decay?: NormalizedProgress;

  /**
   * Initial downward velocity of the fall arc at t = 0.
   *
   * The curve opens with a parabolic fall from y = 0 to y = 1; this sets
   * how fast the ball is already moving at the start of that fall.
   *
   * - 0 = fall from rest (quadratic ease-in arc; default)
   * - Positive values = faster initial fall, shorter arc
   * - Negative values = anticipation: ball briefly rises above y = 0 before
   *   reversing and falling to the target, causing the curve to dip below 0
   *
   * @default 0
   */
  v0?: NormalizedVelocity;
};

/**
 * Create a bounce ease-out function
 *
 * Uses parabolic trajectories with a restitution coefficient derived from
 * the total decay parameter, matching the bounce physics model in this
 * author's physics-based easing toolkit.
 *
 * Physics model:
 * - Initial fall: half-parabola from position 0 to 1
 * - Each subsequent bounce: full parabola, height reduced by restitution²
 * - Time scales with velocity restitution (flight time ∝ velocity)
 * - Total height decay applied across all N bounces (not per-bounce)
 */
export function createBounceOut(config: BounceConfig = {}): EasingFn {
  const numBounces = Math.max(0, config.bounces ?? 4);
  const totalDecay = Math.max(0, Math.min(1, config.decay ?? 0.95));
  const v0 = config.v0 ?? 0;

  // Arc duration: time for the ball to fall from y=0 to y=1 under gravity g=2
  // with initial downward velocity v0. Solving v0·T + T² = 1 gives:
  const arcDuration = (-v0 + Math.sqrt(v0 * v0 + 4)) / 2;
  // Alpha is the initial slope of the arc in normalized arc time (= v0·T).
  // Arc shape: f_arc(u) = α·u + (1−α)·u²  (reduces to u² when v0 = 0).
  const alpha = v0 * arcDuration;

  // Calculate velocity restitution coefficient from total decay
  // Height of bounce n: h_n = restitution^(2n) · h_0 (height ∝ velocity²)
  // Total height ratio: restitution^(2(N-1)) = finalRatio
  const finalRatio = 1 - totalDecay;
  let e: number; // velocity restitution
  if (numBounces <= 1) {
    e = Math.sqrt(Math.max(0, finalRatio));
  } else {
    e = finalRatio <= 0 ? 0 : Math.pow(finalRatio, 1 / (2 * (numBounces - 1)));
  }

  // Special case: no bouncing (100% decay or 0 bounces) — arc is the whole curve
  if (numBounces === 0 || e === 0) {
    return (t: number) => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      return alpha * t + (1 - alpha) * t * t;
    };
  }

  // Per-bounce height ratio = e² (height ∝ velocity²).
  const heightRatio = e * e;
  const heights = geometricHeights(1, heightRatio, numBounces);
  const durations = symmetricBounceDurations(heights);

  const totalDuration = arcDuration + durations.reduce((a, b) => a + b, 0);
  const wArc = arcDuration / totalDuration;

  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;

    // Parabolic fall arc: 0 → 1
    if (t < wArc) {
      const u = t / wArc;
      return alpha * u + (1 - alpha) * u * u;
    }

    // Bounces below 1 (direction = -1: upside-down from overBounce)
    return evaluateBounceSeries(t, wArc, heights, durations, totalDuration, -1);
  };
}

/**
 * Bounce easing family
 *
 * Parabolic bouncing with total amplitude decay derived from a restitution
 * coefficient, matching the bounce physics in this author's physics-based
 * easing toolkit. Time scales as √height for physical realism.
 *
 * @example
 * ```ts
 * // Default bounce (4 bounces, 95% total decay)
 * const easeOut = bounce.out();
 *
 * // More pronounced bouncing
 * const easeOutBouncy = bounce.out({ bounces: 6, decay: 0.8 });
 *
 * // Subtle bouncing
 * const easeOutSubtle = bounce.out({ bounces: 2, decay: 0.99 });
 * ```
 */
function createBounceFamily(config: BounceConfig = {}): StandardEasingFamily {
  return standardFamilyFromOut(createBounceOut(config));
}

/**
 * Bounce easing family with configurable bounces and decay.
 *
 * `bounce.out`, `bounce.in`, etc. use the defaults (4 bounces, 95% decay).
 * Call `bounce({ bounces: 2 }).out` for custom configuration.
 *
 * @example
 * ```ts
 * bounce.out                                    // default
 * bounce({ bounces: 6, decay: 0.8 }).out       // custom
 * ```
 */
export const bounce = makeCallableFamily(createBounceFamily, {});
