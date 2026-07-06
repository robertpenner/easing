/**
 * Power-law viscous easing — pushing an object through viscous fluid
 * with a position-dependent restoring force.
 *
 * Models: ẍ + γẋ = a(1 − x)^p
 *
 * The force depends on remaining distance (1 − x), so it's strongest
 * at the start and weakens as the object approaches the target. The
 * exponent p controls how quickly the force drops off near the target.
 *
 * Built on top of `viscous()` using `powerLawForce` as the force strategy.
 */

import type { EasingFn } from '../types';
import { powerLawForce } from './powerLawForce';
import { viscous } from './viscous';

/**
 * Configuration for power-law viscous easing.
 */
export interface ViscousPowerConfig {
  /**
   * Force power exponent. Controls how the driving force depends on
   * remaining distance d = (1 − x).
   *
   * The force at position x is: F = force · d^power
   *
   * This shapes the character of the approach:
   *   - 0: constant force — push doesn't weaken near the target,
   *         producing a more linear feel
   *   - 1: linear spring — force proportional to distance remaining,
   *         recovers the classic overdamped DHO behavior
   *   - 2+: superlinear — force drops off faster near the target,
   *         producing heavier tails (more lingering near the end)
   *
   * @default 1
   */
  power?: number;

  /**
   * Damping coefficient γ (gamma). Controls the viscous drag strength.
   *
   * The drag force is −γ·velocity, opposing the direction of motion.
   * Higher values model thicker fluid and more resistance:
   *   - 5:   light fluid (water-like)
   *   - 24:  moderate viscosity
   *   - 100: very thick fluid (honey-like)
   *
   * @default 24
   */
  gamma?: number;

  /**
   * Force magnitude (a). Controls the strength of the driving force
   * and therefore the initial acceleration.
   *
   * At t = 0 the object is at x = 0 with remaining distance = 1,
   * so the initial acceleration is exactly equal to this value:
   * ẍ(0) = force · 1^power = force.
   *
   * Higher values push harder, producing faster initial motion:
   *   - 9:   gentle push
   *   - 36:  moderate push
   *   - 144: aggressive push
   *
   * @default 36
   */
  force?: number;
}

/**
 * Create a viscous easing function with a power-law restoring force.
 *
 * The object is pushed toward x = 1 by a force that depends on how far
 * it still has to go: F = force · (1 − x)^power. Viscous drag resists
 * the motion with force −gamma · velocity.
 *
 * The five phases of motion:
 *   1. Initial kick — force is at maximum, drag is zero (no velocity yet)
 *   2. Acceleration — object builds speed, drag grows
 *   3. Peak velocity — drag force equals driving force
 *   4. Deceleration — drag exceeds the weakening driving force
 *   5. Creep — slow asymptotic approach to the target
 *
 * @example
 * ```ts
 * // Default (linear spring, overdamped character)
 * const ease = viscousPower();
 *
 * // Constant force through thick fluid
 * const constant = viscousPower({ power: 0, gamma: 40 });
 *
 * // Heavy tail — force drops off as distance² near target
 * const heavy = viscousPower({ power: 2, gamma: 24, force: 36 });
 * ```
 *
 * @returns An easing function f: [0, 1] → [0, 1]
 */
export function viscousPower({
  power = 1,
  gamma = 24,
  force = 36,
}: ViscousPowerConfig = {}): EasingFn {
  return viscous({
    forceFn: powerLawForce(power, force),
    gamma,
  });
}
