/**
 * Generalized smoothstep factory.
 *
 * smoothstepN(n) returns the unique degree-(2n+1) polynomial S_n(t) satisfying:
 *   - S_n(0) = 0, S_n(1) = 1
 *   - S_n^(k)(0) = S_n^(k)(1) = 0 for k = 1, ..., n
 *
 * The closed-form coefficients are:
 *   S_n(t) = t^(n+1) * Σ_{k=0}^{n} C(n+k, k) * C(2n+1, n-k) * (-t)^k
 *          = Σ_{k=0}^{n} (-1)^k * C(n+k, k) * C(2n+1, n-k) * t^(n+1+k)
 *
 * where C(a,b) is the binomial coefficient "a choose b".
 *
 * Named instances: smoothstepN(1) ≡ smoothstep, smoothstepN(2) ≡ smootherstep,
 * smoothstepN(3) ≡ smootheststep.
 */

import type { EasingFn } from '../types';

/** Binomial coefficient C(n, k) */
function binomial(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  // Use the smaller k for efficiency
  if (k > n - k) k = n - k;
  let result = 1;
  for (let i = 0; i < k; i++) {
    result = (result * (n - i)) / (i + 1);
  }
  return result;
}

/**
 * Compute the polynomial coefficients for the generalized smoothstep of order n.
 * Returns an array of (n+1) coefficients where coeff[k] is the coefficient
 * of t^(n+1+k).
 */
function smoothstepCoefficients(n: number): number[] {
  const coeffs: number[] = [];
  for (let k = 0; k <= n; k++) {
    coeffs.push(
      (k % 2 === 0 ? 1 : -1) * binomial(n + k, k) * binomial(2 * n + 1, n - k),
    );
  }
  return coeffs;
}

/**
 * Generate a smoothstep easing function with Cⁿ continuity.
 *
 * @param n - The continuity order (1 = smoothstep, 2 = smootherstep, 3 = smootheststep)
 * @returns An easing function of degree 2n+1 with zero derivatives 1..n at both endpoints
 */
export function smoothstepN(n: number): EasingFn {
  const coeffs = smoothstepCoefficients(n);

  return t => {
    // Evaluate t^(n+1) * Σ coeffs[k] * t^k using Horner's method
    // for the inner sum, then multiply by t^(n+1)
    let sum = coeffs[n]!;
    for (let k = n - 1; k >= 0; k--) {
      sum = sum * t + coeffs[k]!;
    }
    // Multiply by t^(n+1)
    let tPow = t;
    for (let i = 0; i < n; i++) {
      tPow *= t;
    }
    return tPow * sum;
  };
}
