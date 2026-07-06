/**
 * Shared helper functions for spring easing calculations.
 *
 * These pure functions are used by physicsSpring, springConversion, and
 * potentially other spring variants. They compute the fundamental
 * DHO parameters from user-facing config values.
 */

/**
 * Compute the per-V-excursion amplitude ratio from total decay.
 *
 * For N effective V-excursions the total decay from first to last peak is:
 *   amplitude_last / amplitude_first = r^(N−1)
 *
 * Solving: r = (1 − totalDecay)^(1/(N−1)).
 *
 * @param totalDecay - Fraction of amplitude lost across all V-excursions (0–1)
 * @param N - Base count (bounces + 0.5), before phase correction
 * @returns r ∈ [0, 1] — fraction of amplitude retained each V-excursion
 */
export function amplitudeRatio(totalDecay: number, N: number): number {
  const finalRatio = 1 - totalDecay;
  if (N <= 1) {
    return Math.max(0, finalRatio);
  }
  return finalRatio <= 0 ? 0 : Math.pow(finalRatio, 1 / (N - 1));
}

/**
 * Compute the exponential damping rate γ from amplitude ratio r.
 *
 * From e^(−γ·π/ωd) = r and ωd = π·N we get γ = −N·ln(r).
 * When r → 0, clamps to avoid log(0) and produces a very large γ
 * (effectively no visible oscillation past the first peak).
 *
 * @param N - Effective count (bounces + 0.5 + phase correction)
 * @param r - Per-V-excursion amplitude ratio
 * @returns γ — the exponential damping rate
 */
export function dampingRate(N: number, r: number): number {
  const rClamped = Math.max(1e-10, r);
  return -N * Math.log(rClamped);
}

/**
 * Compute the phase correction needed to align the settling zero-crossing
 * with t = 1.
 *
 * The DHO step response has a phase shift ψ = atan((γ − v0)/ωd) in its
 * oscillatory term. Without correction the settling quarter-cycle (+0.5)
 * arrives slightly off t = 1, leaving a visible gap (or overshoot) at the
 * hard clamp.
 *
 * For v0 = 0: γ/ωd = −ln(r)/π is independent of N, so ψ depends only on r
 * and the correction has a closed form κ = atan(−ln(r)/π) / π.
 *
 * For v0 ≠ 0: ψ = atan(−ln(r)/π − v0/(πN)) where N = Nbase + κ depends on κ
 * itself. Solved by fixed-point iteration seeded with the v0 = 0 form;
 * converges in a handful of steps (atan is a strong contraction).
 *
 * @param r - Per-V-excursion amplitude ratio (0–1)
 * @param v0 - Initial velocity of the DHO (default 0)
 * @param Nbase - Base count (bounces + 0.5); required when v0 ≠ 0
 * @returns Additional fractional count to add beyond +0.5 (may be negative for v0 > γ)
 */
export function settlingPhaseCorrection(
  r: number,
  v0: number = 0,
  Nbase?: number,
): number {
  const rClamped = Math.max(1e-10, Math.min(1, r));
  const L = -Math.log(rClamped) / Math.PI;
  const closedForm = Math.atan(L) / Math.PI;
  if (v0 === 0 || Nbase === undefined) return closedForm;

  let kappa = closedForm;
  for (let i = 0; i < 16; i++) {
    const N = Nbase + kappa;
    if (N <= 0) break;
    const next = Math.atan(L - v0 / (Math.PI * N)) / Math.PI;
    if (Math.abs(next - kappa) < 1e-12) {
      kappa = next;
      break;
    }
    kappa = next;
  }
  return kappa;
}
