import { clampNormalized } from '@penner/smart-primitive';
import type { EasingFn } from '../types';

/**
 * Compute spatially-varying progress for a "wave of progress" effect.
 *
 * Instead of every point transitioning in lockstep, each position `t`
 * gets its own transition window that is offset by its horizontal position.
 * The left side (t=0) starts and finishes earlier; the right side (t=1)
 * starts and finishes later.
 *
 * @param t - Horizontal position along the curve [0, 1]
 * @param globalProgress - Overall animation progress [0, 1]
 * @param spread - How much the wave is spread out [0, 1).
 *   0 = uniform cross-fade (no wave), approaching 1 = hard wipe.
 * @param localEasing - Optional easing applied to each point's local progress.
 *   Smooths each individual micro-transition. Defaults to linear (identity).
 * @param waveFn - Maps position to delay amount. Defaults to identity (left-to-right).
 *   Use `(t) => 1 - t` for right-to-left.
 */
export function progressWave(
  t: number,
  globalProgress: number,
  spread: number,
  localEasing?: EasingFn,
  waveFn?: EasingFn,
): number {
  const delay = waveFn ? waveFn(t) : t;
  const rawLocal = clampNormalized(
    (globalProgress - delay * spread) / (1 - spread),
  );
  return localEasing ? localEasing(rawLocal) : rawLocal;
}
