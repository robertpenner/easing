/**
 * Concise physics-based bounce easing implementation
 */

import type { BounceConfig, EasingFn } from '../types';

/**
 * Create a physics-based bounce ease-out function (concise version)
 */
export function createConciseBounceOut(config: BounceConfig = {}): EasingFn {
  // Configuration with defaults
  const bounces = Math.max(0, Math.floor(config.bounces ?? 4));
  const restitution = Math.min(
    0.999999,
    Math.max(0, config.restitution ?? 0.7),
  );
  const initialVelocity = config.initialVelocity ?? 0;

  // Solve for gravity using bisection method
  const solveGravity = (): number => {
    const sumRestitution =
      bounces > 0 && restitution !== 1
        ? (restitution * (1 - Math.pow(restitution, bounces))) /
          (1 - restitution)
        : bounces;

    const totalTime = (g: number) => {
      const vI = Math.sqrt(
        Math.max(0, initialVelocity * initialVelocity + 2 * g),
      );
      return (vI - initialVelocity) / g + (2 * vI * sumRestitution) / g;
    };

    let [gLow, gHigh] = [1e-9, 1.0];

    // Expand bounds if needed
    while (totalTime(gHigh) > 1) gHigh *= 2;

    // Bisection search
    for (let i = 0; i < 160; i++) {
      const gMid = 0.5 * (gLow + gHigh);
      if (totalTime(gMid) > 1) gLow = gMid;
      else gHigh = gMid;
      if (Math.abs(totalTime(gMid) - 1) < 1e-12) break;
    }

    return 0.5 * (gLow + gHigh);
  };

  // Pre-calculate motion parameters
  const g = solveGravity();
  const vI = Math.sqrt(Math.max(0, initialVelocity * initialVelocity + 2 * g));
  const fallTime = (vI - initialVelocity) / g;

  // Build time boundaries for each segment
  const boundaries = [0, fallTime];
  let time = fallTime;
  let velocity = restitution * vI;

  for (let k = 1; k <= bounces; k++) {
    time += (2 * velocity) / g;
    boundaries.push(time);
    velocity *= restitution;
  }

  // Normalize to unit time
  const totalTime = time;
  if (Math.abs(totalTime - 1) > 1e-12) {
    for (let i = 0; i < boundaries.length; i++) {
      boundaries[i] /= totalTime;
    }
  }

  // Return the easing function with inline segment evaluation
  return (t: number): number => {
    // Find segment using binary search-like approach
    let segmentIndex = 0;
    for (let i = 1; i < boundaries.length; i++) {
      if (t < boundaries[i]) {
        segmentIndex = i - 1;
        break;
      }
      segmentIndex = i - 1;
    }

    // Calculate segment parameters
    const t0 = boundaries[segmentIndex];
    const tau = t - t0;

    if (segmentIndex === 0) {
      // Initial fall segment
      const a = (-0.5 * g) / (totalTime * totalTime);
      const b = -initialVelocity / totalTime;
      return 1 - ((a * tau + b) * tau + 1);
    } else {
      // Bounce segment
      const velocity =
        restitution * vI * Math.pow(restitution, segmentIndex - 1);
      const a = (-0.5 * g) / (totalTime * totalTime);
      const b = velocity / totalTime;
      return 1 - (a * tau + b) * tau;
    }
  };
}

/**
 * Concise bounce easing family
 *
 * More streamlined implementation that reduces code complexity
 * while maintaining physics-based realism.
 *
 * @example
 * ```ts
 * // Concise bounce with same physics as original
 * const easeOut = conciseBounce.out({ bounces: 4, restitution: 0.7 });
 * ```
 */
export const conciseBounce = {
  in: (config?: BounceConfig) => (t: number) =>
    1 - createConciseBounceOut(config)(1 - t),
  out: createConciseBounceOut,
  inOut: (config?: BounceConfig) => {
    const easeOut = createConciseBounceOut(config);
    return (t: number) => {
      if (t <= 0.5) return 0.5 * (1 - easeOut(1 - 2 * t));
      return 0.5 + 0.5 * easeOut(2 * t - 1);
    };
  },
};
