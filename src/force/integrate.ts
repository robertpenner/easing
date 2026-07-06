/**
 * Second-order viscous ODE integrator and shared infrastructure.
 *
 * Provides the numerical integration engine for all viscous easing
 * variants. The ODE models motion through viscous fluid:
 *
 *   ẍ + γẋ = F(t, x, v)
 *
 * Different easing functions supply different force functions F,
 * but all share this integration and normalization pipeline.
 */

import {
  NormalizedProgress,
  NormalizedTime,
  NormalizedVelocity,
} from '@penner/smart-primitive';
import type { EasingFn } from '../types';

// ── Force function type ────────────────────────────────────────────────

/**
 * The state passed to a force function at each integration step.
 */
export interface ForceState {
  /** Current time in [0, 1] */
  time: NormalizedTime;

  /** Current position of the object */
  position: NormalizedProgress;

  /** Current velocity of the object */
  velocity: NormalizedVelocity;
}

/**
 * A force function that determines the driving force at each instant.
 *
 * The integrator calls this at each time step to compute the net
 * acceleration (before drag is subtracted). The function receives
 * the full state so it can implement position-dependent forces
 * (like springs), time-dependent forces (like pulses), or
 * velocity-dependent forces (like thrust limiting).
 *
 * @returns The force (acceleration contribution) at this instant
 */
export type ForceFn = (state: ForceState) => number;

// ── Numerical integration ──────────────────────────────────────────────

/**
 * Number of evenly-spaced samples in the precomputed lookup table.
 * 1024 gives sub-0.1% interpolation error for smooth curves.
 */
export const NUM_SAMPLES = 1024;

/**
 * Integrate the second-order ODE using the classical Runge-Kutta method (RK4).
 *
 * The system of equations:
 *   dx/dt = v                    (velocity drives position)
 *   dv/dt = F(t, x, v)          (net force drives velocity)
 *
 * Initial conditions: x(0) = 0, v(0) = 0  (object starts at rest)
 *
 * The force function F is responsible for ALL forces acting on the object,
 * including drag, springs, pressure, etc. The integrator simply evaluates
 * whatever net force the caller provides.
 *
 * RK4 evaluates the derivatives at four points per time step
 * (start, two midpoints, end) and takes a weighted average,
 * achieving fourth-order accuracy: error ∝ dt⁴.
 *
 * @param forceFn - Net force as a function of (time, position, velocity)
 * @param sampleCount - Number of time steps (and lookup table entries)
 * @returns A Float64Array of position values at evenly spaced times t = i/n
 */
export function integrate(forceFn: ForceFn, sampleCount: number): Float64Array {
  const timeStep = 1 / sampleCount;
  const positions = new Float64Array(sampleCount + 1);

  let position = 0;
  let velocity = 0;

  for (let i = 0; i <= sampleCount; i++) {
    positions[i] = position;

    if (i < sampleCount) {
      const time = i * timeStep;

      // Net acceleration from the combined force function
      const acceleration = (t: number, x: number, v: number) =>
        forceFn({ time: t, position: x, velocity: v });

      // RK4: evaluate slopes at four points across the time step
      //
      // Stage 1: slopes at the start of the step
      const accel1 = acceleration(time, position, velocity);
      const vel1 = velocity;

      // Stage 2: slopes at the midpoint, using stage 1 estimates
      const accel2 = acceleration(
        time + 0.5 * timeStep,
        position + 0.5 * timeStep * vel1,
        velocity + 0.5 * timeStep * accel1,
      );
      const vel2 = velocity + 0.5 * timeStep * accel1;

      // Stage 3: slopes at the midpoint, using stage 2 estimates
      const accel3 = acceleration(
        time + 0.5 * timeStep,
        position + 0.5 * timeStep * vel2,
        velocity + 0.5 * timeStep * accel2,
      );
      const vel3 = velocity + 0.5 * timeStep * accel2;

      // Stage 4: slopes at the end of the step, using stage 3 estimates
      const accel4 = acceleration(
        time + timeStep,
        position + timeStep * vel3,
        velocity + timeStep * accel3,
      );
      const vel4 = velocity + timeStep * accel3;

      // Weighted average of the four slope estimates (1:2:2:1)
      position += (timeStep / 6) * (vel1 + 2 * vel2 + 2 * vel3 + vel4);
      velocity += (timeStep / 6) * (accel1 + 2 * accel2 + 2 * accel3 + accel4);
    }
  }

  return positions;
}

// ── Lookup table to easing function ────────────────────────────────────

/**
 * Build a normalized easing function from a precomputed position table.
 *
 * The raw position values x(t) from integration don't necessarily end
 * at exactly 1. This function normalizes by dividing by x(1), so the
 * resulting easing satisfies f(0) = 0 and f(1) = 1.
 *
 * At evaluation time, the easing uses linear interpolation between
 * adjacent table entries for O(1) lookup.
 *
 * @param positions - Evenly-spaced position values from integration
 * @returns A normalized easing function f: [0, 1] → [0, 1]
 */
export function tableToEasing(positions: Float64Array): EasingFn {
  const sampleCount = positions.length - 1;
  const finalPosition = positions[sampleCount];

  // Degenerate case: object didn't move — fall back to linear
  if (finalPosition <= 0) {
    return (t: number) => t;
  }

  const normalizationScale = 1 / finalPosition;

  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;

    // Map t to a (potentially fractional) index into the table
    const continuousIndex = t * sampleCount;
    const lowerIndex = Math.floor(continuousIndex);
    const interpolationFraction = continuousIndex - lowerIndex;

    // Linear interpolation between adjacent samples, then normalize
    const lowerValue = positions[lowerIndex]!;
    const upperValue = positions[lowerIndex + 1]!;
    return (
      (lowerValue + interpolationFraction * (upperValue - lowerValue)) *
      normalizationScale
    );
  };
}
