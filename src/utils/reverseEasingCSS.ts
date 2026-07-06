import type { CSSEasing } from '@penner/smart-primitive';
import { reverseEasingCSSWithoutSteps } from './reverseEasingCSSWithoutSteps';

/**
 * Like `reverseEasingCSSWithoutSteps`, but also handles `steps()`, `step-start`, and `step-end`.
 * Use this variant when your CSS may include step easings.
 * For unrecognized input, this function returns 'linear'.
 *
 * @example
 * ```ts
 * reverseEasingCSS('steps(4, end)')       // → 'steps(4, start)'
 * reverseEasingCSS('step-start')          // → 'step-end'
 * reverseEasingCSS('steps(4, sideways)')  // → 'linear'
 * ```
 */
export function reverseEasingCSS(easing: CSSEasing): CSSEasing {
  const STEPS_DIR_MAP: Record<string, string | 1> = {
    // 1 = self-reversing (return the input key as-is)
    'jump-none': 1,
    'jump-both': 1,
    end: 'start',
    'jump-end': 'start',
    start: 'end',
    'jump-start': 'end',
  };

  const s = easing.trim().toLowerCase();

  // step-start / step-end aliases
  if (s === 'step-start') return 'step-end';
  if (s === 'step-end') return 'step-start';

  // steps(n, direction?)
  const stepsMatch = s.match(/^steps\(\s*(\d+)(?:\s*,\s*([^)]+))?\s*\)$/);
  if (stepsMatch) {
    const n = stepsMatch[1];
    const dir = (stepsMatch[2] ?? 'end').trim();
    const swapped = STEPS_DIR_MAP[dir];
    if (!swapped) return 'linear';
    return `steps(${n}, ${swapped === 1 ? dir : swapped})`;
  }

  return reverseEasingCSSWithoutSteps(easing);
}
