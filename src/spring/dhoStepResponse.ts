/**
 * Pure DHO (damped harmonic oscillator) step response formulas, with no
 * settling/phase corrections. Used by `overdampedSpring` (which normalizes the
 * curve to land at 1 at t = 1) and by `physicsSpring`'s raw mass/stiffness/damping
 * branch (which honors literal physics — see ADR-0002 decision 2).
 *
 * The cosh/sinhc form covers ζ ≥ 1 continuously through the critical boundary.
 * The cos/sin form covers ζ < 1.
 */

/**
 * Stable Taylor expansion of `sinh(x) / x` for small x; falls back to direct
 * computation otherwise. Accurate to ~1e-16 for |x| < 1e-4 via the truncated
 * series `1 + x²/6 + x⁴/120`.
 *
 * Defining `sinhc(0) = 1` (the limit) is what lets `dhoCriticalOrOverdamped`
 * cover the critical boundary β = 0 without a special case.
 */
export function sinhc(x: number): number {
  if (Math.abs(x) < 1e-4) {
    const x2 = x * x;
    return 1 + x2 / 6 + (x2 * x2) / 120;
  }
  return Math.sinh(x) / x;
}

/**
 * Critical/overdamped DHO step response with initial position 0 and initial
 * velocity v0:
 *
 *   x(t) = 1 − e^(−k·t) · (cosh(β·t) + (k − v0) · t · sinhc(β·t))
 *
 * - `k` is the damping rate γ = ζ · ω₀.
 * - `beta` is ω₀ · √(ζ² − 1); equals 0 at ζ = 1.
 *
 * At β = 0 this reduces to the critical formula `1 − (1 + (k − v0)·t)·e^(−kt)`
 * via `sinhc(0) = 1`. No special-casing needed at the boundary; the curve
 * family is continuous in ζ across the critical point.
 *
 * Mathematically equivalent to the textbook A/C exponential decomposition for
 * any β > 0, but numerically stable at β → 0 (the textbook form has β in two
 * denominators and evaluates to ∞ − ∞ in floating point near the critical
 * boundary). See ADR-0001 decision 11 and `docs/math/overdamped-spring.md`.
 */
export function dhoCriticalOrOverdamped(
  t: number,
  k: number,
  beta: number,
  v0: number,
): number {
  const bt = beta * t;
  return 1 - Math.exp(-k * t) * (Math.cosh(bt) + (k - v0) * t * sinhc(bt));
}

/**
 * Underdamped DHO step response with initial position 0 and initial velocity v0:
 *
 *   x(t) = 1 − e^(−γ·t) · [cos(ωd·t) + ((γ − v0) / ωd) · sin(ωd·t)]
 *
 * - `gamma` is the damping rate γ = ζ · ω₀.
 * - `omegaD` is the damped angular frequency ω₀ · √(1 − ζ²).
 *
 * Use `dhoCriticalOrOverdamped` for ζ ≥ 1 (where ωd would be imaginary).
 */
export function dhoUnderdamped(
  t: number,
  gamma: number,
  omegaD: number,
  v0: number,
): number {
  const sinCoeff = (gamma - v0) / omegaD;
  return (
    1 -
    Math.exp(-gamma * t) *
      (Math.cos(omegaD * t) + sinCoeff * Math.sin(omegaD * t))
  );
}

/**
 * Analytical first-peak overshoot for an underdamped DHO step response with
 * initial velocity v0.
 *
 * The first local maximum of `f(t) = 1 − C·e^(−γt)·cos(ωd·t − ψ)` occurs at
 * `t₁ = (π − φ + ψ) / ωd`, where `φ = arctan(γ/ωd)` and `ψ = arctan(sinCoeff)`,
 * `sinCoeff = (γ − v0)/ωd`. The overshoot value is `C·e^(−γt₁)·cos(φ)`.
 *
 * Special case: v0 = 0 yields overshoot = r (the amplitude ratio). Shared by
 * `physicsSpring`'s bounces+decay solver and the raw m/k/c engine.
 */
export function dhoFirstPeakOvershoot(
  v0: number,
  omegaD: number,
  gamma: number,
): number {
  const phi = Math.atan2(gamma, omegaD);
  const sinCoeff = (gamma - v0) / omegaD;
  const psi = Math.atan2(sinCoeff, 1);
  const t1 = (Math.PI - phi + psi) / omegaD;
  if (t1 <= 0) return 0;
  const C = Math.sqrt(1 + sinCoeff * sinCoeff);
  return C * Math.exp(-gamma * t1) * Math.cos(phi);
}
