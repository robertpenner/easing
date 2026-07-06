import type { EasingFn, JerkFn } from '../types';

export interface CreateJerkFnOptions {
  /** Step size for finite difference. @default 1e-3 */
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
 * Creates a jerk function (numerical third derivative) for an easing function.
 *
 * Uses a third-order finite difference directly on the position function:
 *   f'''(u) ≈ (f(u+2h) - 2f(u+h) + 2f(u-h) - f(u-2h)) / (2h³)
 *
 * This is more accurate than chaining through velocity and acceleration,
 * because it avoids compounding numerical noise from intermediate derivatives.
 *
 * The step size defaults to 1e-3 (larger than acceleration's 1e-4)
 * because third differences amplify floating-point noise even more.
 */
export function createJerkFn(
  easingFn: EasingFn,
  options: CreateJerkFnOptions = {},
): JerkFn {
  const { step: h = 1e-3, boundarySample } = options;
  const twoH3 = 2 * h * h * h;

  return u => {
    // Interior: third-order central difference
    if (u > 2 * h && u < 1 - 2 * h) {
      return (
        (easingFn(u + 2 * h) -
          2 * easingFn(u + h) +
          2 * easingFn(u - h) -
          easingFn(u - 2 * h)) /
        twoH3
      );
    }

    if (boundarySample !== undefined) {
      // Sample from a safe interior point instead of the boundary
      const sample = u <= 2 * h ? boundarySample : 1 - boundarySample;
      return (
        (easingFn(sample + 2 * h) -
          2 * easingFn(sample + h) +
          2 * easingFn(sample - h) -
          easingFn(sample - 2 * h)) /
        twoH3
      );
    }

    // Left boundary: forward third difference
    // f'''(u) ≈ (f(u+3h) - 3f(u+2h) + 3f(u+h) - f(u)) / h³
    if (u <= 2 * h) {
      const h3 = h * h * h;
      return (
        (easingFn(u + 3 * h) -
          3 * easingFn(u + 2 * h) +
          3 * easingFn(u + h) -
          easingFn(u)) /
        h3
      );
    }

    // Right boundary: backward third difference
    // f'''(u) ≈ (f(u) - 3f(u-h) + 3f(u-2h) - f(u-3h)) / h³
    const h3 = h * h * h;
    return (
      (easingFn(u) -
        3 * easingFn(u - h) +
        3 * easingFn(u - 2 * h) -
        easingFn(u - 3 * h)) /
      h3
    );
  };
}
