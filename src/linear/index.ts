/**
 * Linear easing (no easing)
 */

import type { NormalizedProgress } from '@penner/smart-primitive';
import type { EasingFn } from '../types';

export const linear: EasingFn = t => t as NormalizedProgress;
