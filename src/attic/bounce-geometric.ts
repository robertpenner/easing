import type { EasingFn } from '../types';

/**
 * Configuration for geometric bounce easing
 */
export interface GeometricBounceConfig {
  /**
   * Number of bounces (excluding final half-bounce)
   * @default 3
   */
  bounces?: number;

  /**
   * Bounciness factor - controls amplitude and duration scaling
   * Each bounce is 1/bounciness times the previous bounce
   * @default 2.0
   */
  bounciness?: number;
}

/**
 * Create a geometric bounce ease-out function
 *
 * Uses mathematical geometric series with physics-corrected time scaling
 * to match real-world bounce physics while maintaining performance benefits.
 */
export function createGeometricBounceOut(
  config: GeometricBounceConfig = {},
): EasingFn {
  const bounces = Math.max(0, config.bounces ?? 8);
  // Clamp bounciness to avoid division by zero
  const bounciness = Math.max(1.001, config.bounciness ?? 2.0);

  // Physics correction: time should scale as sqrt(height), not linearly
  // Structure: [initial fall] + [bounce 1] + [bounce 2] + ... + [bounce n]
  const timeScaleFactor = Math.sqrt(bounciness);
  const heightScaleFactor = bounciness;

  // Calculate time segments: initial fall + bounces
  let totalTimeUnits = 0.5; // Initial fall gets half unit time (quicker fall)
  let bounceTimeUnit = 1 / timeScaleFactor; // First bounce time

  for (let i = 0; i < bounces; i++) {
    totalTimeUnits += bounceTimeUnit;
    bounceTimeUnit /= timeScaleFactor;
  }

  return (t: number): number => {
    // Normalize time to our total units
    const normalizedTime = t * totalTimeUnits;

    // Check if we're in the initial fall
    if (normalizedTime <= 0.5) {
      // Initial fall: quadratic from 0 to 1 (half parabola, quicker timing)
      const fallProgress = normalizedTime / 0.5; // Scale to [0, 1]
      return fallProgress * fallProgress;
    }

    // We're in a bounce - find which one
    let accumulatedTime = 0.5; // After initial fall
    let currentBounceTime = 1 / timeScaleFactor;
    let currentAmplitude = 1 / heightScaleFactor;

    for (let bounce = 0; bounce < bounces; bounce++) {
      const nextAccumulatedTime = accumulatedTime + currentBounceTime;

      if (normalizedTime <= nextAccumulatedTime || bounce === bounces - 1) {
        // We're in this bounce
        const bounceProgress =
          (normalizedTime - accumulatedTime) / currentBounceTime;

        // Full bounce: quadratic up and down within the amplitude
        const quadraticValue =
          currentAmplitude * (1 - Math.pow(2 * bounceProgress - 1, 2));
        return 1 - quadraticValue;
      }

      accumulatedTime = nextAccumulatedTime;
      currentBounceTime /= timeScaleFactor;
      currentAmplitude /= heightScaleFactor;
    }

    // Should have settled at target
    return 1;
  };
}

/**
 * Geometric bounce easing family
 *
 * Physics-corrected geometric bounce using proper time scaling.
 * Now matches real-world physics where time scales as √height.
 *
 * @example
 * ```ts
 * // Default physics-corrected geometric bounce
 * const easeOut = geometricBounce.out();
 *
 * // More pronounced bouncing with physics correction
 * const easeOutBouncy = geometricBounce.out({ bounces: 5, bounciness: 3.0 });
 *
 * // Subtle bouncing with realistic time scaling
 * const easeOutSubtle = geometricBounce.out({ bounces: 2, bounciness: 1.5 });
 * ```
 */
export const geometricBounce = {
  in: (config?: GeometricBounceConfig) => (t: number) =>
    1 - createGeometricBounceOut(config)(1 - t),
  out: createGeometricBounceOut,
  inOut: (config?: GeometricBounceConfig) => {
    const easeOut = createGeometricBounceOut(config);
    return (t: number) => {
      if (t <= 0.5) return 0.5 * (1 - easeOut(1 - 2 * t));
      return 0.5 + 0.5 * easeOut(2 * t - 1);
    };
  },
};
