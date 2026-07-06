import type { CSSEasing } from '@penner/smart-primitive';
import type { AccelerationFn, EasingFn, VelocityFn } from '../types';
import { compactNumberString } from './compactNumberString';
import { type Point, pruneColinearPoints } from './pruneColinearPoints';

/**
 * Samples an easing function and converts it to a CSS linear() timing function.
 * This samples the easing curve at regular intervals, prunes colinear points to
 * reduce output size, then formats it as a CSS linear() function string.
 *
 * @param easingFn - The easing function to sample
 * @param sampleCount - Number of samples to take (default: 100)
 * @param tolerance - Tolerance for pruning colinear points (default: 1e-6)
 * @returns CSS linear() timing function string with 4-digit precision
 *
 * @example
 * ```ts
 * const easeInQuad = (t: number) => t * t;
 * const css = easingFnToCssLinear({ easingFn: easeInQuad, sampleCount: 50 });
 * // Result: "linear(0 0%, 0.01 1.25%, 0.04 5%, ...)"
 * ```
 */
// TODO: allow digits of precision to be adjusted
export function easingFnToCssLinear({
  easingFn,
  sampleCount = 100,
  tolerance = 1e-6,
}: {
  easingFn: EasingFn | VelocityFn | AccelerationFn;
  sampleCount?: number;
  tolerance?: number;
}): CSSEasing {
  // 1) Uniformly sample the easing function
  const samples: Point[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    samples.push({ x: t, y: easingFn(t) });
  }

  // 2) Prune colinear points
  const pruned = pruneColinearPoints(samples, tolerance);

  // 3) Emit in the form "output [input%]" with 4-digit precision
  const lastIdx = pruned.length - 1;
  const parts = pruned.map((p, idx) => {
    const out = compactNumberString(p.y.toPrecision(4));
    // input percentage also with 4 significant digits, for non-first/non-last
    if (idx > 0 && idx < lastIdx) {
      const pctValue = p.x * 100;
      let pctStr: string;

      // Remove redundant .00 from integer percentages
      // Check if the percentage is effectively an integer (within floating point tolerance)
      if (Math.abs(pctValue - Math.round(pctValue)) < 1e-10) {
        pctStr = Math.round(pctValue).toString();
      } else {
        pctStr = compactNumberString(pctValue.toPrecision(4));
      }

      return `${out} ${pctStr}%`;
    }
    return out;
  });

  return `linear(${parts.join(', ')})`;
}
