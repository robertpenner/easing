/**
 * Analytic swimming easing — closed-form pulsed propulsion through viscous fluid.
 *
 * Unlike {@link swim} which starts from rest and uses RK4 numerical
 * integration, this version uses the steady-state solution where every
 * stroke is identical. The bang-bang force (constant during kick, zero
 * during glide) with viscous drag has an exact piecewise solution:
 *
 *   Kick:  v(t) = (1/γ)(1 − e^(−γt)) + v₀·e^(−γt)
 *   Glide: v(t) = v(τ)·e^(−γ(t−τ))
 *
 * The steady-state initial velocity v₀ is chosen so that velocity matches
 * at stroke boundaries (seamless loop condition):
 *
 *   v₀ = (1/γ)·(e^(γτ) − 1) / (e^(γT) − 1)
 *
 * Position is obtained by integrating velocity analytically per phase.
 * The result is normalized so that f(0) = 0 and f(1) = 1.
 */

import { clampNormalized } from '@penner/smart-primitive';
import type { EasingFn } from '../types';

/**
 * Configuration for analytic swimming easing.
 * Same parameters as {@link SwimConfig}.
 */
export interface SwimAnalyticConfig {
  /**
   * Number of kick/stroke cycles within the easing duration.
   * @default 3
   */
  strokes?: number;

  /**
   * Duty cycle — fraction of each cycle spent actively kicking.
   * @default 0.4
   */
  effort?: number;

  /**
   * Damping coefficient γ. Controls water viscosity.
   * @default 6
   */
  drag?: number;
}

/**
 * Compute displacement during a kick phase of duration d, starting at velocity vi.
 * v(t) = 1/γ + (vi − 1/γ)·e^(−γt)
 * x(d) = d/γ + (vi − 1/γ)·(1 − e^(−γd))/γ
 */
function kickDisplacement(vi: number, gamma: number, d: number): number {
  return d / gamma + ((vi - 1 / gamma) * (1 - Math.exp(-gamma * d))) / gamma;
}

/**
 * Compute displacement during a glide phase of duration d, starting at velocity vi.
 * v(t) = vi·e^(−γt)
 * x(d) = vi/γ · (1 − e^(−γd))
 */
function glideDisplacement(vi: number, gamma: number, d: number): number {
  return (vi / gamma) * (1 - Math.exp(-gamma * d));
}

/**
 * Create an analytic swimming easing function — closed-form pulsed force.
 *
 * Every stroke cycle is identical, using the steady-state initial velocity
 * that satisfies the seamless loop condition v(T) = v(0). This differs
 * from the numerical {@link swim} which starts from rest; the analytic
 * version models an organism already in its swimming rhythm.
 *
 * @example
 * ```ts
 * const ease = swimAnalytic();
 * const frog = swimAnalytic({ strokes: 1, effort: 0.3, drag: 4 });
 * const jelly = swimAnalytic({ strokes: 6, effort: 0.2, drag: 15 });
 * ```
 *
 * @returns An easing function f: [0, 1] → [0, 1]
 */
export function swimAnalytic({
  strokes = 3,
  effort = 0.4,
  drag = 6,
}: SwimAnalyticConfig = {}): EasingFn {
  const gamma = drag;
  const T = 1 / strokes; // cycle period in normalized time
  const tau = T * effort; // kick duration within each cycle
  const glide = T - tau; // glide duration

  // Steady-state initial velocity for seamless looping.
  // v₀ = (1/γ)·(e^(γτ) − 1) / (e^(γT) − 1)
  const v0 =
    ((1 / gamma) * (Math.exp(gamma * tau) - 1)) / (Math.exp(gamma * T) - 1);

  // Velocity at end of kick phase (start of glide)
  // v(τ) = 1/γ + (v₀ − 1/γ)·e^(−γτ)
  const vTau = 1 / gamma + (v0 - 1 / gamma) * Math.exp(-gamma * tau);

  // Displacement per full stroke cycle
  const dxKick = kickDisplacement(v0, gamma, tau);
  const dxGlide = glideDisplacement(vTau, gamma, glide);
  const dxCycle = dxKick + dxGlide;

  // Total displacement over all strokes in [0, 1]
  const fullCycles = Math.floor(strokes);
  const fractional = strokes - fullCycles;
  let totalDisplacement = fullCycles * dxCycle;

  if (fractional > 0) {
    const partialT = fractional * T;
    if (partialT <= tau) {
      totalDisplacement += kickDisplacement(v0, gamma, partialT);
    } else {
      totalDisplacement +=
        dxKick + glideDisplacement(vTau, gamma, partialT - tau);
    }
  }

  const invTotal = 1 / totalDisplacement;

  return (t: number): number => {
    // if (t <= 0) return 0;
    // if (t >= 1) return 1;

    // Find which stroke cycle this time falls in
    const cycleIndex = Math.min(Math.floor(t / T), fullCycles);
    const tInCycle = t - cycleIndex * T;

    // Accumulated displacement from completed full cycles
    let x = Math.min(cycleIndex, fullCycles) * dxCycle;

    if (tInCycle <= tau) {
      x += kickDisplacement(v0, gamma, tInCycle);
    } else {
      x += dxKick + glideDisplacement(vTau, gamma, tInCycle - tau);
    }

    return clampNormalized(x * invTotal);
  };
}
