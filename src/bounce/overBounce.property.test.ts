/**
 * Property-based tests for overBounce easing.
 *
 * Uses fast-check to fuzz over the (overshoot, v0, bounces, decay) parameter
 * space and verify boundary invariants, peak constraints, C0 continuity, and
 * the relationship between the two arc parameterizations.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createOverBounceOut, overBounce } from './overBounce';

// ── Arbitraries ──────────────────────────────────────────────────────────────

const bouncesArb = fc.integer({ min: 0, max: 8 });
const decayArb = fc.double({ min: 0, max: 0.95, noNaN: true });
const overshootArb = fc.double({ min: 0.01, max: 1.0, noNaN: true });
// v0 must be > 2; we stay well above to avoid near-zero overshoot edge cases
const v0Arb = fc.double({ min: 2.05, max: 12.0, noNaN: true });
const tArb = fc.double({ min: 0, max: 1, noNaN: true });

const PROPERTY_TEST_TIMEOUT = 15_000;

// ── Boundary invariants ──────────────────────────────────────────────────────

describe(
  'overBounce property-based: boundary invariants',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('f(0) = 0 and f(1) = 1 for all overshoot configs', () => {
      fc.assert(
        fc.property(
          overshootArb,
          bouncesArb,
          decayArb,
          (overshoot, bounces, decay) => {
            const fn = createOverBounceOut({ overshoot, bounces, decay });
            expect(fn(0)).toBe(0);
            expect(fn(1)).toBe(1);
          },
        ),
        { numRuns: 150 },
      );
    });

    it('f(0) = 0 and f(1) = 1 for all v0 configs', () => {
      fc.assert(
        fc.property(v0Arb, bouncesArb, decayArb, (v0, bounces, decay) => {
          const fn = createOverBounceOut({ v0, bounces, decay });
          expect(fn(0)).toBe(0);
          expect(fn(1)).toBe(1);
        }),
        { numRuns: 150 },
      );
    });

    it('all four family variants satisfy f(0) = 0 and f(1) = 1', () => {
      fc.assert(
        fc.property(
          overshootArb,
          bouncesArb,
          decayArb,
          (overshoot, bounces, decay) => {
            const family = overBounce({ overshoot, bounces, decay });
            for (const v of ['in', 'out', 'inOut', 'outIn'] as const) {
              expect(family[v](0), `${v}(0)`).toBe(0);
              expect(family[v](1), `${v}(1)`).toBe(1);
            }
          },
        ),
        { numRuns: 100 },
      );
    });
  },
);

// ── Peak constraint (overshoot mode) ─────────────────────────────────────────

describe(
  'overBounce property-based: pinned peak in overshoot mode',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('peak ≈ 1 + overshoot with bounces = 0 (arc only)', () => {
      fc.assert(
        fc.property(overshootArb, overshoot => {
          const fn = createOverBounceOut({ overshoot, bounces: 0 });
          let peak = 0;
          for (let i = 0; i <= 500; i++) peak = Math.max(peak, fn(i / 500));
          expect(peak).toBeCloseTo(1 + overshoot, 1);
        }),
        { numRuns: 100 },
      );
    });

    it('peak > 1 for all overshoot configs (even with many bounces)', () => {
      fc.assert(
        fc.property(
          overshootArb,
          bouncesArb,
          decayArb,
          (overshoot, bounces, decay) => {
            const fn = createOverBounceOut({ overshoot, bounces, decay });
            let peak = 0;
            for (let i = 0; i <= 200; i++) peak = Math.max(peak, fn(i / 200));
            expect(peak).toBeGreaterThan(1);
          },
        ),
        { numRuns: 100 },
      );
    });
  },
);

// ── Bounces stay ≥ 1 after the arc peak ──────────────────────────────────────

describe(
  'overBounce property-based: bounce phase stays ≥ 1',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('values ≥ 1 for all t after the arc peak (overshoot mode)', () => {
      fc.assert(
        fc.property(
          overshootArb,
          bouncesArb,
          decayArb,
          (overshoot, bounces, decay) => {
            const fn = createOverBounceOut({ overshoot, bounces, decay });
            // Find the time of the global peak (end of arc ascent)
            let peakT = 0;
            let peakV = 0;
            for (let i = 0; i <= 200; i++) {
              const v = fn(i / 200);
              if (v > peakV) {
                peakV = v;
                peakT = i / 200;
              }
            }
            // After the peak, all values should be ≥ 1
            let minPost = Infinity;
            for (let i = Math.ceil(peakT * 200) + 1; i <= 199; i++) {
              minPost = Math.min(minPost, fn(i / 200));
            }
            expect(minPost).toBeGreaterThanOrEqual(1 - 1e-9);
          },
        ),
        { numRuns: 100 },
      );
    });

    it('values ≥ 1 for all t after the arc peak (v0 mode)', () => {
      fc.assert(
        fc.property(v0Arb, bouncesArb, decayArb, (v0, bounces, decay) => {
          const fn = createOverBounceOut({ v0, bounces, decay });
          let peakT = 0;
          let peakV = 0;
          for (let i = 0; i <= 200; i++) {
            const v = fn(i / 200);
            if (v > peakV) {
              peakV = v;
              peakT = i / 200;
            }
          }
          let minPost = Infinity;
          for (let i = Math.ceil(peakT * 200) + 1; i <= 199; i++) {
            minPost = Math.min(minPost, fn(i / 200));
          }
          expect(minPost).toBeGreaterThanOrEqual(1 - 1e-9);
        }),
        { numRuns: 100 },
      );
    });
  },
);

// ── Output is always finite ───────────────────────────────────────────────────

describe(
  'overBounce property-based: finite output',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('returns finite values for all t ∈ [0, 1] (overshoot mode)', () => {
      fc.assert(
        fc.property(
          overshootArb,
          bouncesArb,
          decayArb,
          tArb,
          (overshoot, bounces, decay, t) => {
            const val = createOverBounceOut({ overshoot, bounces, decay })(t);
            expect(Number.isFinite(val)).toBe(true);
          },
        ),
        { numRuns: 200 },
      );
    });

    it('returns finite values for all t ∈ [0, 1] (v0 mode)', () => {
      fc.assert(
        fc.property(
          v0Arb,
          bouncesArb,
          decayArb,
          tArb,
          (v0, bounces, decay, t) => {
            const val = createOverBounceOut({ v0, bounces, decay })(t);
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
  'overBounce property-based: C0 continuity',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('adjacent samples have bounded differences (overshoot mode)', () => {
      fc.assert(
        fc.property(
          overshootArb,
          bouncesArb,
          decayArb,
          (overshoot, bounces, decay) => {
            const fn = createOverBounceOut({ overshoot, bounces, decay });
            const steps = 200;
            // The steepest slope is at t=0 (arc launch). Sample near 0 to get
            // the actual initial slope, then allow each step up to that slope.
            const initSlope = fn(1 / steps) * steps;
            const maxStep = (initSlope / steps) * 1.5;
            let maxDiff = 0;
            for (let i = 1; i <= steps; i++) {
              const diff = Math.abs(fn(i / steps) - fn((i - 1) / steps));
              if (diff > maxDiff) maxDiff = diff;
            }
            expect(maxDiff).toBeLessThanOrEqual(maxStep);
          },
        ),
        { numRuns: 50 },
      );
    });

    it('adjacent samples have bounded differences (v0 mode)', () => {
      fc.assert(
        fc.property(v0Arb, bouncesArb, decayArb, (v0, bounces, decay) => {
          const fn = createOverBounceOut({ v0, bounces, decay });
          const steps = 200;
          const initSlope = fn(1 / steps) * steps;
          const maxStep = (initSlope / steps) * 1.5;
          let maxDiff = 0;
          for (let i = 1; i <= steps; i++) {
            const diff = Math.abs(fn(i / steps) - fn((i - 1) / steps));
            if (diff > maxDiff) maxDiff = diff;
          }
          expect(maxDiff).toBeLessThanOrEqual(maxStep);
        }),
        { numRuns: 50 },
      );
    });
  },
);

// ── C0 continuity at arc/bounce landing ──────────────────────────────────────
// The arc/bounce transition is C0 but intentionally NOT C1: the arc lands
// descending at y=1, and the first bounce immediately starts ascending — a
// velocity reversal like a physical bounce off the floor.

describe(
  'overBounce property-based: C0 at arc/bounce landing',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    /**
     * Find the t of the arc landing: first time after the peak that the curve
     * returns to ≈ 1 from above.
     */
    function findArcLanding(
      fn: (t: number) => number,
      steps = 2000,
    ): number | null {
      let passedPeak = false;
      for (let i = 1; i <= steps; i++) {
        const v = fn(i / steps);
        if (v > 1.001) passedPeak = true;
        if (passedPeak && v <= 1.0005) return i / steps;
      }
      return null;
    }

    it('no value jump at the arc landing point (overshoot mode, bounces ≥ 1)', () => {
      fc.assert(
        fc.property(
          overshootArb,
          fc.integer({ min: 1, max: 8 }),
          decayArb,
          (overshoot, bounces, decay) => {
            const fn = createOverBounceOut({ overshoot, bounces, decay });
            const landT = findArcLanding(fn, 2000);
            if (landT === null || landT < 0.01 || landT > 0.99) return;
            // Value must be continuous: adjacent samples within one step
            const h = 1 / 2000;
            const diff = Math.abs(fn(landT) - fn(landT - h));
            expect(diff).toBeLessThan(0.05);
          },
        ),
        { numRuns: 200 },
      );
    });
  },
);

// ── v0 ↔ overshoot parameterization equivalence ───────────────────────────────

describe(
  'overBounce property-based: v0 ↔ overshoot equivalence',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    /**
     * Convert overshoot P to the equivalent v0:  v0 = 1 + g/2
     * where g = 2(1+2P) + 2√((1+2P)²−1)
     */
    function pToV0(P: number): number {
      const disc = (1 + 2 * P) * (1 + 2 * P) - 1;
      return 1 + (2 * (1 + 2 * P) + 2 * Math.sqrt(disc)) / 2;
    }

    it('overshoot and the derived v0 produce identical curves', () => {
      fc.assert(
        fc.property(
          overshootArb,
          bouncesArb,
          decayArb,
          (overshoot, bounces, decay) => {
            const fnOvr = createOverBounceOut({ overshoot, bounces, decay });
            const v0 = pToV0(overshoot);
            const fnV0 = createOverBounceOut({ v0, bounces, decay });
            let maxDelta = 0;
            for (let i = 0; i <= 100; i++) {
              const t = i / 100;
              maxDelta = Math.max(maxDelta, Math.abs(fnOvr(t) - fnV0(t)));
            }
            // toBeCloseTo(_, 8) ≈ |Δ| < 5e-9
            expect(maxDelta).toBeLessThan(5e-9);
          },
        ),
        { numRuns: 300 },
      );
    });
  },
);
