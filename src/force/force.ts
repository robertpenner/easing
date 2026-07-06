/**
 * General force-based easing — second-order motion under arbitrary forces.
 *
 * Models an object subject to any combination of forces:
 *
 *   ẍ = ΣFᵢ(t, x, v)
 *
 * Each force function receives the current state (time, position, velocity)
 * and returns its contribution to the net acceleration. Forces are summed,
 * and the resulting motion is integrated numerically (RK4) then normalized
 * so that f(0) = 0 and f(1) = 1.
 *
 * This is the most general easing primitive in the library. All other
 * force-based easings (`viscous`, `viscousPower`, `swim`) can be expressed
 * as specific combinations of force functions passed to `force()`.
 *
 * @example
 * ```ts
 * import { force, powerLawForce, viscousDrag } from './force';
 *
 * // Viscous easing as a sum of forces
 * const ease = force([powerLawForce(1, 36), viscousDrag(24)]);
 *
 * // Compression: constant push against increasing back-pressure
 * const compress = force([
 *   () => 50,                                         // constant driving force
 *   ({ position }) => -80 / (1 - position + 0.05),   // back-pressure
 *   viscousDrag(10),                                  // friction
 * ]);
 * ```
 */

import type { EasingFn } from '../types';
import type { ForceFn } from './integrate';
import { integrate, NUM_SAMPLES, tableToEasing } from './integrate';

/**
 * Create an easing function from a combination of force functions.
 *
 * The object starts at rest (position = 0, velocity = 0). At each time step,
 * all force functions are evaluated and summed to produce the net acceleration.
 * The resulting position curve is normalized to [0, 1].
 *
 * @param forces - Array of force functions to sum at each time step
 * @returns An easing function f: [0, 1] → [0, 1]
 */
export function force(forces: ForceFn[]): EasingFn {
  const combined: ForceFn = state => {
    let sum = 0;
    for (const f of forces) {
      sum += f(state);
    }
    return sum;
  };
  const positions = integrate(combined, NUM_SAMPLES);
  return tableToEasing(positions);
}
