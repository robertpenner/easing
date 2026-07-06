/**
 * Raw mass/stiffness/damping engine for `physicsSpring`.
 *
 * This module owns the literal-physics shape axis: it interprets raw
 * `mass`/`stiffness`/`damping` in pre-normalized `t ∈ [0, 1]` time, with no
 * settling or phase correction. It is the internal seam behind
 * `physicsSpring`'s raw config branch (see ADR-0002); the public
 * `SpringPhysicsConfig` union and the `bounces`+`decay` axis live in
 * `physicsSpring.ts`.
 *
 *   ω₀ = √(stiffness / mass),   ζ = damping / (2·√(stiffness · mass))
 */

import type { NormalizedVelocity } from '@penner/smart-primitive';
import type { EasingFn } from '../types';
import { solveMonotone1D } from '../utils';
import {
  dhoCriticalOrOverdamped,
  dhoFirstPeakOvershoot,
  dhoUnderdamped,
} from './dhoStepResponse';

/** Floor for clamping mass to avoid division-by-zero in ω₀ = √(k/m). */
const MIN_MASS = Number.EPSILON;

/** Boundary at which we treat ζ as critically damped (continuous at this point
 *  via the cosh/sinhc form, so the value only affects which branch we take). */
const CRITICAL_DAMPING_THRESHOLD = 1;

/**
 * Raw mass/stiffness/damping configuration — alternative shape axis, mutually
 * exclusive with `bounces`+`decay`. See ADR-0002.
 *
 * Numbers are interpreted in pre-normalized `t ∈ [0, 1]` time, not seconds:
 *   ω₀ = √(stiffness / mass),   ζ = damping / (2·√(stiffness · mass))
 *
 * No settling/phase correction is applied — the curve evolves under literal
 * physics. The standard `t ≥ 1 → 1` clamp catches any residual end-gap if the
 * system has not fully settled by `t = 1`. Pick `stiffness`/`damping` such
 * that the system is effectively settled, or accept a small end-jump.
 *
 * `mass` is optional and defaults to 1 (matching Framer Motion / React
 * Spring conventions).
 */
export interface SpringPhysicsRawConfigBase {
  /** Spring constant. Required to enter the raw branch. */
  stiffness: number;
  /** Damping coefficient. Required. */
  damping: number;
  /** @default 1 */
  mass?: number;
  bounces?: never;
  decay?: never;
}

/** Raw branch + initial-velocity impulse. */
export interface SpringPhysicsRawVelocityConfig extends SpringPhysicsRawConfigBase {
  /**
   * Initial slope of the curve at `t = 0`. Under the literal-physics
   * interpretation this equals the raw physical velocity at the start of the
   * step response. Mutually exclusive with `amplitude`.
   */
  v0: NormalizedVelocity;
  amplitude?: never;
}

/** Raw branch + target first-peak overshoot. */
export interface SpringPhysicsRawAmplitudeConfig extends SpringPhysicsRawConfigBase {
  /**
   * Target overshoot at the first peak (f(t₁) − 1). Resolved to a v0 at
   * config time via the same 1D bisection used by the bounces+decay branch.
   * Works in all damping regimes — even overdamped systems produce a peak
   * when given enough positive v0.
   */
  amplitude: number;
  v0?: never;
}

/** Any of the raw config shapes. */
export type SpringPhysicsRawConfig =
  | SpringPhysicsRawConfigBase
  | SpringPhysicsRawVelocityConfig
  | SpringPhysicsRawAmplitudeConfig;

/**
 * Type guard: does this config select the raw m/k/c branch?
 *
 * Presence of `stiffness` is the trigger (it has no default; if the user
 * supplies it, they want raw physics).
 */
export function isRawConfig(config: {
  stiffness?: unknown;
}): config is SpringPhysicsRawConfig {
  return 'stiffness' in config && config.stiffness !== undefined;
}

/**
 * Resolve the raw m/k/c config to physical coefficients in pre-normalized
 * `t ∈ [0, 1]` time, with clamping for degenerate inputs.
 *
 *   ω₀ = √(stiffness / mass)        natural angular frequency
 *   ζ  = damping / (2·√(km))        damping ratio
 *
 * Per ADR-0002 decision 6, validation is clamping (not throwing): mass is
 * floored at `Number.EPSILON` to avoid division by zero, stiffness and
 * damping are floored at 0 to avoid unstable growth.
 */
function resolveRawCoefficients(config: SpringPhysicsRawConfigBase): {
  omega0: number;
  zeta: number;
} {
  const mass = Math.max(MIN_MASS, config.mass ?? 1);
  const stiffness = Math.max(0, config.stiffness);
  const damping = Math.max(0, config.damping);
  const omega0Raw = Math.sqrt(stiffness / mass);
  // Floor for cosh/sinh stability: with t ∈ [0, 1], we need β·t ≲ 700 (the
  // overflow threshold for cosh in double precision). Beyond ω₀ ≈ 700 the
  // system settles essentially instantly within [0, 1] anyway, so collapse
  // to the degenerate (ω₀ = 0, ζ = 0) branch — which produces a step at
  // t = 0 via the existing endpoint clamps.
  const omega0 = omega0Raw <= 700 ? omega0Raw : 0;
  // Guard the denominator: when stiffness = 0, ω₀ = 0 and ζ is undefined.
  // Returning ζ = 0 in that pathological case keeps the underdamped branch
  // taken; the resulting curve is essentially flat (no restoring force).
  const denom = 2 * Math.sqrt(stiffness * mass);
  const zeta = omega0 > 0 && denom > 0 ? damping / denom : 0;
  return { omega0, zeta };
}

/**
 * First-peak overshoot for a raw-mode DHO with given (ω₀, ζ, v0).
 *
 * - For ζ < 1: analytical formula via the underdamped first-peak math.
 * - For ζ ≥ 1: no oscillation, but a positive enough v0 still produces a
 *   single-excursion peak. Numerically scan [0, 1] for the maximum; if the
 *   curve is monotonic (max at t = 1 ⇒ value = 1), the overshoot is 0.
 *
 * Monotonically increasing in v0 for v0 ≥ 0 in both regimes, so callers can
 * bisect on v0 to hit a target overshoot.
 */
function rawFirstPeakOvershoot(
  v0: NormalizedVelocity,
  omega0: number,
  zeta: number,
): number {
  if (omega0 === 0) return 0;
  if (zeta < CRITICAL_DAMPING_THRESHOLD) {
    const gamma = zeta * omega0;
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    return dhoFirstPeakOvershoot(v0, omegaD, gamma);
  }
  const k = zeta * omega0;
  const beta = omega0 * Math.sqrt(zeta * zeta - 1);
  // Sample [0, 1] at 1024 points to find the peak; resolution is more than
  // enough for the bisection that calls into here. Returns 0 if the curve
  // never exceeds 1.
  let maxOvershoot = 0;
  for (let i = 1; i < 1024; i++) {
    const t = i / 1024;
    const overshoot = dhoCriticalOrOverdamped(t, k, beta, v0) - 1;
    if (overshoot > maxOvershoot) maxOvershoot = overshoot;
  }
  return maxOvershoot;
}

/** Bisect on v0 to hit a target raw-mode first-peak overshoot. */
function solveRawV0ForAmplitude(
  amplitude: number,
  omega0: number,
  zeta: number,
): number {
  const baseOvershoot = rawFirstPeakOvershoot(0, omega0, zeta);
  if (amplitude <= baseOvershoot) return 0;

  return solveMonotone1D(
    v0 => rawFirstPeakOvershoot(v0, omega0, zeta),
    amplitude,
  );
}

/**
 * Build the ease-out function for a raw m/k/c config.
 *
 * Branches on ζ:
 * - ζ < 1: underdamped formula via `dhoUnderdamped` (cos/sin form)
 * - ζ ≥ 1: critical/overdamped via `dhoCriticalOrOverdamped` (cosh/sinhc form,
 *   continuous through ζ = 1)
 *
 * No settling/phase correction is applied. The standard `t ≥ 1 → 1` clamp
 * catches any residual end-gap.
 */
export function createRawSpringPhysicsOut(
  config: SpringPhysicsRawConfig,
): EasingFn {
  const { omega0, zeta } = resolveRawCoefficients(config);

  const isAmplitude = 'amplitude' in config && config.amplitude !== undefined;
  const explicitV0 = 'v0' in config ? (config.v0 ?? 0) : 0;
  const v0 = isAmplitude
    ? solveRawV0ForAmplitude(config.amplitude!, omega0, zeta)
    : explicitV0;

  if (zeta < CRITICAL_DAMPING_THRESHOLD) {
    const gamma = zeta * omega0;
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    // Guard the formula against degenerate physics: omegaD = 0 collapses to
    // no oscillation at all (return 0 between the endpoint clamps), and any
    // non-finite coefficient triggers the same fallback. See ADR-0002 dec. 6.
    if (!Number.isFinite(gamma) || !Number.isFinite(omegaD) || omegaD === 0) {
      return (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 0);
    }
    return (t: number) => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      return dhoUnderdamped(t, gamma, omegaD, v0);
    };
  }

  const k = zeta * omega0;
  const beta = omega0 * Math.sqrt(zeta * zeta - 1);
  // Guard against absurd coefficients (ω₀ subnormal × ζ huge produces NaN
  // through cosh/sinh overflow). If anything is non-finite, fall back to a
  // step at t = 0 — the system has settled by any positive t.
  if (!Number.isFinite(k) || !Number.isFinite(beta) || k > 700 || beta > 700) {
    return (t: number) => (t <= 0 ? 0 : 1);
  }
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return dhoCriticalOrOverdamped(t, k, beta, v0);
  };
}
