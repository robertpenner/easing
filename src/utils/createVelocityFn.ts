import type { EasingFn, VelocityFn } from '../types';

export interface CreateVelocityFnOptions {
  /** Step size for finite difference. @default 1e-6 */
  step?: number;
  /**
   * When set, boundary values (u near 0 or 1) are evaluated at this distance
   * from the boundary instead — useful for functions with numerical instability
   * at the endpoints (e.g., Bézier curves).
   *
   * When unset, boundaries use forward/backward difference at the actual endpoint.
   */
  boundarySample?: number;
}

/**
 * Creates a velocity function (numerical derivative) for an easing function,
 * returning the slope at a given time between 0 and 1.
 * It uses central difference in the interior and one-sided differences at boundaries.
 */
export function createVelocityFn(
  easingFn: EasingFn,
  options: CreateVelocityFnOptions = {},
): VelocityFn {
  const { step: h = 1e-6, boundarySample } = options;

  return u => {
    // Interior: central difference
    if (u > h && u < 1 - h) {
      return (easingFn(u + h) - easingFn(u - h)) / (2 * h);
    }

    if (boundarySample !== undefined) {
      // Sample from a safe interior point instead of the boundary
      const sample = u <= h ? boundarySample : 1 - boundarySample;
      return (easingFn(sample + h) - easingFn(sample - h)) / (2 * h);
    }

    // Forward difference at left boundary
    if (u <= h) {
      return (easingFn(u + h) - easingFn(u)) / h;
    }
    // Backward difference at right boundary
    return (easingFn(u) - easingFn(u - h)) / h;
  };
}
