/**
 * Solve `f(x) = target` for a monotonically increasing function `f` by
 * bracket-and-bisect. This is the shared numerical root-finder behind the
 * spring impulse solvers (`physicsSpring`) and the flex strength solver.
 *
 * The caller supplies a function known to be monotonically increasing over the
 * search interval and a target value. The solver brackets the root, then
 * bisects.
 *
 * Two bracketing modes:
 * - **Auto-expand** (default): start the upper bound at `expandFrom` and double
 *   it until `f(hi) ≥ target` (or `hi` exceeds `maxExpand`). Use when the
 *   domain is unbounded above (e.g. solving for an initial velocity `v0 ≥ 0`).
 * - **Fixed bracket**: pass an explicit `hi`. Use when the domain is bounded
 *   (e.g. `x = s/(s+1) ∈ [0, 1)`).
 *
 * Targets outside the bracket are not rejected — bisection simply converges to
 * the nearer bound, so callers can rely on a soft clamp.
 */
export interface SolveMonotone1DOptions {
  /** Lower bracket. @default 0 */
  lo?: number;
  /** Fixed upper bracket. When omitted, the upper bracket auto-expands. */
  hi?: number;
  /** Initial upper bound for auto-expansion (ignored when `hi` is set). @default 1 */
  expandFrom?: number;
  /** Cap on auto-expansion (ignored when `hi` is set). @default 1e8 */
  maxExpand?: number;
  /** Number of bisection iterations. @default 60 */
  iterations?: number;
  /** Early-exit bracket width; `0` disables early exit. @default 1e-8 */
  tolerance?: number;
}

/**
 * Find `x` such that `f(x) ≈ target`, given a monotonically increasing `f`.
 *
 * @param f - Monotonically increasing function over the search interval.
 * @param target - The value to solve `f(x) = target` for.
 * @param options - Bracketing and convergence controls.
 * @returns The midpoint of the final bracket.
 */
export function solveMonotone1D(
  f: (x: number) => number,
  target: number,
  options: SolveMonotone1DOptions = {},
): number {
  const {
    lo: loInit = 0,
    hi: fixedHi,
    expandFrom = 1,
    maxExpand = 1e8,
    iterations = 60,
    tolerance = 1e-8,
  } = options;

  let lo = loInit;
  let hi: number;
  if (fixedHi !== undefined) {
    hi = fixedHi;
  } else {
    hi = expandFrom;
    while (f(hi) < target && hi < maxExpand) {
      hi *= 2;
    }
  }

  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2;
    if (tolerance > 0 && hi - lo < tolerance) break;
    if (f(mid) < target) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}
