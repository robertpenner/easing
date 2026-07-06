/**
 * Property-based tests for `physicsSpring`'s raw mass/stiffness/damping
 * config branch. Uses fast-check to fuzz over the (mass, stiffness, damping,
 * v0) parameter space.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { physicsSpring } from './physicsSpring';
import { PROPERTY_TEST_TIMEOUT } from './spring.property-helpers';

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

// Cover all three regimes with sane numbers. Bounded so coefficients stay in
// the cosh/sinh stability window (ω₀ ≲ 700).
const massArb = fc.double({ min: 0.1, max: 100, noNaN: true });
const stiffnessArb = fc.double({ min: 0.1, max: 10000, noNaN: true });
const dampingArb = fc.double({ min: 0, max: 1000, noNaN: true });
const v0Arb = fc.double({ min: -50, max: 200, noNaN: true });
const tArb = fc.double({ min: 0, max: 1, noNaN: true });

// Edge-case arbitraries for clamping coverage.
const possiblyDegenerateMassArb = fc.double({
  min: -10,
  max: 100,
  noNaN: true,
});
const possiblyNegativeStiffnessArb = fc.double({
  min: -100,
  max: 10000,
  noNaN: true,
});
const possiblyNegativeDampingArb = fc.double({
  min: -100,
  max: 1000,
  noNaN: true,
});

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

describe(
  'physicsSpring raw branch property-based tests',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    describe('boundary invariants', () => {
      it('f(0) = 0 and f(1) = 1 for all configs', () => {
        fc.assert(
          fc.property(
            massArb,
            stiffnessArb,
            dampingArb,
            v0Arb,
            (mass, stiffness, damping, v0) => {
              const fn = physicsSpring({
                mass,
                stiffness,
                damping,
                v0,
              }).out;
              expect(fn(0)).toBe(0);
              expect(fn(1)).toBe(1);
            },
          ),
          { numRuns: 300 },
        );
      });

      it('f(0) = 0 and f(1) = 1 for all four variants', () => {
        fc.assert(
          fc.property(
            massArb,
            stiffnessArb,
            dampingArb,
            v0Arb,
            (mass, stiffness, damping, v0) => {
              const fam = physicsSpring({ mass, stiffness, damping, v0 });
              for (const v of ['in', 'out', 'inOut', 'outIn'] as const) {
                expect(fam[v](0), `${v}(0)`).toBe(0);
                expect(fam[v](1), `${v}(1)`).toBe(1);
              }
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('finite output', () => {
      it('returns finite values for all t ∈ [0, 1]', () => {
        fc.assert(
          fc.property(
            massArb,
            stiffnessArb,
            dampingArb,
            v0Arb,
            tArb,
            (mass, stiffness, damping, v0, t) => {
              const v = physicsSpring({ mass, stiffness, damping, v0 }).out(t);
              expect(Number.isFinite(v)).toBe(true);
            },
          ),
          { numRuns: 500 },
        );
      });

      it('returns finite values even for degenerate inputs (negative or zero m/k/c)', () => {
        fc.assert(
          fc.property(
            possiblyDegenerateMassArb,
            possiblyNegativeStiffnessArb,
            possiblyNegativeDampingArb,
            tArb,
            (mass, stiffness, damping, t) => {
              const v = physicsSpring({ mass, stiffness, damping }).out(t);
              expect(Number.isFinite(v)).toBe(true);
            },
          ),
          { numRuns: 500 },
        );
      });
    });

    describe('continuity across the ζ = 1 boundary', () => {
      it('curves at ζ = 1 ± ε agree to within 1e-3 across [0, 1]', () => {
        fc.assert(
          fc.property(
            fc.double({ min: 1, max: 1000, noNaN: true }),
            fc.double({ min: 0.5, max: 10, noNaN: true }),
            (stiffness, mass) => {
              const omega0 = Math.sqrt(stiffness / mass);
              const dCritical = 2 * omega0 * mass;
              const eps = 1e-6;
              const fnUnder = physicsSpring({
                mass,
                stiffness,
                damping: dCritical * (1 - eps),
              }).out;
              const fnOver = physicsSpring({
                mass,
                stiffness,
                damping: dCritical * (1 + eps),
              }).out;
              let maxDiff = 0;
              for (let i = 1; i < 50; i++) {
                const t = i / 50;
                maxDiff = Math.max(maxDiff, Math.abs(fnUnder(t) - fnOver(t)));
              }
              expect(maxDiff).toBeLessThan(1e-3);
            },
          ),
          { numRuns: 100 },
        );
      });
    });

    describe('first-peak overshoot monotonic in v0 (underdamped)', () => {
      it('larger non-negative v0 produces larger or equal sampled max', () => {
        fc.assert(
          fc.property(
            fc.double({ min: 1, max: 1000, noNaN: true }), // stiffness
            fc.double({ min: 0, max: 5, noNaN: true }), // damping (underdamped)
            fc.double({ min: 0, max: 50, noNaN: true }), // v0Lo
            fc.double({ min: 0, max: 50, noNaN: true }), // v0Hi
            (stiffness, damping, v0a, v0b) => {
              const v0Lo = Math.min(v0a, v0b);
              const v0Hi = Math.max(v0a, v0b);
              const fnLo = physicsSpring({
                stiffness,
                damping,
                v0: v0Lo,
              }).out;
              const fnHi = physicsSpring({
                stiffness,
                damping,
                v0: v0Hi,
              }).out;
              const sampleMax = (fn: (t: number) => number) => {
                let m = 0;
                for (let i = 0; i <= 512; i++) m = Math.max(m, fn(i / 512));
                return m;
              };
              const maxLo = sampleMax(fnLo);
              const maxHi = sampleMax(fnHi);
              // Allow tolerance for sampling resolution and floating-point rounding.
              // With stiffness up to 1000 (ω₀ ≈ 31.6) and 512 samples, peak-sampling
              // error per curve can reach ~5e-4, so 1e-3 gives comfortable headroom.
              expect(maxHi).toBeGreaterThanOrEqual(maxLo - 1e-3);
            },
          ),
          { numRuns: 150 },
        );
      });
    });

    describe('mass scale invariance', () => {
      it('scaling mass, stiffness, damping by the same factor preserves ζ and only scales ω₀', () => {
        // ω₀_a = √(k/m), ω₀_b = √(αk / αm) = √(k/m). ζ likewise unchanged.
        // So scaling all three by α should yield identical curves.
        fc.assert(
          fc.property(
            fc.double({ min: 0.1, max: 10, noNaN: true }), // mass
            fc.double({ min: 1, max: 1000, noNaN: true }), // stiffness
            fc.double({ min: 0.1, max: 50, noNaN: true }), // damping
            fc.double({ min: 0.5, max: 5, noNaN: true }), // alpha
            (mass, stiffness, damping, alpha) => {
              const a = physicsSpring({ mass, stiffness, damping }).out;
              const b = physicsSpring({
                mass: mass * alpha,
                stiffness: stiffness * alpha,
                damping: damping * alpha,
              }).out;
              let maxDiff = 0;
              for (let i = 0; i <= 50; i++) {
                const t = i / 50;
                maxDiff = Math.max(maxDiff, Math.abs(a(t) - b(t)));
              }
              expect(maxDiff).toBeLessThan(1e-9);
            },
          ),
          { numRuns: 100 },
        );
      });
    });
  },
);
