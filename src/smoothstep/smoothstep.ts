/**
 * Smoothstep easing (Hermite interpolation)
 *
 * The classic smoothstep function: 3t² − 2t³
 * Has zero first derivative at t=0 and t=1, providing smooth transitions.
 */

import type { EasingFn } from '../types';

export const smoothstep: EasingFn = t => t * t * (3 - 2 * t);
