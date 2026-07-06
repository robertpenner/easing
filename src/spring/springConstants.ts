/**
 * Shared constants for the spring easing family
 * (`spring`, `innerSpring`, `outerSpring`, `physicsSpring`).
 */

/** Default initial slope `v₀` for the cruise-phase primitives. */
export const DEFAULT_V0 = 3;

/**
 * Default oscillation amplitude for the bounded spring variants
 * (`innerSpring`, `outerSpring`). Shared by `spring` as the amplitude
 * fallback when `amplitude` is supplied explicitly.
 */
export const DEFAULT_AMPLITUDE = 0.25;

/**
 * Default first-peak overshoot for `spring` when no parameterization is supplied.
 * `spring.out` produces a peak at `1 + DEFAULT_OVERSHOOT = 1.25`, independent
 * of `bounces` and `decay`.
 */
export const DEFAULT_OVERSHOOT = 0.25;

/** Default per-cycle decay used by every spring primitive. */
export const DEFAULT_DECAY = 0.95;

/** Hard cap on `decay` to avoid `ln(0)` and other numerical singularities. */
export const MAX_DECAY = 0.99999;

/**
 * Hard cap on internal amplitude `A`. At `A = 1` the cruise phase collapses
 * (`cruiseEnd = 0`), the oscillation starts at `f(0⁺) = 1`, and C0 continuity
 * with `f(0) = 0` is broken. Capping at `1 − ε` keeps a thin cruise that
 * ramps `0 → 1` and preserves the continuity guarantee.
 */
export const MAX_AMPLITUDE = 1 - 1e-8;
