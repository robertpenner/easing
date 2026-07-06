import type { AccelerationFn, EasingFn } from '../types';

export interface CreateAccelerationFnOptions {
  /** Step size for finite difference. @default 1e-4 */
  step?: number;
  /**
   * When set, boundary values (u near 0 or 1) are evaluated at this distance
   * from the boundary instead — useful for functions with numerical instability
   * at the endpoints.
   *
   * When unset, boundaries use forward/backward difference at the actual endpoint.
   */
  boundarySample?: number;
}

/**
 * Creates an acceleration function (numerical second derivative) for an easing function.
 *
 * Uses second-order central difference directly on the position function:
 *   f''(u) ≈ (f(u+h) - 2f(u) + f(u-h)) / h²
 *
 * This is more accurate than chaining two first-order derivatives, because
 * it avoids compounding numerical noise when the velocity function was
 * itself derived numerically.
 *
 * The step size defaults to 1e-4 (larger than the 1e-6 used for velocity)
 * because second differences amplify floating-point noise.
 */
export function createAccelerationFn(
  easingFn: EasingFn,
  options: CreateAccelerationFnOptions = {},
): AccelerationFn {
  const { step: h = 1e-4, boundarySample } = options;
  const h2 = h * h;

  return u => {
    // Interior: second-order central difference
    if (u > h && u < 1 - h) {
      return (easingFn(u + h) - 2 * easingFn(u) + easingFn(u - h)) / h2;
    }

    if (boundarySample !== undefined) {
      // Sample from a safe interior point instead of the boundary
      const sample = u <= h ? boundarySample : 1 - boundarySample;
      return (
        (easingFn(sample + h) - 2 * easingFn(sample) + easingFn(sample - h)) /
        h2
      );
    }

    // Left boundary: forward second difference
    if (u <= h) {
      return (easingFn(u + 2 * h) - 2 * easingFn(u + h) + easingFn(u)) / h2;
    }
    // Right boundary: backward second difference
    return (easingFn(u) - 2 * easingFn(u - h) + easingFn(u - 2 * h)) / h2;
  };
}
