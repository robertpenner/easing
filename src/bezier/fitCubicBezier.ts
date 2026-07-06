import bezierEasing from '@penner/fast-bezier-easing';
import type {
  NormalizedProgress,
  NormalizedTime,
} from '@penner/smart-primitive';
import type { EasingFn } from '../types';

export interface BezierEasingControlPoints {
  x1: NormalizedTime;
  y1: NormalizedProgress;
  x2: NormalizedTime;
  y2: NormalizedProgress;
}

const SAMPLE_COUNT = 50;

/**
 * Compute sum of squared errors between a bezier curve and target samples.
 */
function objective(
  params: number[],
  targetSamples: { t: number; v: number }[],
): number {
  const [x1, y1, x2, y2] = params;

  // Enforce x constraints
  const cx1 = Math.max(0, Math.min(1, x1));
  const cx2 = Math.max(0, Math.min(1, x2));

  let fn: EasingFn;
  try {
    fn = bezierEasing(cx1, y1, cx2, y2);
  } catch {
    return 1e10; // Invalid bezier
  }

  let sse = 0;
  for (const { t, v } of targetSamples) {
    const diff = fn(t) - v;
    sse += diff * diff;
  }

  // Penalty for x out of bounds
  if (x1 < 0) sse += x1 * x1 * 100;
  if (x1 > 1) sse += (x1 - 1) * (x1 - 1) * 100;
  if (x2 < 0) sse += x2 * x2 * 100;
  if (x2 > 1) sse += (x2 - 1) * (x2 - 1) * 100;

  return sse;
}

/**
 * Nelder-Mead simplex optimization for 4D parameter space.
 */
function nelderMead(
  fn: (params: number[]) => number,
  initial: number[],
  maxIter = 500,
  tol = 1e-10,
): number[] {
  const n = initial.length;
  const alpha = 1; // reflection
  const gamma = 2; // expansion
  const rho = 0.5; // contraction
  const sigma = 0.5; // shrink

  // Initialize simplex
  const simplex: { params: number[]; value: number }[] = [];
  simplex.push({ params: [...initial], value: fn(initial) });

  for (let i = 0; i < n; i++) {
    const point = [...initial];
    point[i] += Math.abs(initial[i]) * 0.1 + 0.05;
    simplex.push({ params: point, value: fn(point) });
  }

  for (let iter = 0; iter < maxIter; iter++) {
    // Sort by value
    simplex.sort((a, b) => a.value - b.value);

    // Check convergence
    const spread = simplex[n].value - simplex[0].value;
    if (spread < tol) break;

    // Centroid of all points except worst
    const centroid = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        centroid[j] += simplex[i].params[j];
      }
    }
    for (let j = 0; j < n; j++) centroid[j] /= n;

    const worst = simplex[n];

    // Reflection
    const reflected = centroid.map((c, j) => c + alpha * (c - worst.params[j]));
    const reflectedVal = fn(reflected);

    if (reflectedVal < simplex[0].value) {
      // Expansion
      const expanded = centroid.map((c, j) => c + gamma * (reflected[j] - c));
      const expandedVal = fn(expanded);
      if (expandedVal < reflectedVal) {
        simplex[n] = { params: expanded, value: expandedVal };
      } else {
        simplex[n] = { params: reflected, value: reflectedVal };
      }
    } else if (reflectedVal < simplex[n - 1].value) {
      simplex[n] = { params: reflected, value: reflectedVal };
    } else {
      // Contraction
      const contracted = centroid.map(
        (c, j) => c + rho * (worst.params[j] - c),
      );
      const contractedVal = fn(contracted);
      if (contractedVal < worst.value) {
        simplex[n] = { params: contracted, value: contractedVal };
      } else {
        // Shrink
        const best = simplex[0].params;
        for (let i = 1; i <= n; i++) {
          for (let j = 0; j < n; j++) {
            simplex[i].params[j] =
              best[j] + sigma * (simplex[i].params[j] - best[j]);
          }
          simplex[i].value = fn(simplex[i].params);
        }
      }
    }
  }

  simplex.sort((a, b) => a.value - b.value);
  return simplex[0].params;
}

/**
 * Guess initial control points for the optimization.
 *
 * Samples the target at t=1/3 and t=2/3 and uses a simple heuristic.
 */
function guessInitial(targetFn: EasingFn): number[] {
  const v1 = targetFn(1 / 3);
  const v2 = targetFn(2 / 3);

  // For a convex curve (ease-in), v1 < 1/3 and we want y1 near 0
  // For a concave curve (ease-out), v1 > 1/3 and we want y1 near 1
  // For overshoot, y values can go outside [0,1]

  return [
    0.33, // x1
    Math.max(-1, Math.min(2, v1 * 0.8)), // y1
    0.67, // x2
    Math.max(-1, Math.min(2, 1 - (1 - v2) * 0.8)), // y2
  ];
}

/**
 * Fit a cubic bezier curve to an arbitrary easing function using Nelder-Mead optimization.
 *
 * @param targetFn - The easing function to approximate (t: [0,1] → number)
 * @returns Cubic bezier control points { x1, y1, x2, y2 }
 */
export function fitCubicBezier(targetFn: EasingFn): BezierEasingControlPoints {
  // Sample the target function
  const samples: { t: number; v: number }[] = [];
  for (let i = 1; i < SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    samples.push({ t, v: targetFn(t) });
  }

  const obj = (params: number[]) => objective(params, samples);
  const initial = guessInitial(targetFn);
  const result = nelderMead(obj, initial);

  const x1 = Math.max(0, Math.min(1, result[0]));
  const y1 = result[1];
  const x2 = Math.max(0, Math.min(1, result[2]));
  const y2 = result[3];
  return { x1, y1, x2, y2 };
}
