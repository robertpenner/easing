/**
 * Property-based tests for bounce easing.
 *
 * Uses fast-check to fuzz over the (v0, bounces, decay) parameter space and
 * verify boundary invariants, range constraints, finite output, C0 continuity,
 * and v0-specific monotonicity.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createBounceOut } from './bounce';

// ── Arbitraries ──────────────────────────────────────────────────────────────

const v0Arb = fc.double({ min: 0, max: 10, noNaN: true });
const v0ArbFull = fc.double({ min: -5, max: 10, noNaN: true });
const bouncesArb = fc.integer({ min: 0, max: 8 });
const decayArb = fc.double({ min: 0, max: 0.99, noNaN: true });
const tArb = fc.double({ min: 0, max: 1, noNaN: true });

const PROPERTY_TEST_TIMEOUT = 15_000;

// ── Boundary invariants ──────────────────────────────────────────────────────

describe(
  'bounce property-based: boundary invariants',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('f(0) = 0 and f(1) = 1 for all configs including negative v0', () => {
      fc.assert(
        fc.property(v0ArbFull, bouncesArb, decayArb, (v0, bounces, decay) => {
          const fn = createBounceOut({ v0, bounces, decay });
          expect(fn(0)).toBe(0);
          expect(fn(1)).toBe(1);
        }),
        { numRuns: 400 },
      );
    });
  },
);

// ── Output range ──────────────────────────────────────────────────────────────

describe(
  'bounce property-based: output range',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('values never exceed 1 for any v0', () => {
      fc.assert(
        fc.property(v0ArbFull, bouncesArb, decayArb, (v0, bounces, decay) => {
          const fn = createBounceOut({ v0, bounces, decay });
          let maxVal = -Infinity;
          for (let i = 0; i <= 100; i++) maxVal = Math.max(maxVal, fn(i / 100));
          expect(maxVal).toBeLessThanOrEqual(1 + 1e-9);
        }),
        { numRuns: 100 },
      );
    });

    it('values stay ≥ 0 when v0 ≥ 0 (no anticipation dip)', () => {
      fc.assert(
        fc.property(v0Arb, bouncesArb, decayArb, (v0, bounces, decay) => {
          const fn = createBounceOut({ v0, bounces, decay });
          let minVal = Infinity;
          for (let i = 0; i <= 100; i++) minVal = Math.min(minVal, fn(i / 100));
          expect(minVal).toBeGreaterThanOrEqual(-1e-9);
        }),
        { numRuns: 100 },
      );
    });
  },
);

// ── Finite output ─────────────────────────────────────────────────────────────

describe(
  'bounce property-based: finite output',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('returns finite values for all t ∈ [0, 1] and all configs including negative v0', () => {
      fc.assert(
        fc.property(
          v0ArbFull,
          bouncesArb,
          decayArb,
          tArb,
          (v0, bounces, decay, t) => {
            const val = createBounceOut({ v0, bounces, decay })(t);
            expect(Number.isFinite(val)).toBe(true);
          },
        ),
        { numRuns: 200 },
      );
    });
  },
);

// ── C0 continuity ─────────────────────────────────────────────────────────────

describe(
  'bounce property-based: C0 continuity',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('adjacent samples have bounded differences (including negative v0)', () => {
      fc.assert(
        fc.property(v0ArbFull, bouncesArb, decayArb, (v0, bounces, decay) => {
          const fn = createBounceOut({ v0, bounces, decay });
          // Coarse scan at 100 points to estimate the maximum slope anywhere in
          // the curve (the arc may start flat, so initSlope is unreliable here).
          const coarse = 100;
          const fine = 400;
          let maxCoarseStep = 0;
          for (let i = 1; i <= coarse; i++) {
            maxCoarseStep = Math.max(
              maxCoarseStep,
              Math.abs(fn(i / coarse) - fn((i - 1) / coarse)),
            );
          }
          // Fine steps should be at most the coarse max scaled by the resolution
          // ratio (4×) with a 2× safety factor — catches genuine jumps while
          // tolerating the normal slope increase in the arc.
          const maxFineStep = (maxCoarseStep * 2) / (fine / coarse);
          let maxDiff = 0;
          for (let i = 1; i <= fine; i++) {
            const diff = Math.abs(fn(i / fine) - fn((i - 1) / fine));
            if (diff > maxDiff) maxDiff = diff;
          }
          expect(maxDiff).toBeLessThanOrEqual(maxFineStep + 1e-10);
        }),
        { numRuns: 50 },
      );
    });
  },
);

// ── Bounce phase stays ≤ 1 ────────────────────────────────────────────────────

describe(
  'bounce property-based: bounce phase stays ≤ 1',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('values ≤ 1 for all t after the arc (bounces ≥ 1, including negative v0)', () => {
      fc.assert(
        fc.property(
          v0ArbFull,
          fc.integer({ min: 1, max: 8 }),
          decayArb,
          (v0, bounces, decay) => {
            const fn = createBounceOut({ v0, bounces, decay });
            // Find the end of the arc: first t where the curve stops rising
            let arcEndIdx = 200;
            for (let i = 1; i <= 200; i++) {
              if (fn(i / 200) >= fn((i - 1) / 200) - 1e-9) continue;
              arcEndIdx = i;
              break;
            }
            let maxPost = -Infinity;
            for (let i = arcEndIdx; i <= 199; i++) {
              maxPost = Math.max(maxPost, fn(i / 200));
            }
            expect(maxPost).toBeLessThanOrEqual(1 + 1e-9);
          },
        ),
        { numRuns: 100 },
      );
    });
  },
);

// ── v0 = 0 matches default ────────────────────────────────────────────────────

describe(
  'bounce property-based: v0 = 0 matches default',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('createBounceOut({ v0: 0 }) is identical to createBounceOut({})', () => {
      fc.assert(
        fc.property(bouncesArb, decayArb, tArb, (bounces, decay, t) => {
          const def = createBounceOut({ bounces, decay });
          const v0zero = createBounceOut({ v0: 0, bounces, decay });
          expect(v0zero(t)).toBeCloseTo(def(t), 12);
        }),
        { numRuns: 300 },
      );
    });
  },
);

// ── Negative v0 produces an anticipation dip ─────────────────────────────────

describe(
  'bounce property-based: negative v0 anticipation dip',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('min value < 0 when v0 < -0.1', () => {
      fc.assert(
        fc.property(
          fc.double({ min: -5, max: -0.1, noNaN: true }),
          bouncesArb,
          decayArb,
          (v0, bounces, decay) => {
            const fn = createBounceOut({ v0, bounces, decay });
            let minVal = 0;
            for (let i = 0; i <= 500; i++)
              minVal = Math.min(minVal, fn(i / 500));
            expect(minVal).toBeLessThan(0);
          },
        ),
        { numRuns: 300 },
      );
    });
  },
);

// ── v0 monotonicity ───────────────────────────────────────────────────────────

describe(
  'bounce property-based: v0 monotonicity',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('larger v0 produces a steeper initial slope (holds across all v0 including negative)', () => {
      const eps = 0.001;
      fc.assert(
        fc.property(
          v0ArbFull,
          v0ArbFull,
          bouncesArb,
          decayArb,
          (v0a, v0b, bounces, decay) => {
            const lo = Math.min(v0a, v0b);
            const hi = Math.max(v0a, v0b);
            if (hi - lo < 0.01) return; // skip when too close
            const slopeLo =
              createBounceOut({ v0: lo, bounces, decay })(eps) / eps;
            const slopeHi =
              createBounceOut({ v0: hi, bounces, decay })(eps) / eps;
            expect(slopeHi).toBeGreaterThanOrEqual(slopeLo - 1e-9);
          },
        ),
        { numRuns: 300 },
      );
    });
  },
);
