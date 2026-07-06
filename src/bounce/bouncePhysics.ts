/**
 * Shared bounce physics primitives.
 *
 * Both `bounce` (falls then bounces below 1) and `overBounce` (throws then
 * bounces above 1) share the same parabolic physics — they're mirror images.
 * This module extracts the common geometry: decaying height sequences,
 * √h-proportional durations, and the symmetric parabola evaluation loop.
 */

import type {
  NormalizedProgress,
  NormalizedTime,
} from '@penner/smart-primitive';
import type { BounceCount } from '../types';

/**
 * Compute a geometric sequence of bounce heights.
 *
 *   h[i] = throwHeight · ratio^(i+1)
 *
 * @param throwHeight - the reference height from which bounces decay
 *   (implicit throw height = 1 for bounce, explicit overshoot P for overBounce)
 * @param ratio - per-bounce height ratio (0–1)
 * @param count - number of bounces
 */
export function geometricHeights(
  throwHeight: NormalizedProgress,
  ratio: NormalizedProgress,
  count: BounceCount,
): number[] {
  if (count === 0) return [];
  const heights = new Array<number>(count);
  let h = throwHeight * ratio;
  for (let i = 0; i < count; i++) {
    heights[i] = h;
    h *= ratio;
  }
  return heights;
}

/**
 * Compute symmetric bounce durations proportional to √height.
 *
 * Under constant gravity, a full symmetric bounce (up + down) of peak height
 * h has flight time T = 2√(2h/g). Since g is shared across all segments,
 * the constant factor cancels during normalization, leaving T ∝ 2√h.
 */
export function symmetricBounceDurations(heights: number[]): number[] {
  return heights.map(h => 2 * Math.sqrt(Math.max(h, 0)));
}

/**
 * Evaluate the bounce phase of a bounce or overBounce easing.
 *
 * Scans through the bounce windows to find which one `t` falls in, then
 * evaluates the symmetric parabola `1 + direction · h · 4s(1−s)`.
 *
 * @param t - global normalized time in [0, 1]
 * @param bounceStart - time fraction where the bounce phase begins
 * @param heights - peak heights for each bounce
 * @param durations - un-normalized time durations for each bounce
 * @param totalDuration - sum of arc + all bounce durations (for normalization)
 * @param direction - `+1` for bounces above 1 (overBounce), `-1` for below (bounce)
 */
export function evaluateBounceSeries(
  t: NormalizedTime,
  bounceStart: NormalizedTime,
  heights: number[],
  durations: number[],
  totalDuration: number,
  direction: 1 | -1,
): NormalizedProgress {
  // Walk through each bounce window to find the one containing t.
  let cumulative = bounceStart;
  const count = heights.length;
  for (let i = 0; i < count; i++) {
    // Normalized width of this bounce arc as a fraction of total duration.
    const windowWidth = durations[i] / totalDuration;
    // Enter this window if t falls within it, or clamp into the last window.
    if (t <= cumulative + windowWidth || i === count - 1) {
      // Local progress within the window, clamped to [0, 1].
      const localProgress = Math.max(
        0,
        Math.min(1, (t - cumulative) / windowWidth),
      );
      // Symmetric parabola: peaks at localProgress=0.5, zero at 0 and 1.
      return (
        1 + direction * heights[i] * 4 * localProgress * (1 - localProgress)
      );
    }
    cumulative += windowWidth;
  }
  return 1;
}
