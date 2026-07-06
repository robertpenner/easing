/**
 * Shared numerical helpers for spring property-based tests.
 *
 * These utilities are used across multiple property test files to verify
 * continuity, slope matching, and cruise-phase detection in spring easings.
 */
import type { EasingFn } from '../types';

/**
 * Central-difference numerical derivative: f'(t) ≈ (f(t+h) − f(t−h)) / 2h
 */
export function numericalDerivative(f: EasingFn, t: number, h = 1e-6): number {
  return (f(t + h) - f(t - h)) / (2 * h);
}

/**
 * Relative slope discontinuity at a point using one-sided finite differences.
 *
 * Compares the left-side slope `(f(t) − f(t−h))/h` with the right-side slope
 * `(f(t+h) − f(t))/h`. Returns the relative difference normalized by the
 * average magnitude. This avoids false positives from C2 curvature that
 * plague offset-based central differences (measuring at `t ± delta`).
 */
export function slopeDiscontinuity(f: EasingFn, t: number, h = 1e-6): number {
  const slopeBefore = (f(t) - f(t - h)) / h;
  const slopeAfter = (f(t + h) - f(t)) / h;
  const avgSlope = (Math.abs(slopeBefore) + Math.abs(slopeAfter)) / 2;
  if (avgSlope < 1e-10) return 0;
  return Math.abs(slopeAfter - slopeBefore) / avgSlope;
}

/**
 * Find the cruise-end / oscillation-start transition by detecting curvature onset.
 *
 * Scans from t = 0 rightward, computing the second derivative (curvature)
 * at each sample. Returns the first t where |f″(t)| exceeds the threshold,
 * indicating the start of the oscillation phase.
 */
export function findCruiseEnd(f: EasingFn, steps = 10000): number {
  const h = 1e-5;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const d2 = (f(t + h) - 2 * f(t) + f(t - h)) / (h * h);
    if (Math.abs(d2) > 10) {
      return t;
    }
  }
  return 0.5; // fallback
}

/**
 * Maximum acceptable relative slope discontinuity.
 * A perfectly C1 curve should have 0; we allow a small tolerance for
 * floating-point numerical differentiation artifacts.
 */
export const MAX_SLOPE_DISCONTINUITY = 0.05; // 5%

/** Timeout (ms) for property tests with heavy iteration (500 samples × 200 runs). */
export const PROPERTY_TEST_TIMEOUT = 15_000;
