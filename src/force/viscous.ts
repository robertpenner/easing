/**
 * Viscous easing — driving force plus viscous drag.
 *
 * Convenience wrapper over `force()` for the common case where one of
 * the forces is viscous drag −γẋ. Equivalent to:
 *   `force([forceFn, viscousDrag(gamma)])`
 *
 * Models an object subject to an arbitrary driving force and viscous drag:
 *
 *   ẍ + γẋ = F(t, x, v)
 *
 * The object starts at rest (x = 0, v = 0). The force drives it forward,
 * and viscous drag resists the motion. The inertial term ẍ gives the system
 * "memory" — the object builds momentum, coasts, and gradually decelerates.
 */

import type { EasingFn } from '../types';
import { force } from './force';
import type { ForceFn } from './integrate';
import { viscousDrag } from './viscousDrag';

/**
 * Configuration for viscous easing — a driving force plus viscous drag.
 */
export interface ViscousConfig {
  /**
   * Driving force function (strategy pattern).
   *
   * Determines the force applied to the object at each instant.
   * Receives { time, position, velocity } and returns the force
   * (acceleration contribution). Viscous drag is added separately
   * via the `gamma` parameter.
   */
  forceFn: ForceFn;

  /**
   * Damping coefficient γ (gamma). Controls the viscous drag strength.
   *
   * The drag force is −γ·velocity, opposing the direction of motion.
   * Higher values model thicker fluid and more resistance:
   *   - 5:   light fluid (water-like)
   *   - 24:  moderate viscosity
   *   - 100: very thick fluid (honey-like)
   */
  gamma: number;
}

/**
 * Create a viscous easing function — driving force plus viscous drag.
 *
 * Convenience wrapper over `force()` that adds viscous drag −γẋ.
 * For the most general case, use `force()` directly with any
 * combination of force functions.
 *
 * @example
 * ```ts
 * // Custom force strategy: sinusoidal push through fluid
 * const wave = viscous({
 *   forceFn: ({ time }) => Math.sin(Math.PI * time) * 30,
 *   gamma: 20,
 * });
 *
 * // Constant force with high drag
 * const constant = viscous({
 *   forceFn: () => 10,
 *   gamma: 40,
 * });
 * ```
 *
 * @returns An easing function f: [0, 1] → [0, 1]
 */
export function viscous({ forceFn, gamma }: ViscousConfig): EasingFn {
  return force([forceFn, viscousDrag(gamma)]);
}
