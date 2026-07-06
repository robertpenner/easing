/**
 * Smootherstep easing (Ken Perlin's improved smoothstep)
 *
 * The smootherstep function: 6t⁵ − 15t⁴ + 10t³
 * Has zero first and second derivatives at t=0 and t=1,
 * providing even smoother transitions than smoothstep.
 */

import type { EasingFn } from '../types';

export const smootherstep: EasingFn = t => t * t * t * (t * (t * 6 - 15) + 10);
