/**
 * Smootheststep easing (C³ Hermite polynomial, degree 7)
 *
 * The smootheststep function: 35t⁴ − 84t⁵ + 70t⁶ − 20t⁷
 * Has zero first, second, and third derivatives at t=0 and t=1,
 * providing the smoothest polynomial transition in the named series.
 */

import type { EasingFn } from '../types';

export const smootheststep: EasingFn = t => {
  const t2 = t * t;
  const t4 = t2 * t2;
  return t4 * (35 - 84 * t + 70 * t2 - 20 * t2 * t);
};
