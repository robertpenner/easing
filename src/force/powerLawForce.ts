/**
 * Power-law restoring force — the default force strategy for viscous easing.
 *
 * Models a position-dependent force that pushes an object toward a target:
 *
 *   F(x) = magnitude · (1 − x)^power
 *
 * The force is strongest at x = 0 (full remaining distance) and weakens
 * as the object approaches x = 1. The power controls how quickly the
 * force drops off near the target:
 *
 *   - power = 0: constant force (no distance feedback)
 *   - power = 1: linear spring (force proportional to remaining distance)
 *   - power > 1: superlinear (force vanishes faster near target, heavier tail)
 */

import type { ForceFn } from './integrate';

/**
 * Create a power-law restoring force function.
 *
 * @param power - How the force depends on remaining distance (1 − x).
 *   0 = constant, 1 = linear spring, 2+ = heavier tail.
 * @param magnitude - Force strength. Equals the initial acceleration
 *   since F(0) = magnitude · 1^power = magnitude.
 * @returns A ForceFn that applies F = magnitude · (1 − x)^power
 */
export function powerLawForce(power: number, magnitude: number): ForceFn {
  return ({ position }) => {
    const remainingDistance = 1 - position;
    return remainingDistance > 0
      ? magnitude * Math.pow(remainingDistance, power)
      : 0;
  };
}
