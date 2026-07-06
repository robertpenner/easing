/**
 * Cubic Bezier easing — re-exports from @penner/fast-bezier-easing
 * plus fitting utilities and a single bezier function with named control points.
 */

import { bezierEasing } from '@penner/fast-bezier-easing';
import type { EasingFn } from '../types';

export { bezierEasing } from '@penner/fast-bezier-easing';
export type { BezierEasingControlPoints } from './fitCubicBezier';
export { fitCubicBezier } from './fitCubicBezier';

/**
 * Configuration for the {@link bezier} function.
 */
export interface BezierConfig {
  /** First control point X. */
  x1: number;
  /** First control point Y. */
  y1: number;
  /** Second control point X. */
  x2: number;
  /** Second control point Y. */
  y2: number;
}

/**
 * Creates a cubic Bezier easing function from named control points.
 *
 * @example
 * ```ts
 * const ease = bezier({ x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 });
 * ease(0.5);
 * ```
 */
export function bezier({ x1, y1, x2, y2 }: BezierConfig): EasingFn {
  return bezierEasing(x1, y1, x2, y2);
}
