/**
 * Spring DHO easing — damped harmonic oscillator step response
 *
 * A DHO (damped harmonic oscillator) models a mass on a spring with friction.
 * Its "step response" is how the system moves from rest to a new equilibrium
 * when the target suddenly changes — like a weight on a spring whose anchor
 * point is instantly moved. The weight overshoots the new resting position,
 * bounces, and settles. That trajectory is the easing curve.
 *
 * Spring easings are configured with the number of visible V-excursions
 * (bounces) and the total amplitude decay from first to last peak.
 *
 * ## Coefficients
 *
 * ωd "omega-d" (damped angular frequency) — how fast the spring oscillates.
 *   Derived from bounces: ωd = π · (bounces + 0.5).
 *   More bounces = higher frequency = more oscillations in [0, 1].
 *
 * γ "gamma" (damping rate) — how fast the oscillation envelope decays.
 *   Derived from bounces and decay: γ = −(bounces + 0.5) · ln(r),
 *   where r is the per-V-excursion amplitude ratio from total decay.
 *   Higher decay = larger γ = oscillations die out faster.
 *
 * r (amplitude ratio) — fraction of amplitude retained each V-excursion.
 *   r = (1 − decay)^(1/(N−1)) where N = bounces + 0.5.
 *   At r = 0.5, each peak is half the previous. At r → 0, total decay.
 *
 * ## Formulas
 *
 * Underdamped (bounces > 0):
 *   f(t) = 1 − e^(−γt) [cos(ωd·t) + ((γ − v0)/ωd)·sin(ωd·t)]
 *   When v0 = 0: starts from rest (f(0) = 0, f'(0) = 0). First peak overshoot = r.
 *
 * Non-oscillating (bounces = 0):
 *   decay is reinterpreted as overdamping ∈ [0, 1], using the same map as
 *   `overdampedSpring`: ζ = 10^(overdamping²) ∈ [1, 10].
 *
 *   f_raw(t) = 1 − e^(−γt)·(cosh(βt) + (γ − v0)·t·sinhc(βt))
 *   β = γ·√(1 − 1/ζ²),  γ = 12
 *
 *   decay = 0 gives the critically damped boundary (β = 0).
 *
 * A settling quarter-cycle (+0.5) is added automatically so the curve
 * finishes approaching the target from below. A phase correction ψ/π is
 * also added to compensate for the phase shift introduced by the
 * zero-initial-velocity condition, ensuring the oscillatory term's
 * zero-crossing aligns exactly with t = 1.
 */

import {
  clampNormalized,
  type NormalizedProgress,
  type NormalizedVelocity,
} from '@penner/smart-primitive';
import { makeCallableFamilyFromOut } from '../callableFamily';
import type { EasingFn } from '../types';
import { solveMonotone1D } from '../utils';
import {
  dhoCriticalOrOverdamped,
  dhoFirstPeakOvershoot,
} from './dhoStepResponse';
import type { BounceCount } from './innerSpring';
import {
  createRawSpringPhysicsOut,
  isRawConfig,
  type SpringPhysicsRawAmplitudeConfig,
  type SpringPhysicsRawConfigBase,
  type SpringPhysicsRawVelocityConfig,
} from './physicsSpringRaw';
import {
  amplitudeRatio,
  dampingRate,
  settlingPhaseCorrection,
} from './springHelpers';

/** Settling rate used by the bounces=0 non-oscillating branch. */
const CRITICAL_SETTLING_RATE = 12;
/** Shared damping-ratio cap with overdampedSpring: ζ ∈ [1, 10]. */
const OVERDAMPED_ZETA_MAX = 10;

/**
 * Base parameters shared by the bounces+decay configurations. Mutually
 * exclusive with the raw `mass`/`stiffness`/`damping` branch.
 */
interface SpringPhysicsConfigBase {
  stiffness?: never;
  damping?: never;
  mass?: never;
  /**
   * Number of V-shaped excursions of the curve away from y = 1 and back.
   * Each bounce is a single visual oscillation — an overshoot peak and its
   * return to the target line. An additional settling quarter-cycle (+0.5) is
   * added internally so the curve finishes approaching the target from below.
   *
   * - 0 = non-oscillating branch (critical at decay = 0; overdamped otherwise)
   * - 1 = one overshoot, then settle
   * - 4 = four V-excursions (default — matches Figma spring conventions)
   *
   * The default differs from `spring`/`innerSpring`/`outerSpring` (which
   * default to 1) because `physicsSpring` models a full DHO step response
   * where multiple visible oscillations are the norm.
   *
   * @default 4
   */
  bounces?: BounceCount | number;

  /**
   * Total amplitude decay from first to last peak, as a fraction (0–1).
   * Represents the fraction of amplitude lost over the full series of oscillations.
   * - 0 = no decay (all peaks equal amplitude)
   * - 0.95 = 95% of amplitude lost; last peak retains 5% of first (default)
   * - 1 = full decay (effectively no visible oscillation)
   *
   * When `bounces = 0` (non-oscillating), this parameter is reinterpreted as
   * `overdamping` and mapped to damping ratio `ζ = 10^(decay²) ∈ [1, 10]`.
   * - 0 = critically damped boundary (fastest non-oscillating)
   * - 1 = most overdamped (most languid tail)
   *
   * @default 0.95
   */
  decay?: NormalizedProgress;
}

/** Velocity branch: initial slope at t = 0 sets the easing impulse. */
interface SpringPhysicsVelocityConfig extends SpringPhysicsConfigBase {
  /**
   * Initial velocity of the easing curve at t = 0. Changes the DHO from
   * a pure step response (v0 = 0) to one with an initial impulse.
   *
   * Unlike `spring`/`innerSpring`/`outerSpring`, which floor v0 at 1 to
   * preserve their cruise-phase construction, `physicsSpring` accepts
   * arbitrary v0 (any real number).
   *
   * - 0 = step response from rest (default, identical to original behavior)
   * - Positive values = faster start, more overshoot
   * - Negative values = starts moving backward before settling
   *
   * @default 0
   */
  v0: NormalizedVelocity;
  amplitude?: never;
}

/** Amplitude branch: target overshoot at the first peak. */
interface SpringPhysicsAmplitudeConfig extends SpringPhysicsConfigBase {
  /**
   * Target overshoot amount at the first peak (f(t₁) − 1).
   * Resolved to an equivalent `v0` at config time via a 1D numerical solver.
   *
   * Must be ≥ the zero-velocity first-peak amplitude (amplitude ratio `r`).
   * Values below `r` are clamped to `r` (equivalent to v0 = 0).
   */
  amplitude: number;
  v0?: never;
}

/**
 * Configuration for Spring DHO easing functions.
 *
 * Two parallel parameterizations of the spring's shape axis:
 *
 * - `bounces` + `decay` — UX-friendly knobs that count visible V-excursions
 *   and the total amplitude lost across them. The curve lands cleanly at
 *   `(t = 1, y = 1)` thanks to settling/phase corrections.
 * - `mass` + `stiffness` + `damping` — raw DHO physics, interpreted in
 *   normalized `t ∈ [0, 1]` time. No settling correction; the curve is
 *   whatever literal physics says.
 *
 * Supply either `v0` or `amplitude` (mutually exclusive) on top of either
 * shape axis to control the initial impulse. Omit both for the default
 * step response (v0 = 0).
 */
export type SpringPhysicsConfig =
  | SpringPhysicsVelocityConfig
  | SpringPhysicsAmplitudeConfig
  | SpringPhysicsConfigBase
  | SpringPhysicsRawConfigBase
  | SpringPhysicsRawVelocityConfig
  | SpringPhysicsRawAmplitudeConfig;

/**
 * Analytical first-peak information for a spring ease-out.
 *
 * For the DHO step response with zero initial velocity, the first peak
 * occurs when sin(ωd·t) = 0, i.e. at t₁ = π/ωd = 1/N where
 * N = bounces + 0.5 + settlingPhaseCorrection(r).
 * The peak value is f(t₁) = 1 + r (overshoot = r, the amplitude ratio).
 *
 * Returns { time: 0, overshoot: 0 } for critically damped (bounces ≤ 0).
 */
export interface SpringPhysicsPeakInfo {
  /** Time of first peak in [0, 1] */
  time: number;
  /** Amount the first peak exceeds 1.0 (equals amplitude ratio r) */
  overshoot: number;
}

/**
 * Compute the analytical first-peak time and overshoot for a spring ease-out.
 *
 * For the underdamped DHO step response (bounces > 0), the derivative
 * f'(t) = 0 when sin(ωd·t) = 0. The first positive root is at
 * t₁ = π/ωd = 1/N where N = bounces + 0.5 + settlingPhaseCorrection(r),
 * and the peak value there is 1 + r where r is the per-V-excursion
 * amplitude ratio derived from `decay`.
 *
 * For critically damped springs (bounces = 0), there is no overshoot:
 * returns `{ time: 0, overshoot: 0 }`.
 *
 * @param config - Spring configuration (bounces and decay)
 * @returns The time (in [0, 1]) and overshoot amount of the first peak
 *
 * @example
 * ```ts
 * const { time, overshoot } = springPhysicsFirstPeak({ bounces: 4, decay: 0.95 });
 * // time ≈ 0.222 (1/4.5), overshoot ≈ 0.422
 * ```
 */
export function springPhysicsFirstPeak(
  config: SpringPhysicsConfig = {},
): SpringPhysicsPeakInfo {
  const bounces = Math.max(0, config.bounces ?? 4);
  if (bounces <= 0) return { time: 0, overshoot: 0 };

  const Nbase = bounces + 0.5;
  const totalDecay = clampNormalized(config.decay ?? 0.95);
  const r = amplitudeRatio(totalDecay, Nbase);
  const N = Nbase + settlingPhaseCorrection(r);

  return {
    time: 1 / N,
    overshoot: r,
  };
}

// ---------------------------------------------------------------------------
// Amplitude solver: resolve v0 from a desired first-peak amplitude
// ---------------------------------------------------------------------------

/**
 * Find the v0 that produces a given first-peak overshoot using bisection.
 *
 * The overshoot function is monotonically increasing for v0 ≥ 0.
 * If the desired amplitude is below the v0=0 overshoot (= r), returns 0
 * (clamped to the minimum achievable step-response overshoot).
 *
 * Converges to ≤ 1e-6 within 20 iterations.
 */
function solveV0ForAmplitude(
  amplitude: number,
  omegaD: number,
  gamma: number,
): number {
  const baseOvershoot = dhoFirstPeakOvershoot(0, omegaD, gamma);
  if (amplitude <= baseOvershoot) return 0;

  return solveMonotone1D(
    v0 => dhoFirstPeakOvershoot(v0, omegaD, gamma),
    amplitude,
  );
}

// ---------------------------------------------------------------------------
// Easing function construction
// ---------------------------------------------------------------------------

/**
 * Create a Spring DHO ease-out function.
 *
 * Uses the physically correct DHO step response. The `bounces` parameter
 * sets the damped angular frequency (ωd), and `decay` sets the exponential
 * damping rate (γ). An extra settling quarter-cycle (+0.5) is added so the
 * curve settles toward the target from below.
 *
 * For bounces > 0 (underdamped):
 *   N  = bounces + 0.5 + ψ/π       (phase-corrected count)
 *   ωd = π · N                      (damped angular frequency)
 *   r  = (1 − decay)^(1/(N₀−1))    (per-V-excursion amplitude ratio, N₀ = bounces + 0.5)
 *   γ  = −N · ln(r)                 (damping rate)
 *   ψ  = atan(−ln(r)/π)            (phase shift from zero-velocity start)
 *   f(t) = 1 − e^(−γt) [cos(ωd·t) + ((γ − v0)/ωd)·sin(ωd·t)]
 *
 * The phase correction ensures the oscillatory term crosses zero at t = 1,
 * so the curve smoothly meets the target regardless of envelope magnitude.
 * When v0 = 0, the first peak overshoot equals r.
 *
 * For bounces = 0 (non-oscillating):
 *   overdamping = decay
 *   ζ = 10^(overdamping²),  β = 12·√(1 − 1/ζ²)
 *   f(t) = 1 − e^(−12t)·(cosh(βt) + (12 − v0)·t·sinhc(βt))
 */
export function createSpringPhysicsOut(
  config: SpringPhysicsConfig = {},
): EasingFn {
  // Raw mass/stiffness/damping branch — literal physics, no settling correction.
  // See ADR-0002.
  if (isRawConfig(config)) {
    return createRawSpringPhysicsOut(config);
  }

  const bounces = Math.max(0, config.bounces ?? 4);
  const totalDecay = clampNormalized(config.decay ?? 0.95);

  // Non-oscillating boundary: decay controls overdamping.
  if (bounces <= 0) {
    const v0 = 'v0' in config ? (config.v0 ?? 0) : 0;
    const gamma = CRITICAL_SETTLING_RATE;
    const zeta = Math.pow(OVERDAMPED_ZETA_MAX, totalDecay * totalDecay);
    const beta = gamma * Math.sqrt(1 - 1 / (zeta * zeta));
    return (t: number) => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      return dhoCriticalOrOverdamped(t, gamma, beta, v0);
    };
  }

  // Compute r from the base count (bounces + 0.5 settling quarter-cycle)
  const Nbase = bounces + 0.5;
  const r = amplitudeRatio(totalDecay, Nbase);

  // Seed with the v0=0 phase correction; the amplitude solver needs ωd and γ
  // to map a target overshoot to a v0.
  let N = Nbase + settlingPhaseCorrection(r);
  let omegaD = Math.PI * N;
  let gamma = dampingRate(N, r);

  const isAmplitude = 'amplitude' in config && config.amplitude !== undefined;
  const explicitV0 = 'v0' in config ? (config.v0 ?? 0) : 0;

  // Resolve v0 once with the v0=0 phase correction.
  let v0 = isAmplitude
    ? solveV0ForAmplitude(config.amplitude!, omegaD, gamma)
    : explicitV0;

  // For v0 ≠ 0, the phase correction shifts. For the amplitude branch, the
  // shifted ωd/γ also shifts the first-peak overshoot, so re-solve v0 against
  // the refined parameters. Two refinement passes are enough to drive the
  // residual error well below 1e-6 for any realistic config.
  if (v0 !== 0) {
    for (let i = 0; i < 2; i++) {
      N = Nbase + settlingPhaseCorrection(r, v0, Nbase);
      omegaD = Math.PI * N;
      gamma = dampingRate(N, r);
      if (isAmplitude) {
        v0 = solveV0ForAmplitude(config.amplitude!, omegaD, gamma);
      }
    }
  }

  // DHO response with initial velocity v0, written as a single phase-shifted cosine:
  //   f(t) = 1 − C·e^(−γt)·cos(ωd·t − ψ)
  //   where C = √(1 + sinCoeff²),  ψ = arctan(sinCoeff),  sinCoeff = (γ − v0)/ωd
  const sinCoeff = (gamma - v0) / omegaD;
  const oscAmplitude = Math.sqrt(1 + sinCoeff * sinCoeff);
  const phaseShift = Math.atan2(sinCoeff, 1);

  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return (
      1 -
      oscAmplitude * Math.exp(-gamma * t) * Math.cos(omegaD * t - phaseShift)
    );
  };
}

/**
 * Spring DHO easing family with damped oscillation.
 *
 * `physicsSpring.out`, `physicsSpring.in`, etc. use the defaults (4 bounces, 95% decay).
 * Call `physicsSpring(config).out` for custom configuration.
 *
 * `bounces = 0` enters a non-oscillating mode where `decay` controls
 * overdamping (0 = critically damped boundary, 1 = most overdamped).
 *
 * @example
 * ```ts
 * physicsSpring.out                                      // default
 * physicsSpring({ bounces: 0, decay: 0 }).out           // critically damped boundary
 * physicsSpring({ bounces: 0, decay: 0.9 }).out         // heavily overdamped
 * physicsSpring({ bounces: 6, decay: 0.99 }).out        // tight spring
 * physicsSpring({ bounces: 4, v0: 5 }).out              // initial impulse via velocity
 * physicsSpring({ bounces: 4, amplitude: 0.6 }).out     // initial impulse via first-peak target
 * physicsSpring({ stiffness: 100, damping: 10 }).out    // raw m/k/c — literal physics
 * physicsSpring({ stiffness: 200, damping: 30, mass: 2 }).out  // overdamped via raw config
 * ```
 */
export const physicsSpring = makeCallableFamilyFromOut(
  createSpringPhysicsOut,
  {},
);
