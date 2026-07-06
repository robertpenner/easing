/**
 * Bidirectional conversion between Penner spring parameters (bounces + decay)
 * and standard DHO (damped harmonic oscillator) physics parameters
 * (mass, stiffness, damping).
 *
 * Penner model: DHO step response parameterized by bounces + decay.
 *   - bounces → damped angular frequency ωd = π · N
 *   - decay   → amplitude ratio r, damping rate γ = −N · ln(r)
 *   - N includes a settling half-cycle (+0.5) and phase correction (+ψ/π)
 *
 * DHO model: standard damped harmonic oscillator with mass/stiffness/damping
 *   - omega_n = sqrt(k² + B²) (natural frequency)
 *   - stiffness = omega_n² * mass
 *   - damping_coeff = 2 * k * mass
 *
 * The duration parameter controls time-scaling: stiffness ∝ 1/T²,
 * damping ∝ 1/T. The relationship k = settlingMultiplier / T determines
 * how the damping coefficient maps to duration, where the settling
 * multiplier represents how many time constants fit within the duration.
 *
 * Note on Figma's spring model:
 * Figma enforces k = 6/T (settlingMultiplier = 6) AND derives B directly from
 * bounce count as B = π·(bounces+0.5)/T — with no phase correction. This fixes
 * r = exp(−6/(bounces+0.5)) as a consequence, making decay non-user-controllable.
 * The generic `pennerToSpring` here derives B from the user's decay (via r and γ),
 * which gives correct phase-corrected zero-crossings but is incompatible with
 * Figma's overconstrained model. See `apps/figma-penner-easing/src/ui/lib/pennerToFigmaSpring.ts`
 * for Figma-specific conversions.
 */

import type { Milliseconds, NormalizedProgress } from '@penner/smart-primitive';
import {
  amplitudeRatio,
  settlingPhaseCorrection,
} from './spring/springHelpers';

export interface SpringParams {
  mass: number;
  stiffness: number;
  damping: number;
}

export interface PennerSpringParams {
  bounces: number;
  decay: NormalizedProgress;
}

/**
 * Discriminated union result from `springToPenner`.
 *
 * - `underdamped` — oscillatory spring; `bounces` and `decay` are continuous floats
 * - `criticallyDamped` — on the boundary between oscillatory and overdamped
 * - `overdamped` — no oscillation; `dampingRatio` > 1
 */
export type SpringToPennerResult =
  | { kind: 'underdamped'; bounces: number; decay: NormalizedProgress }
  | { kind: 'criticallyDamped' }
  | { kind: 'overdamped'; dampingRatio: number };

/**
 * Convert Penner spring parameters (bounces + decay) to DHO physics parameters.
 *
 * Duration is baked into stiffness and damping via DHO time-scaling:
 * stiffness ∝ 1/T², damping ∝ 1/T.
 *
 * The settlingMultiplier (default 6) controls how the damping coefficient
 * relates to duration: k = settlingMultiplier / T. A value of 6 means the
 * duration spans 6 exponential time constants (~0.25% residual).
 *
 * @param bounces - Number of half-cycles
 * @param decay - Total decay as a fraction (0–1)
 * @param durationMs - Spring duration in milliseconds (default 1000)
 * @param settlingMultiplier - Time constants per duration (default 6)
 * @returns DHO spring parameters { mass, stiffness, damping }
 */
export function pennerToSpring(
  bounces: number,
  decay: NormalizedProgress,
  durationMs: Milliseconds = 1000,
  settlingMultiplier = 6,
): SpringParams {
  const mass = 1;
  const durationSec = durationMs / 1000;

  // k = settlingMultiplier / T (damping rate = half the damping coefficient)
  const k = settlingMultiplier / durationSec;

  // Amplitude ratio using Nbase = bounces + 0.5 (before phase correction)
  const Nbase = bounces + 0.5;
  const totalDecay = Math.max(0, Math.min(1, decay));
  const r = amplitudeRatio(totalDecay, Nbase);

  // From the decay envelope: k = (B/π) * -ln(r)
  // → B = k * π / (-ln(r))
  // No explicit phase correction needed: the lnR !== 0 path derives B from
  // the damping relationship (k and r), and the lnR === 0 path has r = 1
  // where settlingPhaseCorrection(1) = 0, so Nbase === N.
  const lnR = r > 0 ? Math.log(r) : -50;
  const B = lnR === 0 ? (Nbase * Math.PI) / durationSec : (k * Math.PI) / -lnR;

  // DHO parameters
  const omegaN2 = k * k + B * B;

  return {
    mass,
    stiffness: omegaN2 * mass,
    damping: 2 * k * mass,
  };
}

/**
 * Convert DHO physics parameters back to Penner bounces + decay.
 *
 * Duration must be provided explicitly — different spring systems derive
 * duration differently from the physics parameters.
 *
 * Returns a discriminated union covering all three damping regimes:
 * - `underdamped` — oscillatory spring with continuous bounces + decay
 * - `criticallyDamped` — on the boundary (no oscillation)
 * - `overdamped` — no oscillation, with the raw damping ratio
 *
 * @param mass - DHO mass
 * @param stiffness - DHO stiffness (ω_n² × mass)
 * @param damping - DHO damping coefficient (2 × k × mass)
 * @param durationMs - Spring duration in milliseconds
 * @returns Discriminated spring result
 * @throws {RangeError} if mass or stiffness is non-positive
 */
export function springToPenner(
  mass: number,
  stiffness: number,
  damping: number,
  durationMs: Milliseconds,
): SpringToPennerResult {
  if (mass <= 0) throw new RangeError(`mass must be positive, got ${mass}`);
  if (stiffness <= 0)
    throw new RangeError(`stiffness must be positive, got ${stiffness}`);

  const durationSec = durationMs / 1000;

  // Normalize to mass=1
  const stiffnessNorm = stiffness / mass;
  const dampingNorm = damping / mass;

  // Extract k (damping coefficient) and B (damped angular frequency)
  const k = dampingNorm / 2;
  const B2 = stiffnessNorm - k * k;

  // Critically damped or overdamped: no oscillation
  if (B2 <= 0) {
    const dampingRatio = k / Math.sqrt(stiffnessNorm);
    if (Math.abs(B2) < 1e-9) return { kind: 'criticallyDamped' };
    return { kind: 'overdamped', dampingRatio };
  }

  const B = Math.sqrt(B2);

  // Recover per-half-cycle amplitude ratio first (needed for phase correction)
  const r = Math.exp((-k * Math.PI) / B);

  // Recover bounces: B·T/π gives N (= bounces + 0.5 + phaseCorrection)
  // Subtract the phase correction to recover the user-facing bounce count
  const Nraw = (B * durationSec) / Math.PI;
  const phaseCorr = settlingPhaseCorrection(r);
  const bounces = Nraw - 0.5 - phaseCorr;

  // Recover total decay from r and Nbase = bounces + 0.5
  // Total decay = 1 − r^(Nbase−1)
  const Nbase = Math.max(0, bounces) + 0.5;
  const exponent = Nbase - 1;
  const decay: NormalizedProgress =
    exponent > 0 ? 1 - Math.pow(r, exponent) : 1 - r;

  return { kind: 'underdamped', bounces, decay };
}
