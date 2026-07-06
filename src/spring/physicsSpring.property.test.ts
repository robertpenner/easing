/**
 * Property-based tests for the DHO (damped harmonic oscillator) spring easing.
 *
 * Uses fast-check to fuzz over the (bounces, decay, v0) parameter space
 * and detect boundary violations, continuity breaks, and invariant failures.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { EasingFn } from '../types';
import {
  createSpringPhysicsOut,
  physicsSpring,
  type SpringPhysicsConfig,
  springPhysicsFirstPeak,
} from './physicsSpring';
import {
  numericalDerivative,
  PROPERTY_TEST_TIMEOUT,
} from './spring.property-helpers';

// Strategy toggle: flip USE_OUT_FACTORY to time `physicsSpring(config).out` for comparison.
const USE_OUT_FACTORY = true;
const physicsSpringOut: (config: SpringPhysicsConfig) => EasingFn =
  USE_OUT_FACTORY
    ? createSpringPhysicsOut
    : config => physicsSpring(config).out;

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const bouncesArb = fc.integer({ min: 0, max: 12 });
const underdampedBouncesArb = fc.integer({ min: 1, max: 12 });
const decayArb = fc.double({ min: 0, max: 0.99999, noNaN: true });
const v0Arb = fc.double({ min: -10, max: 30, noNaN: true });
const tArb = fc.double({ min: 0, max: 1, noNaN: true });

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

describe(
  'physicsSpring property-based tests',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    describe('boundary invariants', () => {
      it('f(0) = 0 and f(1) = 1 for all configs', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = physicsSpringOut({ bounces, decay, v0 });
            expect(fn(0)).toBe(0);
            expect(fn(1)).toBe(1);
          }),
          { numRuns: 500 },
        );
      });

      it('f(0) = 0 and f(1) = 1 for all four variants', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const family = physicsSpring({ bounces, decay, v0 });
            for (const variant of ['in', 'out', 'inOut', 'outIn'] as const) {
              expect(family[variant](0), `${variant}(0)`).toBe(0);
              expect(family[variant](1), `${variant}(1)`).toBe(1);
            }
          }),
          { numRuns: 200 },
        );
      });
    });

    describe('output range', () => {
      it('out variant returns finite values for all t ∈ [0, 1]', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            v0Arb,
            tArb,
            (bounces, decay, v0, t) => {
              const val = physicsSpringOut({ bounces, decay, v0 })(t);
              expect(Number.isFinite(val)).toBe(true);
            },
          ),
          { numRuns: 500 },
        );
      });

      it('all four variants return finite values', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            v0Arb,
            tArb,
            (bounces, decay, v0, t) => {
              const family = physicsSpring({ bounces, decay, v0 });
              for (const variant of ['in', 'out', 'inOut', 'outIn'] as const) {
                expect(
                  Number.isFinite(family[variant](t)),
                  `${variant}(${t})`,
                ).toBe(true);
              }
            },
          ),
          { numRuns: 300 },
        );
      });
    });

    describe('C0 continuity (no jumps)', () => {
      it('adjacent samples have bounded differences', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = physicsSpringOut({ bounces, decay, v0 });
            const steps = 1000;
            // The DHO slope scales with gamma and v0.
            const maxSlope = Math.max(30, Math.abs(v0) + 20);
            const maxStep = maxSlope * (3 / steps);
            // Skip the very last step: the f(1)=1 boundary clamp can cause a
            // jump that is not a real C0 discontinuity.
            let maxDiff = 0;
            let maxDiffT = 0;
            for (let i = 1; i < steps; i++) {
              const t0 = (i - 1) / steps;
              const t1 = i / steps;
              const diff = Math.abs(fn(t1) - fn(t0));
              if (diff > maxDiff) {
                maxDiff = diff;
                maxDiffT = t0;
              }
            }
            expect(
              maxDiff,
              `C0 break at t≈${maxDiffT.toFixed(4)}: diff=${maxDiff.toFixed(6)}`,
            ).toBeLessThan(maxStep);
          }),
          { numRuns: 200 },
        );
      });
    });

    describe('C1 continuity (smooth curve)', () => {
      it('slope changes smoothly between adjacent samples', () => {
        fc.assert(
          fc.property(
            underdampedBouncesArb,
            fc.double({ min: 0.1, max: 0.99, noNaN: true }),
            (bounces, decay) => {
              const fn = physicsSpringOut({ bounces, decay });
              const steps = 200;
              let prevSlope = numericalDerivative(fn, 1 / steps);
              let worstT = 0;
              let worstPrev = 0;
              let worstSlope = 0;
              let worstRatio = 0;
              for (let i = 2; i < steps; i++) {
                const t = i / steps;
                const slope = numericalDerivative(fn, t);
                const slopeChange = Math.abs(slope - prevSlope);
                const maxChange = Math.max(50, Math.abs(prevSlope) * 0.5);
                const ratio = slopeChange / maxChange;
                if (ratio > worstRatio) {
                  worstRatio = ratio;
                  worstT = t;
                  worstPrev = prevSlope;
                  worstSlope = slope;
                }
                prevSlope = slope;
              }
              expect(
                worstRatio,
                `Slope jump at t=${worstT.toFixed(3)}: ${worstPrev.toFixed(2)} → ${worstSlope.toFixed(2)}`,
              ).toBeLessThan(1);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('non-oscillating branch (bounces = 0)', () => {
      it('stays finite and reaches endpoints across decay/v0 combinations', () => {
        fc.assert(
          fc.property(
            fc.double({ min: 0, max: 0.99, noNaN: true }),
            fc.double({ min: -5, max: 5, noNaN: true }),
            (decay, v0) => {
              const fn = physicsSpringOut({ bounces: 0, decay, v0 });
              expect(fn(0)).toBe(0);
              expect(fn(1)).toBe(1);
              let allFinite = true;
              for (let i = 0; i <= 1000; i++) {
                if (!Number.isFinite(fn(i / 1000))) {
                  allFinite = false;
                  break;
                }
              }
              expect(allFinite).toBe(true);
            },
          ),
          { numRuns: 200 },
        );
      });

      it('higher decay yields a more overdamped (slower) response at bounces=0', () => {
        fc.assert(
          fc.property(fc.double({ min: 1e-3, max: 0.999, noNaN: true }), t => {
            const fnLowDecay = physicsSpringOut({ bounces: 0, decay: 0 });
            const fnHighDecay = physicsSpringOut({ bounces: 0, decay: 1 });
            expect(fnHighDecay(t)).toBeLessThanOrEqual(fnLowDecay(t));
          }),
          { numRuns: 200 },
        );
      });

      it('no oscillation: does not cross 1 and return below it', () => {
        fc.assert(
          fc.property(fc.double({ min: 0, max: 0.99, noNaN: true }), decay => {
            // Without initial velocity, the non-oscillating branch never exceeds 1
            const fn = physicsSpringOut({ bounces: 0, decay, v0: 0 });
            let maxVal = -Infinity;
            for (let i = 0; i <= 500; i++) {
              maxVal = Math.max(maxVal, fn(i / 500));
            }
            expect(maxVal).toBeLessThanOrEqual(1 + 1e-10);
          }),
          { numRuns: 100 },
        );
      });
    });

    describe('v0 (initial velocity)', () => {
      it('initial slope approximates v0 for underdamped springs', () => {
        fc.assert(
          fc.property(
            underdampedBouncesArb,
            decayArb,
            fc.double({ min: -10, max: 30, noNaN: true }),
            (bounces, decay, v0) => {
              const fn = physicsSpringOut({ bounces, decay, v0 });
              const slope = numericalDerivative(fn, 1e-5);
              // DHO initial slope should be v0 (for step response with initial velocity)
              // Tolerance is generous because the DHO formula has gamma contributing
              // to the slope via the envelope term
              expect(slope).toBeCloseTo(v0, 0);
            },
          ),
          { numRuns: 200 },
        );
      });

      it('higher v0 produces more overshoot', () => {
        fc.assert(
          fc.property(underdampedBouncesArb, decayArb, (bounces, decay) => {
            const fnLow = physicsSpringOut({ bounces, decay, v0: 0 });
            const fnHigh = physicsSpringOut({ bounces, decay, v0: 15 });
            let peakLow = 0;
            let peakHigh = 0;
            for (let i = 0; i <= 500; i++) {
              peakLow = Math.max(peakLow, fnLow(i / 500));
              peakHigh = Math.max(peakHigh, fnHigh(i / 500));
            }
            expect(peakHigh).toBeGreaterThan(peakLow);
          }),
          { numRuns: 100 },
        );
      });

      it('negative v0 starts moving backward', () => {
        fc.assert(
          fc.property(
            underdampedBouncesArb,
            decayArb,
            fc.double({ min: -10, max: -3, noNaN: true }),
            (bounces, decay, v0) => {
              const fn = physicsSpringOut({ bounces, decay, v0 });
              // With sufficiently negative v0, the curve dips below 0 early on.
              // Check the minimum in the first 10% of the curve.
              let minVal = 0;
              for (let i = 1; i <= 50; i++) {
                minVal = Math.min(minVal, fn(i / 500));
              }
              expect(
                minVal,
                `Expected negative initial motion with v0=${v0}`,
              ).toBeLessThan(0);
            },
          ),
          { numRuns: 100 },
        );
      });

      it('v0 = 0 matches default config (step response from rest)', () => {
        fc.assert(
          fc.property(
            underdampedBouncesArb,
            decayArb,
            tArb,
            (bounces, decay, t) => {
              const fnDefault = physicsSpringOut({ bounces, decay });
              const fnV0Zero = physicsSpringOut({ bounces, decay, v0: 0 });
              expect(fnV0Zero(t)).toBeCloseTo(fnDefault(t), 10);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('springPhysicsFirstPeak consistency', () => {
      it('analytical peak matches actual function peak', () => {
        fc.assert(
          fc.property(
            underdampedBouncesArb,
            fc.double({ min: 0.1, max: 0.99, noNaN: true }),
            (bounces, decay) => {
              const { time, overshoot } = springPhysicsFirstPeak({
                bounces,
                decay,
              });
              const fn = physicsSpringOut({ bounces, decay });

              // The function value at the peak time should be ~1 + overshoot
              const expectedPeak = 1 + overshoot;
              const actualVal = fn(time);
              expect(actualVal).toBeCloseTo(expectedPeak, 2);

              // Derivative at peak should be ~0
              const slope = numericalDerivative(fn, time);
              expect(Math.abs(slope)).toBeLessThan(1);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('settling behavior', () => {
      it('phase correction lands settling crossing at t=1 even with non-zero v0', () => {
        // Without v0-aware phase correction, large |v0| causes f(1⁻) to be far
        // from 1, leaving a visible discontinuity at the hard clamp at t=1.
        fc.assert(
          fc.property(
            underdampedBouncesArb,
            fc.double({ min: 0.1, max: 0.99, noNaN: true }),
            v0Arb,
            (bounces, decay, v0) => {
              const fn = physicsSpringOut({ bounces, decay, v0 });
              // f at the very end of [0, 1] should be within a small fraction
              // of 1 — far smaller than the first peak overshoot magnitude,
              // which scales with |v0| and r.
              const tail = fn(1 - 1e-6);
              const tolerance = 0.01;
              expect(
                Math.abs(tail - 1),
                `f(1⁻) = ${tail.toFixed(4)} for bounces=${bounces}, decay=${decay.toFixed(2)}, v0=${v0.toFixed(2)}`,
              ).toBeLessThan(tolerance);
            },
          ),
          { numRuns: 200 },
        );
      });

      it('approaches 1 at the end (last 5% deviation < first peak deviation)', () => {
        fc.assert(
          fc.property(
            underdampedBouncesArb,
            fc.double({ min: 0.1, max: 0.99999, noNaN: true }),
            (bounces, decay) => {
              const fn = physicsSpringOut({ bounces, decay });
              let firstHalfDev = 0;
              for (let i = 0; i <= 250; i++) {
                firstHalfDev = Math.max(
                  firstHalfDev,
                  Math.abs(fn(i / 500) - 1),
                );
              }
              let lastDev = 0;
              for (let i = 475; i <= 500; i++) {
                lastDev = Math.max(lastDev, Math.abs(fn(i / 500) - 1));
              }
              if (firstHalfDev < 0.01) return;
              expect(
                lastDev,
                `Late deviation ${lastDev.toFixed(4)} ≥ first-half peak ${firstHalfDev.toFixed(4)}`,
              ).toBeLessThan(firstHalfDev);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('variant symmetries', () => {
      it('in(t) = 1 - out(1 - t)', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, tArb, (bounces, decay, t) => {
            const family = physicsSpring({ bounces, decay });
            expect(family.in(t)).toBeCloseTo(1 - family.out(1 - t), 10);
          }),
          { numRuns: 300 },
        );
      });

      it('inOut mirrors out around midpoint (first half)', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            fc.double({ min: 0, max: 0.5, noNaN: true }),
            (bounces, decay, t) => {
              const family = physicsSpring({ bounces, decay });
              const inOutVal = family.inOut(t);
              const expected = 0.5 - 0.5 * family.out(1 - 2 * t);
              expect(inOutVal).toBeCloseTo(expected, 10);
            },
          ),
          { numRuns: 200 },
        );
      });

      it('outIn mirrors out around midpoint (first half)', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            fc.double({ min: 0, max: 0.5, noNaN: true }),
            (bounces, decay, t) => {
              const family = physicsSpring({ bounces, decay });
              const outInVal = family.outIn(t);
              const expected = 0.5 * family.out(2 * t);
              expect(outInVal).toBeCloseTo(expected, 10);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('monotonic parameters', () => {
      it('more bounces = more zero crossings around 1', () => {
        fc.assert(
          fc.property(
            fc.integer({ min: 1, max: 4 }),
            fc.double({ min: 0.3, max: 0.99, noNaN: true }),
            (bounces, decay) => {
              const fnFew = physicsSpringOut({ bounces, decay });
              const fnMore = physicsSpringOut({ bounces: bounces + 3, decay });

              function countCrossings(fn: EasingFn): number {
                let crossings = 0;
                for (let i = 1; i <= 500; i++) {
                  const prev = fn((i - 1) / 500) - 1;
                  const curr = fn(i / 500) - 1;
                  if (prev * curr < 0) crossings++;
                }
                return crossings;
              }

              expect(countCrossings(fnMore)).toBeGreaterThanOrEqual(
                countCrossings(fnFew),
              );
            },
          ),
          { numRuns: 100 },
        );
      });

      it('higher decay = smaller late oscillation amplitude', () => {
        fc.assert(
          fc.property(fc.integer({ min: 2, max: 8 }), bounces => {
            const fnLowDecay = physicsSpringOut({ bounces, decay: 0.3 });
            const fnHighDecay = physicsSpringOut({ bounces, decay: 0.95 });

            // Measure deviation from 1 in the last third
            let devLow = 0;
            let devHigh = 0;
            for (let i = 334; i <= 500; i++) {
              devLow = Math.max(devLow, Math.abs(fnLowDecay(i / 500) - 1));
              devHigh = Math.max(devHigh, Math.abs(fnHighDecay(i / 500) - 1));
            }
            expect(devHigh).toBeLessThanOrEqual(devLow + 1e-6);
          }),
          { numRuns: 50 },
        );
      });
    });

    describe('amplitude config', () => {
      /** Ternary search for the maximum of fn over [a, b]. */
      function findMax(fn: EasingFn, a: number, b: number): number {
        for (let i = 0; i < 60; i++) {
          const m1 = a + (b - a) / 3;
          const m2 = b - (b - a) / 3;
          if (fn(m1) < fn(m2)) a = m1;
          else b = m2;
        }
        return fn((a + b) / 2);
      }

      it('first-peak overshoot matches requested amplitude to within 1e-5', () => {
        fc.assert(
          fc.property(
            underdampedBouncesArb,
            decayArb,
            fc.double({ min: 0.05, max: 2.0, noNaN: true }),
            (bounces, decay, amplitudeTarget) => {
              // Overshoot should match the requested amplitude (≥ r is enforced by solver)
              const { overshoot: r } = springPhysicsFirstPeak({
                bounces,
                decay,
              });
              const expected = Math.max(r, amplitudeTarget);
              const fn = physicsSpringOut({
                bounces,
                decay,
                amplitude: amplitudeTarget,
              });
              // Find the first oscillation peak via a coarse grid, then refine with ternary search.
              // Restrict to the first half-period so later near-equal peaks (tiny decay) don't
              // win the global-max scan instead of the true first peak.
              const firstHalfPeriod = 2 / (bounces + 0.5);
              let peakT = firstHalfPeriod / 2;
              let peakVal = -Infinity;
              for (let i = 1; i <= 500; i++) {
                const t = i / 500;
                if (t > firstHalfPeriod) break;
                const v = fn(t);
                if (v > peakVal) {
                  peakVal = v;
                  peakT = t;
                }
              }
              const lo = Math.max(0, peakT - 2 / 500);
              const hi = Math.min(1, peakT + 2 / 500);
              const trueMax = findMax(fn, lo, hi);
              const overshoot = trueMax - 1;
              expect(overshoot).toBeGreaterThanOrEqual(-1e-6);
              expect(Math.abs(overshoot - expected)).toBeLessThan(1e-5);
            },
          ),
          { numRuns: 50 },
        );
      });

      it('amplitude config satisfies boundary conditions across parameter space', () => {
        fc.assert(
          fc.property(
            underdampedBouncesArb,
            decayArb,
            fc.double({ min: 0.05, max: 1.5, noNaN: true }),
            tArb,
            (bounces, decay, amplitudeTarget, t) => {
              const fnAmp = physicsSpringOut({
                bounces,
                decay,
                amplitude: amplitudeTarget,
              });
              expect(fnAmp(0)).toBe(0);
              expect(fnAmp(1)).toBe(1);
              expect(Number.isFinite(fnAmp(t))).toBe(true);
            },
          ),
          { numRuns: 100 },
        );
      });
    });
  },
);
