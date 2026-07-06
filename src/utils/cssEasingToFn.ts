import { NormalizedProgress } from '@penner/smart-primitive';
import { bezierEasing } from '../bezier';
import type { EasingFn } from '../types';

const KEYWORD_BEZIER: Record<string, [number, number, number, number]> = {
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
};

// t - 0 strips the NormalizedTime brand, producing a plain number
// assignable to NormalizedProgress per SmartPrimitive semantics.
const linearFn: EasingFn = t => t as NormalizedProgress;

/**
 * Converts a CSS easing string to an {@link EasingFn}.
 *
 * Supports CSS keywords (`linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`),
 * `cubic-bezier()`, `linear()` multi-stop, `steps()`, and `step-start`/`step-end`.
 * Falls back to linear for unrecognized input.
 */
export function cssEasingToFn(easing: string): EasingFn {
  // normalize once so all comparisons below are case-insensitive
  const s = easing.trim().toLowerCase();

  if (s === 'linear') return linearFn;

  // ease / ease-in / ease-out / ease-in-out
  const keywordPoints = KEYWORD_BEZIER[s];
  if (keywordPoints) return bezierEasing(...keywordPoints);

  // cubic-bezier(x1, y1, x2, y2)
  if (s.startsWith('cubic-bezier(')) {
    const [x1, y1, x2, y2] = s.slice(13, -1).split(',').map(Number);
    return bezierEasing(x1, y1, x2, y2);
  }

  // linear(stop, stop, ...) — CSS multi-stop linear easing
  if (s.startsWith('linear(')) return parseCSSLinear(s.slice(7, -1));

  // step-start / step-end — CSS shorthand aliases
  if (s === 'step-start') return stepsEasingToFn(1, 'start');
  if (s === 'step-end') return stepsEasingToFn(1, 'end');

  // steps(n) / steps(n, direction)
  const stepsMatch = s.match(/^steps\(\s*(\d+)(?:\s*,\s*([^)]+))?\s*\)$/);
  if (stepsMatch) {
    const stepCount = +stepsMatch[1]!;
    const stepPosition = (stepsMatch[2] ?? 'end').trim(); // spec default direction is end
    return stepsEasingToFn(stepCount, stepPosition);
  }

  // unrecognized — fall back to linear rather than throwing
  return linearFn;
}

/**
 * Returns a stepped easing function for the given step count and jump direction.
 *
 * @param stepCount - Number of steps.
 * @param stepPosition - Specifies when the jump between values occurs. One of:
 * `'end'`/`'jump-end'`, `'start'`/`'jump-start'`,
 *   `'jump-none'`, or `'jump-both'`. Defaults to `'end'` per the CSS spec.
 */
type StepPosition =
  | 'end'
  | 'jump-end'
  | 'start'
  | 'jump-start'
  | 'jump-none'
  | 'jump-both';

function stepsEasingToFn(
  stepCount: number,
  stepPosition: StepPosition | string,
): EasingFn {
  if (stepCount <= 0) return linearFn;
  if (stepPosition === 'jump-none' && stepCount <= 1) return linearFn;

  const jumps =
    stepPosition === 'jump-none'
      ? stepCount - 1
      : stepPosition === 'jump-both'
        ? stepCount + 1
        : stepCount;

  const shouldIncrement =
    stepPosition === 'start' ||
    stepPosition === 'jump-start' ||
    stepPosition === 'jump-both';

  // This follows the CSS step easing algorithm with before=false.
  return t => {
    let currentStep = Math.floor(t * stepCount);
    if (shouldIncrement) currentStep += 1;

    if (t >= 0 && currentStep < 0) currentStep = 0;
    if (t <= 1 && currentStep > jumps) currentStep = jumps;

    return currentStep / jumps;
  };
}

function parseCSSLinear(inner: string): EasingFn {
  interface Stop {
    value: number;
    pos: number | null;
  }

  const stops: Stop[] = [];
  let largestInput = Number.NEGATIVE_INFINITY;

  for (const stopStr of inner.split(',')) {
    const parts = stopStr.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 1 || parts.length > 3) return linearFn;

    let value: number | null = null;
    const posPcts: number[] = [];
    for (const part of parts) {
      if (part.endsWith('%')) {
        const posPct = Number(part.slice(0, -1));
        if (!Number.isFinite(posPct)) return linearFn;
        posPcts.push(posPct / 100);
        continue;
      }

      if (value !== null) return linearFn;
      value = Number(part);
      if (!Number.isFinite(value)) return linearFn;
    }
    if (value === null) return linearFn;

    if (posPcts.length === 0) {
      stops.push({ value, pos: null });
    } else if (posPcts.length === 1) {
      const pos = posPcts[0]!;
      if (pos < largestInput) return linearFn;
      stops.push({ value, pos });
      largestInput = pos;
    } else {
      // Two-position stop: emit two points while preserving non-decreasing inputs.
      const posA = posPcts[0]!;
      if (posA < largestInput) return linearFn;
      largestInput = posA;
      const posB = posPcts[1]!;
      if (posB < largestInput) return linearFn;
      largestInput = posB;
      stops.push({ value, pos: posA });
      stops.push({ value, pos: posB });
    }
  }

  if (stops.length < 2) return linearFn;

  // Ensure first and last stops have explicit positions
  if (stops[0]!.pos === null) {
    stops[0]!.pos = 0;
    largestInput = Math.max(largestInput, 0);
  }
  if (stops[stops.length - 1]!.pos === null) {
    const lastPos = Math.max(1, largestInput);
    stops[stops.length - 1]!.pos = lastPos;
    largestInput = lastPos;
  }

  // Distribute null positions linearly between their surrounding positioned stops
  let i = 0;
  while (i < stops.length) {
    if (stops[i]!.pos !== null) {
      i++;
      continue;
    }
    let j = i;
    while (j < stops.length && stops[j]!.pos === null) j++;
    const startPos = stops[i - 1]!.pos!;
    const endPos = stops[j]!.pos!;
    const count = j - i + 1;
    for (let k = i; k < j; k++) {
      stops[k]!.pos = startPos + ((endPos - startPos) * (k - i + 1)) / count;
    }
    i = j;
  }

  const resolved = stops as { value: number; pos: number }[];

  return t => {
    // Find point A as the last point with input <= t, defaulting to the first.
    let pointAIndex = 0;
    if (t > resolved[0]!.pos) {
      let lo = 0;
      let hi = resolved.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (resolved[mid]!.pos <= t) lo = mid;
        else hi = mid - 1;
      }
      pointAIndex = lo;
    }

    // Ensure we always have a "next" point to compare to.
    if (pointAIndex === resolved.length - 1) {
      pointAIndex -= 1;
    }

    const a = resolved[pointAIndex]!;
    const b = resolved[pointAIndex + 1]!;

    // Equal inputs produce a hold at point B's output.
    if (a.pos === b.pos) return b.value;

    const segT = (t - a.pos) / (b.pos - a.pos);
    return a.value + segT * (b.value - a.value);
  };
}
