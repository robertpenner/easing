import type { Factor, SignedNormalized } from '@penner/smart-primitive';

/**
 * Softsign function for smooth normalization.
 * Maps any real number to (-1, 1) using the formula: (k·v) / (1 + |k·v|).
 *
 * Approaches ±1 asymptotically as v → ±∞. Computationally cheaper than atan.
 * The generic parameter preserves the input's brand traits in the return type.
 *
 * @param v - Input value (unbounded)
 * @param k - Scaling factor controlling the knee; larger k saturates faster. @default 1
 * @returns Value in (-1, 1) with input brand intersected with SignedNormalized
 */
export const softsignClamp = <T extends number>(
  v: T,
  k: Factor = 1,
): T & SignedNormalized =>
  ((k * v) / (1 + Math.abs(k * v))) as T & SignedNormalized;
