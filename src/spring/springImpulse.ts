/**
 * Shared linear `v₀ ↔ amplitude` relation for the cruise-phase springs
 * (`spring`, `innerSpring`, `outerSpring`).
 *
 * At the cruise → oscillation join the oscillation departs `y = 1` with slope
 * `A · rate`, so the cruise speed `v₀` and the internal amplitude `A` are
 * linearly related through a primitive-specific `rate` (the join-slope
 * denominator):
 *
 *   - `spring`: `rate = ω = bounces·π`
 *   - bounded springs: `rate = ωeff − direction`
 *
 * `physicsSpring` does **not** use this relation — its impulse is resolved
 * through a numerical solver against the DHO first-peak overshoot.
 */

import { MAX_AMPLITUDE } from './springConstants';

/**
 * Internal amplitude from an initial velocity.
 *
 * `A = clamp(0, MAX_AMPLITUDE, (max(1, v₀) − 1) / rate)`
 *
 * `v₀` is floored at 1 (the cruise lead-in must reach `y = 1` before the
 * spring can oscillate) and `A` is capped at `MAX_AMPLITUDE` so the cruise
 * phase never fully collapses.
 */
export function amplitudeFromV0(v0: number, rate: number): number {
  return Math.min(MAX_AMPLITUDE, Math.max(0, (Math.max(1, v0) - 1) / rate));
}

/**
 * Initial velocity from an internal amplitude (inverse of {@link amplitudeFromV0}).
 *
 * `v₀ = 1 + clamp(0, MAX_AMPLITUDE, A) · rate`
 */
export function v0FromAmplitude(amplitude: number, rate: number): number {
  return 1 + Math.min(MAX_AMPLITUDE, Math.max(0, amplitude)) * rate;
}
