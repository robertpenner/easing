import type { EasingFnTransform, VelocityFn } from '../types';

/**
 * Curve symmetry transforms shared by the easing families.
 *
 * Four pure operations that reflect a curve through the unit square:
 * - {@link reverseEasingFn} — 180° rotation about (0.5, 0.5): out ↔ in.
 * - {@link mirrorEasingFnToRight} — reflect the left half into the right.
 * - {@link mirrorEasingFnToLeft} — reflect the right half into the left.
 * - {@link mirrorVelocityFnToRight} — the analytical velocity of the
 *   mirror-to-right transform (a pure time remap, no scaling).
 *
 * Together they turn a single source curve (an `out` or an `in`) into the four
 * `{ in, out, inOut, outIn }` variants. See `callableFamily.ts`.
 */

/**
 * Creates a mirrored version of an easing function around the midpoint (0.5),
 * with the original function's shape appearing in the left half.
 *
 * The right half is a reflected copy of the left half, producing symmetry:
 * - For t ≤ 0.5: the input function directly
 * - For t > 0.5: reflected (reversed) version of the input function
 *
 * Mirroring an "ease-in" function to the right yields an "ease-in-out" function,
 * and mirroring an "ease-out" function to the right yields an "ease-out-in" function.
 */
export const mirrorEasingFnToRight: EasingFnTransform = fn => {
  return t => {
    if (t <= 0.5) return 0.5 * fn(2 * t);
    return 0.5 + 0.5 * (1 - fn(2 * (1 - t)));
  };
};

/**
 * Creates a mirrored version of an easing function around the midpoint (0.5),
 * with the original function's shape appearing in the right half.
 *
 * The left half is a reflected copy of the right half, producing symmetry:
 * - For t ≤ 0.5: reflected (reversed) version of the input function
 * - For t > 0.5: the input function directly
 *
 * Mirroring an "ease-out" function to the left yields an "ease-in-out" function,
 * and mirroring an "ease-in" function to the left yields an "ease-out-in" function.
 */
export const mirrorEasingFnToLeft: EasingFnTransform = fn => {
  return t => {
    if (t <= 0.5) return 0.5 - 0.5 * fn(1 - 2 * t);
    return 0.5 + 0.5 * fn(2 * t - 1);
  };
};

/**
 * Creates a reversed version of an easing function.
 *
 * Reversing an "ease-in" function yields an "ease-out" function, and vice versa.
 *
 * This is equivalent to flipping the easing curve both horizontally and vertically,
 * which is the same as a 180-degree rotation around the midpoint (0.5, 0.5).
 *
 * Reversing twice will yield the original easing function,
 * i.e. reverseEasingFn(reverseEasingFn(fn)) is equivalent to fn.
 */
export const reverseEasingFn: EasingFnTransform = fn => {
  return t => 1 - fn(1 - t);
};

/**
 * Analytical velocity of the mirror-to-right transform.
 *
 * Geometrically, this is a **pure time remap**: play the original velocity
 * forward at 2× on `[0, 0.5]`, then backward at 2× on `[0.5, 1]`. The read-head
 * `inner(t)` ramps `0 → 1 → 0` in a little triangle wave:
 *
 *   inner(t) = 2t         for t ≤ 0.5     (forward at 2×)
 *   inner(t) = 2(1 − t)   for t > 0.5     (backward at 2×)
 *
 * Why no scaling? `mirrorEasingFnToRight` has to squish vertically by 0.5 and
 * offset the right half by +0.5 to keep the easing inside the unit square.
 * Both vanish on differentiation: the constant offsets go to zero, and the
 * vertical 0.5 cancels with the chain-rule factor of 2 from the inner `2t`.
 * Only the time remap survives — un-scaled.
 *
 * Prefer this over `createVelocityFn(mirrorEasingFnToRight(f))` when you have
 * an analytical `velocityFn` for `f`: no numerical differentiation, exact.
 */
export const mirrorVelocityFnToRight = (velocityFn: VelocityFn): VelocityFn => {
  return t => {
    // Fold t through the triangle wave: 0 → 1 at t=0.5 → 0
    const inner = t <= 0.5 ? 2 * t : 2 * (1 - t);
    return velocityFn(inner);
  };
};
