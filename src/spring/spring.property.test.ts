/**
 * Property-based tests for the spring easing.
 *
 * Uses fast-check to fuzz over the (bounces, decay, v0, amplitude) parameter
 * space and detect boundary violations, continuity breaks, and invariant
 * failures. fast-check's shrinking narrows counterexamples to the simplest
 * failing case.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  createSpringOut,
  type SpringConfig,
  spring,
  springAmplitudeToOvershoot,
  springAmplitudeToV0,
  springOvershootToAmplitude,
  springV0ToAmplitude,
} from './spring';
import {
  findCruiseEnd,
  MAX_SLOPE_DISCONTINUITY,
  PROPERTY_TEST_TIMEOUT,
  slopeDiscontinuity,
} from './spring.property-helpers';

// Strategy toggle: `createSpringOut` returns just the out closure (no in/inOut/outIn
// built per call). Flip to `false` to time the original `spring(config).out` path
// (builds all four variants per call) for A/B comparison.
const USE_OUT_FACTORY = true;
const springOut: (config: SpringConfig) => ReturnType<typeof createSpringOut> =
  USE_OUT_FACTORY ? createSpringOut : config => spring(config).out;

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const bouncesArb = fc.integer({ min: 1, max: 8 });
const decayArb = fc.double({ min: 0, max: 0.99999, noNaN: true });
const v0Arb = fc.double({ min: 1, max: 20, noNaN: true });
const amplitudeArb = fc.double({ min: 0, max: 1, noNaN: true });
const tArb = fc.double({ min: 0, max: 1, noNaN: true });

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

describe(
  'spring property-based tests',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    describe('boundary invariants', () => {
      it('f(0) = 0 for all configs with v0', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = springOut({ v0, bounces, decay });
            expect(fn(0)).toBe(0);
          }),
          { numRuns: 200 },
        );
      });

      it('f(1) = 1 for all configs with v0', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = springOut({ v0, bounces, decay });
            expect(fn(1)).toBe(1);
          }),
          { numRuns: 200 },
        );
      });

      it('f(0) = 0 for all configs with amplitude', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            amplitudeArb,
            (bounces, decay, amplitude) => {
              const fn = springOut({ amplitude, bounces, decay });
              expect(fn(0)).toBe(0);
            },
          ),
          { numRuns: 200 },
        );
      });

      it('f(1) = 1 for all configs with amplitude', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            amplitudeArb,
            (bounces, decay, amplitude) => {
              const fn = springOut({ amplitude, bounces, decay });
              expect(fn(1)).toBe(1);
            },
          ),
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
              const fn = springOut({ v0, bounces, decay });
              const val = fn(t);
              expect(Number.isFinite(val)).toBe(true);
            },
          ),
          { numRuns: 500 },
        );
      });

      it('out variant overshoots above 1 when amplitude > 0', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            fc.double({ min: 0.1, max: 1, noNaN: true }),
            (bounces, decay, amplitude) => {
              const fn = springOut({ amplitude, bounces, decay });
              let peak = 0;
              for (let i = 0; i <= 500; i++) {
                peak = Math.max(peak, fn(i / 500));
              }
              expect(peak).toBeGreaterThan(1);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('C0 continuity (no jumps)', () => {
      it('adjacent samples have bounded differences for v0 configs', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = springOut({ v0, bounces, decay });
            const steps = 1000;
            // Maximum expected step: v0 * (1/steps) * generous margin
            const maxStep = Math.max(v0, 5) * (2 / steps);
            let maxDiff = 0;
            let maxDiffT = 0;
            for (let i = 1; i <= steps; i++) {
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
              `C0 break at t≈${maxDiffT.toFixed(4)}: max |Δf| = ${maxDiff.toFixed(6)}, max allowed ${maxStep.toFixed(6)}`,
            ).toBeLessThan(maxStep);
          }),
          { numRuns: 200 },
        );
      });

      it('adjacent samples have bounded differences for amplitude configs', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            amplitudeArb,
            (bounces, decay, amplitude) => {
              const fn = springOut({ amplitude, bounces, decay });
              const steps = 1000;
              // Max slope scales with amplitude * bounces * π
              const maxSlope = Math.max(
                5,
                1 + amplitude * bounces * Math.PI * 1.5,
              );
              const maxStep = maxSlope * (2 / steps);
              let maxDiff = 0;
              let maxDiffT = 0;
              for (let i = 1; i <= steps; i++) {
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
                `C0 break at t≈${maxDiffT.toFixed(4)}: max |Δf| = ${maxDiff.toFixed(6)}`,
              ).toBeLessThan(maxStep);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('C1 continuity at cruise-oscillation join', () => {
      it('slope is continuous at the cruise end for arbitrary (bounces, decay, v0)', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = springOut({ v0, bounces, decay });
            const cruiseEnd = findCruiseEnd(fn);

            // Skip when cruiseEnd is too close to boundaries — slope measurement
            // hits the f(0)=0 or f(1)=1 clamp, producing false discontinuities.
            if (cruiseEnd < 0.01 || cruiseEnd > 0.99) return;

            const discontinuity = slopeDiscontinuity(fn, cruiseEnd);
            expect(
              discontinuity,
              `Slope discontinuity ${(discontinuity * 100).toFixed(1)}% at cruise end t≈${cruiseEnd.toFixed(4)} with bounces=${bounces}, decay=${decay.toFixed(4)}, v0=${v0.toFixed(2)}`,
            ).toBeLessThan(MAX_SLOPE_DISCONTINUITY);
          }),
          { numRuns: 200, verbose: 2 },
        );
      });

      it('slope is continuous at the cruise end for arbitrary (bounces, decay, amplitude)', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            fc.double({ min: 0.01, max: 0.99, noNaN: true }),
            (bounces, decay, amplitude) => {
              const fn = springOut({ amplitude, bounces, decay });
              const cruiseEnd = findCruiseEnd(fn);

              const discontinuity = slopeDiscontinuity(fn, cruiseEnd);
              expect(
                discontinuity,
                `Slope discontinuity ${(discontinuity * 100).toFixed(1)}% at cruise end t≈${cruiseEnd.toFixed(4)} with bounces=${bounces}, decay=${decay.toFixed(4)}, amplitude=${amplitude.toFixed(3)}`,
              ).toBeLessThan(MAX_SLOPE_DISCONTINUITY);
            },
          ),
          { numRuns: 200, verbose: 2 },
        );
      });
    });

    describe('v0 ↔ amplitude round-trip', () => {
      it('v0 → amplitude → v0 is identity (within clamping range)', () => {
        fc.assert(
          fc.property(bouncesArb, v0Arb, (bounces, v0) => {
            const amplitude = springV0ToAmplitude(v0, bounces);
            const v0Back = springAmplitudeToV0(amplitude, bounces);
            // Only exact if v0 doesn't cause amplitude to saturate at 1
            // MAX_AMPLITUDE = 1 - 1e-8 caps amplitude, causing tiny round-trip
            // precision loss for v0 values near the saturation boundary.
            if (amplitude < 1 - 1e-8) {
              expect(v0Back).toBeCloseTo(v0, 5);
            } else {
              // Saturated: v0Back should be the max representable v0
              expect(v0Back).toBeLessThanOrEqual(v0);
            }
          }),
          { numRuns: 200 },
        );
      });

      it('amplitude → v0 → amplitude is identity', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            fc.double({ min: 0, max: 1, noNaN: true }),
            (bounces, amplitude) => {
              const v0 = springAmplitudeToV0(amplitude, bounces);
              const ampBack = springV0ToAmplitude(v0, bounces);
              expect(ampBack).toBeCloseTo(amplitude, 6);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('monotonicity of cruise phase', () => {
      it('cruise phase is strictly increasing for all configs', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = springOut({ v0, bounces, decay });
            let prev = 0;
            let breakT = -1;
            let breakVal = 0;
            let breakPrev = 0;
            for (let i = 1; i <= 500; i++) {
              const t = i / 2000; // sample early part
              const val = fn(t);
              if (val >= 1) break; // past cruise phase
              if (val <= prev) {
                breakT = t;
                breakVal = val;
                breakPrev = prev;
                break;
              }
              prev = val;
            }
            expect(
              breakT,
              `Non-monotonic cruise phase at t=${breakT.toFixed(4)}: f(t)=${breakVal} ≤ prev=${breakPrev}`,
            ).toBe(-1);
          }),
          { numRuns: 200 },
        );
      });
    });

    describe('settling behavior', () => {
      it('oscillation settles toward 1 at the end (last 5% deviation < first peak)', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            fc.double({ min: 0.1, max: 0.99999, noNaN: true }),
            fc.double({ min: 2, max: 15, noNaN: true }),
            (bounces, decay, v0) => {
              const fn = springOut({ v0, bounces, decay });
              // Find max deviation in first half
              let firstHalfDev = 0;
              for (let i = 0; i <= 250; i++) {
                firstHalfDev = Math.max(
                  firstHalfDev,
                  Math.abs(fn(i / 500) - 1),
                );
              }
              // Find max deviation in last 5%
              let lastDev = 0;
              for (let i = 475; i <= 500; i++) {
                lastDev = Math.max(lastDev, Math.abs(fn(i / 500) - 1));
              }
              // Skip if no significant first-half oscillation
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
      it('in variant: f(t) = 1 - out(1-t)', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            v0Arb,
            tArb,
            (bounces, decay, v0, t) => {
              const family = spring({ v0, bounces, decay });
              const fromIn = family.in(t);
              const fromOut = 1 - family.out(1 - t);
              expect(fromIn).toBeCloseTo(fromOut, 10);
            },
          ),
          { numRuns: 300 },
        );
      });

      it('inOut variant: mirrors out around midpoint', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            v0Arb,
            fc.double({ min: 0, max: 0.5, noNaN: true }),
            (bounces, decay, v0, t) => {
              const family = spring({ v0, bounces, decay });
              // mirrorEasingFnToLeft(out): for t ≤ 0.5 → 0.5 - 0.5 * out(1 - 2*t)
              const inOutVal = family.inOut(t);
              const expected = 0.5 - 0.5 * family.out(1 - 2 * t);
              expect(inOutVal).toBeCloseTo(expected, 10);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('overshoot parameterization', () => {
      // Restrict ranges to avoid amplitude clamping (MAX_AMPLITUDE ≈ 1).
      // The worst-case M (smallest envelope at first peak) over bounces ∈ [1,8]
      // and decay ∈ [0, 0.9] is ≈ 0.40 (bounces=1, decay=0.9). Capping overshoot
      // at 0.35 keeps overshoot/M_min ≈ 0.88 < MAX_AMPLITUDE throughout.
      const overshootArb = fc.double({ min: 0.01, max: 0.35, noNaN: true });
      const safeDecayArb = fc.double({ min: 0, max: 0.9, noNaN: true });

      it('amplitude → overshoot → amplitude round-trip', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            safeDecayArb,
            amplitudeArb,
            (bounces, decay, amplitude) => {
              const overshoot = springAmplitudeToOvershoot(
                amplitude,
                bounces,
                decay,
              );
              const back = springOvershootToAmplitude(
                overshoot,
                bounces,
                decay,
              );
              expect(back).toBeCloseTo(amplitude, 6);
            },
          ),
          { numRuns: 300 },
        );
      });

      it('overshoot → amplitude → overshoot round-trip', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            safeDecayArb,
            overshootArb,
            (bounces, decay, overshoot) => {
              const amplitude = springOvershootToAmplitude(
                overshoot,
                bounces,
                decay,
              );
              const back = springAmplitudeToOvershoot(
                amplitude,
                bounces,
                decay,
              );
              expect(back).toBeCloseTo(overshoot, 6);
            },
          ),
          { numRuns: 300 },
        );
      });

      it('decay = 0: overshoot equals amplitude (M = 1)', () => {
        fc.assert(
          fc.property(bouncesArb, amplitudeArb, (bounces, amplitude) => {
            expect(
              springAmplitudeToOvershoot(amplitude, bounces, 0),
            ).toBeCloseTo(amplitude, 8);
          }),
          { numRuns: 200 },
        );
      });

      it('first peak of spring({ overshoot }) ≈ 1 + overshoot for any decay', () => {
        // This is the core invariant: overshoot pins the first local maximum
        // regardless of decay. The test uses a wide decay range (including values
        // that push amplitude above MAX_AMPLITUDE) to catch the clamping bug where
        // the amplitude ceiling causes the actual peak to drift as decay changes.
        fc.assert(
          fc.property(
            bouncesArb,
            fc.double({ min: 0, max: 0.99, noNaN: true }),
            fc.double({ min: 0.01, max: 1.5, noNaN: true }),
            (bounces, decay, overshoot) => {
              const fn = springOut({ overshoot, bounces, decay });
              let max = 0;
              for (let i = 0; i <= 5000; i++) max = Math.max(max, fn(i / 5000));
              expect(
                max,
                `first peak ${max.toFixed(4)} ≠ 1 + ${overshoot.toFixed(4)} with bounces=${bounces}, decay=${decay.toFixed(3)}`,
              ).toBeCloseTo(1 + overshoot, 2);
            },
          ),
          { numRuns: 200 },
        );
      });

      it('spring({ overshoot }) and spring({ amplitude: springOvershootToAmplitude(...) }) are identical', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            safeDecayArb,
            overshootArb,
            tArb,
            (bounces, decay, overshoot, t) => {
              const amplitude = springOvershootToAmplitude(
                overshoot,
                bounces,
                decay,
              );
              const fnOvr = springOut({ overshoot, bounces, decay });
              const fnAmp = springOut({ amplitude, bounces, decay });
              expect(fnOvr(t)).toBeCloseTo(fnAmp(t), 8);
            },
          ),
          { numRuns: 300 },
        );
      });

      it('C1 continuity at cruise-oscillation join for overshoot configs', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            safeDecayArb,
            overshootArb,
            (bounces, decay, overshoot) => {
              const fn = springOut({ overshoot, bounces, decay });
              const cruiseEnd = findCruiseEnd(fn);
              if (cruiseEnd < 0.01 || cruiseEnd > 0.99) return;
              const discontinuity = slopeDiscontinuity(fn, cruiseEnd);
              expect(
                discontinuity,
                `Slope discontinuity ${(discontinuity * 100).toFixed(1)}% at cruise end t≈${cruiseEnd.toFixed(4)} with bounces=${bounces}, decay=${decay.toFixed(3)}, overshoot=${overshoot.toFixed(3)}`,
              ).toBeLessThan(MAX_SLOPE_DISCONTINUITY);
            },
          ),
          { numRuns: 200 },
        );
      });
    });
  },
);
