/**
 * Property-based tests for innerSpring bounded spring easing.
 *
 * Uses fast-check to fuzz over the (bounces, decay, v0, amplitude) parameter
 * space and detect boundary violations, boundedness violations, continuity
 * breaks, and invariant failures.
 *
 * outerSpring-specific properties live in `outerSpring.property.test.ts`.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  innerSpring,
  innerSpringAmplitudeToV0,
  innerSpringV0ToAmplitude,
  MAX_DECAY,
  type SpringBoundedConfig,
} from './innerSpring';
import {
  findCruiseEnd,
  MAX_SLOPE_DISCONTINUITY,
  PROPERTY_TEST_TIMEOUT,
  slopeDiscontinuity,
} from './spring.property-helpers';
import { createBoundedSpringOut } from './springBounded';

// Strategy toggle: `createBoundedSpringOut(+1, config)` returns just the out closure;
// `innerSpring(config).out` builds all four variants per call. Flip USE_OUT_FACTORY
// to time the original path for A/B comparison.
const USE_OUT_FACTORY = true;
const innerSpringOut: (config: SpringBoundedConfig) => (t: number) => number =
  USE_OUT_FACTORY
    ? config => createBoundedSpringOut(1, config)
    : config => innerSpring(config).out;

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const bouncesArb = fc.integer({ min: 1, max: 8 });
const decayArb = fc.double({ min: 0, max: MAX_DECAY, noNaN: true });
const v0Arb = fc.double({ min: 1, max: 20, noNaN: true });
const amplitudeArb = fc.double({ min: 0, max: 1, noNaN: true });
const tArb = fc.double({ min: 0, max: 1, noNaN: true });

// ---------------------------------------------------------------------------
// innerSpring properties
// ---------------------------------------------------------------------------

describe(
  'innerSpring property-based tests',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    describe('boundary invariants', () => {
      it('f(0) = 0 and f(1) = 1 for all v0 configs', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = innerSpringOut({ bounces, decay, v0 });
            expect(fn(0)).toBe(0);
            expect(fn(1)).toBe(1);
          }),
          { numRuns: 300 },
        );
      });

      it('f(0) = 0 and f(1) = 1 for all amplitude configs', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            amplitudeArb,
            (bounces, decay, amplitude) => {
              const fn = innerSpringOut({ bounces, decay, amplitude });
              expect(fn(0)).toBe(0);
              expect(fn(1)).toBe(1);
            },
          ),
          { numRuns: 300 },
        );
      });

      it('all four variants satisfy f(0) = 0 and f(1) = 1', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const family = innerSpring({ bounces, decay, v0 });
            for (const variant of ['in', 'out', 'inOut', 'outIn'] as const) {
              expect(family[variant](0), `${variant}(0)`).toBe(0);
              expect(family[variant](1), `${variant}(1)`).toBe(1);
            }
          }),
          { numRuns: 200 },
        );
      });
    });

    describe('boundedness (never exceeds 1)', () => {
      it('out variant stays ≤ 1 for all v0 configs', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = innerSpringOut({ bounces, decay, v0 });
            let maxVal = -Infinity;
            let maxT = 0;
            for (let i = 0; i <= 500; i++) {
              const t = i / 500;
              const v = fn(t);
              if (v > maxVal) {
                maxVal = v;
                maxT = t;
              }
            }
            expect(
              maxVal,
              `innerSpring.out(${maxT}) = ${maxVal} > 1 with v0=${v0}`,
            ).toBeLessThanOrEqual(1 + 1e-10);
          }),
          { numRuns: 200 },
        );
      });

      it('out variant stays ≤ 1 for all amplitude configs', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            amplitudeArb,
            (bounces, decay, amplitude) => {
              const fn = innerSpringOut({ bounces, decay, amplitude });
              let maxVal = -Infinity;
              for (let i = 0; i <= 500; i++) {
                maxVal = Math.max(maxVal, fn(i / 500));
              }
              expect(maxVal).toBeLessThanOrEqual(1 + 1e-10);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('output range', () => {
      it('returns finite values for all t ∈ [0, 1]', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            v0Arb,
            tArb,
            (bounces, decay, v0, t) => {
              const val = innerSpringOut({ bounces, decay, v0 })(t);
              expect(Number.isFinite(val)).toBe(true);
            },
          ),
          { numRuns: 500 },
        );
      });

      it('dips below 1 when amplitude > 0 (visible undershoot)', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            fc.double({ min: 0.1, max: 1, noNaN: true }),
            (bounces, decay, amplitude) => {
              const fn = innerSpringOut({ bounces, decay, amplitude });
              let minVal = 1;
              for (let i = 0; i <= 500; i++) {
                minVal = Math.min(minVal, fn(i / 500));
              }
              // With amplitude > 0.1, the curve should dip below 1
              expect(minVal).toBeLessThan(1);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('C0 continuity', () => {
      it('adjacent samples have bounded differences for v0 configs', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = innerSpringOut({ bounces, decay, v0 });
            const steps = 1000;
            const maxStep = Math.max(v0, 5) * (2 / steps);
            let maxDiff = 0;
            for (let i = 1; i <= steps; i++) {
              const t0 = (i - 1) / steps;
              const t1 = i / steps;
              const diff = Math.abs(fn(t1) - fn(t0));
              if (diff > maxDiff) maxDiff = diff;
            }
            expect(maxDiff).toBeLessThan(maxStep);
          }),
          { numRuns: 200 },
        );
      });
    });

    describe('C1 continuity at cruise-oscillation join', () => {
      it('slope is continuous at the cruise end for v0 configs', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = innerSpringOut({ bounces, decay, v0 });
            const cruiseEnd = findCruiseEnd(fn);
            if (cruiseEnd < 0.01 || cruiseEnd > 0.99) return;

            const disc = slopeDiscontinuity(fn, cruiseEnd);
            expect(
              disc,
              `Slope discontinuity ${(disc * 100).toFixed(1)}% at cruise end t≈${cruiseEnd.toFixed(4)} with v0=${v0.toFixed(2)}`,
            ).toBeLessThan(MAX_SLOPE_DISCONTINUITY);
          }),
          { numRuns: 200, verbose: 2 },
        );
      });

      it('slope is continuous at the cruise end for amplitude configs', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            fc.double({ min: 0, max: MAX_DECAY, noNaN: true }),
            fc.double({ min: 0.01, max: 0.99, noNaN: true }),
            (bounces, decay, amplitude) => {
              const fn = innerSpringOut({ bounces, decay, amplitude });
              const cruiseEnd = findCruiseEnd(fn);

              const disc = slopeDiscontinuity(fn, cruiseEnd);
              expect(
                disc,
                `Slope discontinuity ${(disc * 100).toFixed(1)}% at cruise end t≈${cruiseEnd.toFixed(4)}`,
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
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const amplitude = innerSpringV0ToAmplitude(v0, bounces, decay);
            const v0Back = innerSpringAmplitudeToV0(amplitude, bounces, decay);
            // Round-trip is exact only when amplitude wasn't clamped at MAX_AMPLITUDE.
            if (amplitude < 1 - 1e-7) {
              expect(v0Back).toBeCloseTo(v0, 5);
            } else {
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
            decayArb,
            fc.double({ min: 0, max: 1, noNaN: true }),
            (bounces, decay, amplitude) => {
              const v0 = innerSpringAmplitudeToV0(amplitude, bounces, decay);
              const ampBack = innerSpringV0ToAmplitude(v0, bounces, decay);
              expect(ampBack).toBeCloseTo(amplitude, 5);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('v0/amplitude equivalence', () => {
      it('v0 and amplitude branches produce identical curves', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            fc.double({ min: 0.01, max: 0.99, noNaN: true }),
            (bounces, decay, amplitude) => {
              const v0 = innerSpringAmplitudeToV0(amplitude, bounces, decay);
              const fnA = innerSpringOut({ bounces, decay, amplitude });
              const fnV = innerSpringOut({ bounces, decay, v0 });
              let maxDelta = 0;
              for (let i = 0; i <= 100; i++) {
                const t = i / 100;
                maxDelta = Math.max(maxDelta, Math.abs(fnA(t) - fnV(t)));
              }
              // toBeCloseTo(_, 6) ≈ |Δ| < 5e-7
              expect(maxDelta).toBeLessThan(5e-7);
            },
          ),
          { numRuns: 100 },
        );
      });
    });

    describe('monotonicity of cruise phase', () => {
      it('cruise phase is strictly increasing', () => {
        fc.assert(
          fc.property(bouncesArb, decayArb, v0Arb, (bounces, decay, v0) => {
            const fn = innerSpringOut({ bounces, decay, v0 });
            let prev = 0;
            let broke = false;
            for (let i = 1; i <= 500; i++) {
              const t = i / 2000;
              const val = fn(t);
              if (val >= 0.99) break;
              if (val <= prev) {
                broke = true;
                break;
              }
              prev = val;
            }
            expect(broke).toBe(false);
          }),
          { numRuns: 200 },
        );
      });
    });

    describe('settling behavior', () => {
      it('oscillation settles toward 1 at the end', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            fc.double({ min: 0.1, max: 0.99999, noNaN: true }),
            fc.double({ min: 2, max: 15, noNaN: true }),
            (bounces, decay, v0) => {
              const fn = innerSpringOut({ bounces, decay, v0 });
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
              expect(lastDev).toBeLessThan(firstHalfDev);
            },
          ),
          { numRuns: 200 },
        );
      });
    });

    describe('variant symmetries', () => {
      it('in(t) = 1 - out(1 - t)', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            v0Arb,
            tArb,
            (bounces, decay, v0, t) => {
              const family = innerSpring({ bounces, decay, v0 });
              expect(family.in(t)).toBeCloseTo(1 - family.out(1 - t), 10);
            },
          ),
          { numRuns: 300 },
        );
      });

      it('inOut mirrors out around midpoint', () => {
        fc.assert(
          fc.property(
            bouncesArb,
            decayArb,
            v0Arb,
            fc.double({ min: 0, max: 0.5, noNaN: true }),
            (bounces, decay, v0, t) => {
              const family = innerSpring({ bounces, decay, v0 });
              const inOutVal = family.inOut(t);
              const expected = 0.5 - 0.5 * family.out(1 - 2 * t);
              expect(inOutVal).toBeCloseTo(expected, 10);
            },
          ),
          { numRuns: 200 },
        );
      });
    });
  },
);
