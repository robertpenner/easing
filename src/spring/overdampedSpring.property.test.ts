/**
 * Property-based tests for the overdamped spring easing.
 *
 * Uses fast-check to fuzz over the `overdamping` parameter space and verify
 * monotonicity, boundary invariants, and range properties.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { EasingFn } from '../types';
import {
  createOverdampedOut,
  type OverdampedConfig,
  overdampedSpring,
} from './overdampedSpring';
import {
  numericalDerivative,
  PROPERTY_TEST_TIMEOUT,
} from './spring.property-helpers';

// Strategy toggle: flip USE_OUT_FACTORY to time `overdampedSpring(config).out` for comparison.
const USE_OUT_FACTORY = true;
const overdampedSpringOut: (config: OverdampedConfig) => EasingFn =
  USE_OUT_FACTORY
    ? createOverdampedOut
    : config => overdampedSpring(config).out;

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

// `overdamping` is the single user-facing parameter, normalized to [0, 1].
// Endpoints (0 and 1) delegate to critical / linear, so the open interior
// (0.001, 0.999) exercises the overdamped DHO math itself.
const overdampingArb = fc.double({ min: 0.001, max: 0.999, noNaN: true });
const fullRangeArb = fc.double({ min: 0, max: 1, noNaN: true });
const tArb = fc.double({ min: 0, max: 1, noNaN: true });

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

describe(
  'overdampedSpring property-based tests',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    describe('boundary invariants', () => {
      it('f(0) = 0 and f(1) = 1 for all valid configs', () => {
        fc.assert(
          fc.property(fullRangeArb, overdamping => {
            const fn = overdampedSpringOut({ overdamping });
            expect(fn(0)).toBe(0);
            expect(fn(1)).toBe(1);
          }),
          { numRuns: 500 },
        );
      });
    });

    describe('output range', () => {
      it('returns values in [0, 1] for all t ∈ [0, 1]', () => {
        fc.assert(
          fc.property(fullRangeArb, tArb, (overdamping, t) => {
            const val = overdampedSpringOut({ overdamping })(t);
            expect(val).toBeGreaterThanOrEqual(-1e-10);
            expect(val).toBeLessThanOrEqual(1 + 1e-10);
          }),
          { numRuns: 500 },
        );
      });

      it('returns finite values for all t ∈ [0, 1]', () => {
        fc.assert(
          fc.property(fullRangeArb, tArb, (overdamping, t) => {
            const val = overdampedSpringOut({ overdamping })(t);
            expect(Number.isFinite(val)).toBe(true);
          }),
          { numRuns: 500 },
        );
      });
    });

    describe('monotonicity', () => {
      it('is monotonically non-decreasing on [0, 1]', () => {
        fc.assert(
          fc.property(fullRangeArb, overdamping => {
            const fn = overdampedSpringOut({ overdamping });
            const steps = 500;
            let prev = fn(0);
            let breakT = -1;
            let breakVal = 0;
            let breakPrev = 0;
            for (let i = 1; i <= steps; i++) {
              const t = i / steps;
              const val = fn(t);
              if (val < prev) {
                breakT = t;
                breakVal = val;
                breakPrev = prev;
                break;
              }
              prev = val;
            }
            expect(
              breakT,
              `Non-monotonic at t=${breakT.toFixed(4)}: f(t)=${breakVal} < prev=${breakPrev}`,
            ).toBe(-1);
          }),
          { numRuns: 200 },
        );
      });

      it('derivative is non-negative everywhere', () => {
        fc.assert(
          fc.property(overdampingArb, overdamping => {
            const fn = overdampedSpringOut({ overdamping });
            let minSlope = Infinity;
            let minSlopeT = 0;
            for (let i = 1; i < 20; i++) {
              const t = i / 20;
              const slope = numericalDerivative(fn, t);
              if (slope < minSlope) {
                minSlope = slope;
                minSlopeT = t;
              }
            }
            expect(
              minSlope,
              `Negative slope at t=${minSlopeT.toFixed(2)}: f'(t)=${minSlope.toFixed(4)}`,
            ).toBeGreaterThan(-1e-4);
          }),
          { numRuns: 200 },
        );
      });
    });

    describe('no overshoot', () => {
      it('never exceeds 1 (overdamped cannot oscillate)', () => {
        fc.assert(
          fc.property(fullRangeArb, overdamping => {
            const fn = overdampedSpringOut({ overdamping });
            let maxVal = -Infinity;
            for (let i = 0; i <= 500; i++) {
              maxVal = Math.max(maxVal, fn(i / 500));
            }
            expect(maxVal).toBeLessThanOrEqual(1 + 1e-10);
          }),
          { numRuns: 200 },
        );
      });

      it('v0 < 0 is clamped to v0 = 0, so the curve never dips or overshoots', () => {
        // Negative v0 is clamped to 0: the curve must equal the v0=0 curve and
        // stay within [0, 1].
        fc.assert(
          fc.property(
            fullRangeArb,
            fc.double({ min: -30, max: -0.1, noNaN: true }),
            (overdamping, v0) => {
              const clamped = overdampedSpringOut({ overdamping, v0 });
              const zero = overdampedSpringOut({ overdamping, v0: 0 });
              let allEqual = true;
              for (let i = 0; i <= 200; i++) {
                const t = i / 200;
                if (clamped(t) !== zero(t)) {
                  allEqual = false;
                  break;
                }
              }
              expect(allEqual).toBe(true);
            },
          ),
          { numRuns: 300 },
        );
      });
    });

    describe('overdamping sensitivity', () => {
      it('higher overdamping produces less progress at t = 0.5', () => {
        fc.assert(
          fc.property(
            fc.double({ min: 0.05, max: 0.45, noNaN: true }),
            fc.double({ min: 0.55, max: 0.95, noNaN: true }),
            (lo, hi) => {
              const fnLow = overdampedSpringOut({ overdamping: lo });
              const fnHigh = overdampedSpringOut({ overdamping: hi });
              expect(fnHigh(0.5)).toBeLessThan(fnLow(0.5));
            },
          ),
          { numRuns: 100 },
        );
      });
    });

    describe('clamping', () => {
      it('values outside [0, 1] do not throw', () => {
        fc.assert(
          fc.property(
            fc.double({ min: -10, max: 10, noNaN: true }),
            tArb,
            (overdamping, t) => {
              expect(() =>
                overdampedSpringOut({ overdamping })(t),
              ).not.toThrow();
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('overdamping sensitivity distribution', () => {
      const DELTA = 0.02;

      function maxCurveDiff(a: number, b: number): number {
        const fa = overdampedSpringOut({ overdamping: a });
        const fb = overdampedSpringOut({ overdamping: b });
        let max = 0;
        for (let i = 0; i <= 200; i++) {
          const t = i / 200;
          max = Math.max(max, Math.abs(fa(t) - fb(t)));
        }
        return max;
      }

      it('upper-half windows are within 4× of their lower-half counterparts on a ∈ [0.1, 0.30] (squared-exponential mapping concentrates resolution where curves differ most)', () => {
        // Property scope narrowed from the original [0.1, 0.47] to [0.1, 0.30].
        //
        // Why: an exhaustive scan at DELTA=0.02 shows the lo/hi sensitivity
        // ratio grows monotonically with `a` once `a + 0.5` enters the
        // saturation region where overdamped curves bunch near `out` = 1:
        //   a = 0.10  →  ratio ≈ 0.4
        //   a = 0.28  →  ratio ≈ 3.7
        //   a = 0.30  →  ratio ≈ 4.0   (boundary — FP noise pushes ratio above 4)
        //   a = 0.47  →  ratio ≈ 14.4
        // So the original [0.1, 0.47] property is mathematically false above
        // ~0.30 — it passed at numRuns=300 only because fast-check's shrinker
        // biased toward smaller `a`. Higher `numRuns` (e.g. 1000) reliably
        // finds the [0.31, 0.47] tail.
        //
        // Narrowing to [0.1, 0.30] preserves the property's original intent
        // (the squared-exponential mapping concentrates UI resolution in the
        // low-overdamping range where visible curve change is largest) while
        // matching where the bound actually holds. The locked counter-example
        // below covers the worst case at the upper edge of the narrowed range.
        //
        // The near-critical fringe (overdamping < 0.1) has a mathematical
        // singularity at ζ = 1 regardless of mapping, so the lower bound is 0.1.
        const BOUND = 4;
        // max 0.28 sits comfortably below the ratio=4 boundary (which lives at
        // a ≈ 0.30 with FP noise straddling it).
        fc.assert(
          fc.property(fc.double({ min: 0.1, max: 0.28, noNaN: true }), a => {
            const loSens = maxCurveDiff(a, a + DELTA);
            const hiSens = maxCurveDiff(a + 0.5, a + 0.5 + DELTA);
            expect(
              loSens / (hiSens + 1e-10),
              `upper-half sensitivity too low at lo=${a.toFixed(3)}: ratio=${(loSens / hiSens).toFixed(2)}×`,
            ).toBeLessThan(BOUND);
          }),
          { numRuns: 300 },
        );
      });
    });

    // Locked counter-examples for the property above live in the sibling
    // `overdampedSpring.locked.test.ts` so they run in CI even after #330
    // excludes `.property.test.ts` files. See docs/guides/locking-pbt-counter-examples.md.

    describe('continuity in overdamping (no visible cliff)', () => {
      // For two close overdamping values a, b on [0, 1], the max curve
      // difference over t ∈ [0, 1] should be bounded by some Lipschitz
      // constant times |a − b|. A visible discontinuity in the slider
      // (e.g. at the linear-snap threshold) violates this.
      const LIPSCHITZ_BOUND = 5;

      it('|f_a(t) − f_b(t)| is bounded by L·|a − b| across the [0, 1] range', () => {
        fc.assert(
          fc.property(
            fc.double({ min: 0, max: 1, noNaN: true }),
            fc.double({ min: -0.005, max: 0.005, noNaN: true }),
            (a, delta) => {
              const b = Math.max(0, Math.min(1, a + delta));
              const fa = overdampedSpringOut({ overdamping: a });
              const fb = overdampedSpringOut({ overdamping: b });
              let maxDiff = 0;
              for (let i = 0; i <= 100; i++) {
                const t = i / 100;
                const diff = Math.abs(fa(t) - fb(t));
                if (diff > maxDiff) maxDiff = diff;
              }
              const allowed = LIPSCHITZ_BOUND * Math.abs(b - a) + 1e-9;
              expect(
                maxDiff,
                `cliff at overdamping ≈ [${a.toFixed(6)}, ${b.toFixed(6)}]: maxDiff=${maxDiff.toFixed(4)} > allowed=${allowed.toFixed(4)}`,
              ).toBeLessThanOrEqual(allowed);
            },
          ),
          { numRuns: 500 },
        );
      });
    });
  },
);
