import type { NormalizedVelocity } from '@penner/smart-primitive';
import type { EasingFn, StandardEasingFamily } from '../types';
import {
  mirrorEasingFnToLeft,
  mirrorEasingFnToRight,
  reverseEasingFn,
} from './curveTransforms';

/**
 * Add a v0 (initial slope) parameter to an ease-in function whose natural
 * initial slope is 0. Linearly blends the easing with the identity:
 *
 *   f(t) = v0·t + (1 − v0)·easeIn(t)
 *
 * Preserves the boundary contract (`f(0) = 0`, `f(1) = 1`) and continuity
 * class — a linear combination with constant scalars is at least as smooth
 * as the rougher operand. When `easeIn'(0) = 0` (true for power, sine,
 * circular, flex, and back), the resulting `f'(0)` equals `v0` exactly.
 *
 * Conceptually a cross-fade between the identity `y = t` (slope 1) and the
 * easing function (slope 0 at t = 0); the v0 parameter is the cross-fade
 * weight and incidentally equals the resulting initial slope.
 *
 * Behavior across the v0 axis (assuming `easeIn'(0) = 0`):
 * - `v0 = 0` → returns `easeIn` unchanged
 * - `v0 = 1` → returns the identity (linear)
 * - `0 < v0 < 1` → interpolation between easing and linear
 * - `v0 < 0` → anticipation: curve dips below 0 before rising
 * - `v0 > 1` → overshoot: curve rises above 1 before settling
 *
 * (Breadcrumb: algebraically this is a *gain-blend* —
 * `withV0(f, v0) = u + (1 − v0)·(f − u)`, i.e. `gain(f, k)`
 * with `k = 1 − v0` in a broader gain-family framework. The v0 behavior table
 * above is the gain family's: `k = 1` identity, `k = 0` pure flow, `k > 1`
 * anticipation via over-gain, `k < 0` inverted gain. The monotone-safe v0
 * interval is `monotoneV0Range` in this folder.)
 */
export function withV0(easeIn: EasingFn, v0: NormalizedVelocity): EasingFn {
  if (v0 === 0) return easeIn;
  const oneMinusV0 = 1 - v0;
  return t => v0 * t + oneMinusV0 * easeIn(t);
}

/**
 * Derive a full easing family from an ease-in function and a v0 value.
 * `v0` is the initial slope of the ease-in at t = 0 (0 = pure easing,
 * 1 = linear). Applies `withV0` to the ease-in, then derives the other
 * three variants via the standard mirror/reverse transforms.
 *
 * Useful as an ad hoc replacement for the dedicated `*V0` factories:
 *
 *   const family = withV0Family({ easeIn: power({ power: 3 }).in, v0 });
 *   family.in   // t^3 blended with linear at slope v0
 *   family.out  // reversed form
 *   family.inOut / family.outIn
 */
export function withV0Family({
  easeIn,
  v0,
}: {
  easeIn: EasingFn;
  v0: NormalizedVelocity;
}): StandardEasingFamily {
  const easeInV0 = withV0(easeIn, v0);
  return {
    in: easeInV0,
    out: reverseEasingFn(easeInV0),
    inOut: mirrorEasingFnToRight(easeInV0),
    outIn: mirrorEasingFnToLeft(easeInV0),
  };
}

/**
 * Lift an easing family factory to also accept a `v0` initial-slope parameter.
 * Call this once at module level to create a stable derived factory; then use
 * that factory inside components without re-closing over the original.
 *
 *   const flexWithV0 = withV0FamilyFactory(flex);
 *   // inside component:
 *   const family = flexWithV0({ exponent, overshoot, v0 });
 */
export function withV0FamilyFactory<TConfig>(
  factory: (config: TConfig) => StandardEasingFamily,
): (config: TConfig & { v0?: NormalizedVelocity }) => StandardEasingFamily {
  return config => {
    const { v0 = 0, ...rest } = config as TConfig & { v0?: NormalizedVelocity };
    return withV0Family({ easeIn: factory(rest as unknown as TConfig).in, v0 });
  };
}
