import type {
  NormalizedVelocity,
  SignedNormalized,
} from '@penner/smart-primitive';
import { softsignClamp } from './softsignClamp';

/**
 * Returns a clamp strategy for `velocityToRgb` that maps real-unit velocities
 * using softsign, anchored so that `characteristicVelocity` maps to
 * `softsignClamp(1) ≈ 0.5` (mid-range color intensity).
 *
 * Stable normalization: `characteristicVelocity` should be derived from
 * endpoint keyframes only (e.g. `|endValue - startValue| / duration`) so that
 * dragging intermediate keyframes does not shift the color scale.
 */
export function softsignNormalize(
  characteristicVelocity: number,
): (v: NormalizedVelocity) => SignedNormalized {
  const k = characteristicVelocity > 0 ? 1 / characteristicVelocity : 1;
  return v => softsignClamp(v, k);
}

/**
 * Returns a clamp strategy using asinh for logarithmic compression.
 * Better than softsign for timelines with wide velocity dynamic range
 * (e.g. springs or back-easing with brief high-velocity peaks) because
 * large spikes are compressed without saturating moderate sections.
 *
 * `characteristicVelocity` maps to output 1. Unlike softsign, asinh can
 * produce outputs > 1 for velocities far above `characteristicVelocity`.
 */
export function asinhNormalize(
  characteristicVelocity: number,
): (v: NormalizedVelocity) => SignedNormalized {
  const scale = characteristicVelocity > 0 ? characteristicVelocity : 1;
  const divisor = Math.asinh(1); // ≈ 0.8814
  return v => (Math.asinh(v / scale) / divisor) as SignedNormalized;
}
