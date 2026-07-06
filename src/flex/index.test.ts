/**
 * Tests for flex easing mathematics
 */

import type {
  NormalizedProgress,
  NormalizedTime,
} from '@penner/smart-primitive';
import { describe, expect, it } from 'vitest';
import type { EasingFn } from '../types';
import {
  calculateFlexParams,
  evalFlexIn,
  evalFlexVelocity,
  flex,
  overshootFromX,
  solveFlexStrength,
} from './index';

describe('flex', () => {
  describe('overshootFromX', () => {
    it('should return 0 for x <= 0', () => {
      expect(overshootFromX(0, 3)).toBe(0);
      expect(overshootFromX(-0.1, 3)).toBe(0);
    });

    it('should return infinity for x >= 1', () => {
      expect(overshootFromX(1, 3)).toBe(Number.POSITIVE_INFINITY);
      expect(overshootFromX(1.1, 3)).toBe(Number.POSITIVE_INFINITY);
    });

    it('should return 0 for n <= 1', () => {
      expect(overshootFromX(0.5, 1)).toBe(0);
      expect(overshootFromX(0.5, 0.5)).toBe(0);
    });

    it('should calculate overshoot for valid inputs', () => {
      const overshoot = overshootFromX(0.5, 3);
      expect(overshoot).toBeGreaterThan(0);
      expect(overshoot).toBeLessThan(1);
    });

    it('should increase with larger x values', () => {
      const overshoot1 = overshootFromX(0.3, 3);
      const overshoot2 = overshootFromX(0.5, 3);
      const overshoot3 = overshootFromX(0.7, 3);

      expect(overshoot2).toBeGreaterThan(overshoot1);
      expect(overshoot3).toBeGreaterThan(overshoot2);
    });

    it('should decrease with larger n values for x=0.5', () => {
      const x: NormalizedProgress = 0.5;
      const overshoot2 = overshootFromX(x, 2);
      const overshoot3 = overshootFromX(x, 3);
      const overshoot4 = overshootFromX(x, 4);

      expect(overshoot2).toBeGreaterThan(overshoot3);
      expect(overshoot3).toBeGreaterThan(overshoot4);
    });

    it('should handle edge case near n=1', () => {
      const overshoot = overshootFromX(0.5, 1 + 1e-11);
      expect(overshoot).toBeGreaterThanOrEqual(0);
      expect(overshoot).toBeLessThan(0.01);
    });
  });

  describe('solveFlexStrength', () => {
    it('should return 0 for overshoot <= 0', () => {
      expect(solveFlexStrength(0, 3)).toBe(0);
      expect(solveFlexStrength(-0.1, 3)).toBe(0);
    });

    it('should return 0 for n <= 1', () => {
      expect(solveFlexStrength(0.2, 1)).toBe(0);
      expect(solveFlexStrength(0.2, 0.5)).toBe(0);
    });

    it('should return 0 for n within 1e-10 of 1 (regression: subnormal exponent produced huge strength)', () => {
      // PBT counterexample: flex(exponent=1+2e-16, overshoot=1e-23).
      // Previously, the bisection converged to x≈1 (strength≈2e8) because
      // overshootFromX fired its degenerate-linear branch and always returned ~0.
      // Fix: guard exponent-1 < 1e-10 in solveFlexStrength, same as overshootFromX.
      const strength = solveFlexStrength(
        1.0465981463851415e-23,
        1.0000000000000002,
      );
      expect(strength).toBe(0);
    });

    it('should invert overshootFromX', () => {
      const targetOvershoot: NormalizedProgress = 0.15;
      const n = 3;

      const strength = solveFlexStrength(targetOvershoot, n);
      expect(strength).toBeGreaterThan(0);

      const x = strength / (strength + 1);
      const calculatedOvershoot = overshootFromX(x, n);

      expect(calculatedOvershoot).toBeCloseTo(targetOvershoot, 3);
    });

    it('should produce larger strength for larger overshoot', () => {
      const s1 = solveFlexStrength(0.1, 3);
      const s2 = solveFlexStrength(0.2, 3);
      const s3 = solveFlexStrength(0.3, 3);

      expect(s2).toBeGreaterThan(s1);
      expect(s3).toBeGreaterThan(s2);
    });
  });

  describe('evalFlexIn', () => {
    it('should return 0 at u=0', () => {
      expect(evalFlexIn(0, 3, 1.7)).toBe(0);
    });

    it('should return 1 at u=1', () => {
      expect(evalFlexIn(1, 3, 1.7)).toBe(1);
    });

    it('should have anticipation (go below 0) for strength > 0', () => {
      const strength = solveFlexStrength(0.15, 3);

      let foundNegative = false;
      for (let u = 0.1; u < 0.5; u += 0.05) {
        const value = evalFlexIn(u as NormalizedTime, 3, strength);
        if (value < 0) {
          foundNegative = true;
          break;
        }
      }

      expect(foundNegative).toBe(true);
    });

    it('should be monotonically increasing after minimum for typical cases', () => {
      const strength = solveFlexStrength(0.15, 3);

      let minU = 0;
      let minVal = evalFlexIn(0.01 as NormalizedTime, 3, strength);
      for (let u = 0.01; u < 0.99; u += 0.001) {
        const val = evalFlexIn(u as NormalizedTime, 3, strength);
        if (val < minVal) {
          minVal = val;
          minU = u;
        }
      }

      const afterMin = evalFlexIn((minU + 0.2) as NormalizedTime, 3, strength);
      expect(afterMin).toBeGreaterThan(minVal);
    });

    it('should reduce to power easing when strength=0', () => {
      const u: NormalizedTime = 0.5;
      const n = 3;

      const flexVal = evalFlexIn(u, n, 0);
      const purePower = Math.pow(u, n);

      expect(flexVal).toBeCloseTo(purePower, 10);
    });
  });

  describe('evalFlexVelocity', () => {
    it('should return 0 at u=0 for n>2 (overshoot vanishes at the landing)', () => {
      expect(evalFlexVelocity(0, 3, 1.7)).toBe(0);
    });

    it('should return -(n-1)*strength at u=0 for n=2 (finite landing velocity)', () => {
      // A quadratic flex with overshoot lands while still moving: the
      // endpoint velocity is -strength, which must carry to a follower.
      expect(evalFlexVelocity(0, 2, 1.7)).toBeCloseTo(-1.7, 10);
    });

    it('should report a vertical tangent (-Infinity) at u=0 for 1<n<2 with overshoot', () => {
      expect(evalFlexVelocity(0, 1.5, 1.7)).toBe(-Infinity);
    });

    it('should return 0 at u=0 for any n>1 with no overshoot (pure power-in)', () => {
      expect(evalFlexVelocity(0, 1.5, 0)).toBe(0);
      expect(evalFlexVelocity(0, 2, 0)).toBe(0);
    });

    it('should return n+strength at u=1', () => {
      const strength = 1.7;
      const n = 3;
      expect(evalFlexVelocity(1 as NormalizedTime, n, strength)).toBeCloseTo(
        n + strength,
        10,
      );
    });

    it('should be continuous', () => {
      const strength = solveFlexStrength(0.15, 3);
      const n = 3;

      const vel1 = evalFlexVelocity(0.5 as NormalizedTime, n, strength);
      const vel2 = evalFlexVelocity(0.50001 as NormalizedTime, n, strength);

      expect(Math.abs(vel2 - vel1)).toBeLessThan(0.01);
    });

    it('should match numerical derivative', () => {
      const strength = solveFlexStrength(0.15, 3);
      const n = 3;
      const u: NormalizedTime = 0.5;
      const h = 0.0001;

      const analytical = evalFlexVelocity(u, n, strength);

      const f1 = evalFlexIn((u - h) as NormalizedTime, n, strength);
      const f2 = evalFlexIn((u + h) as NormalizedTime, n, strength);
      const numerical = (f2 - f1) / (2 * h);

      expect(analytical).toBeCloseTo(numerical, 3);
    });
  });

  describe('calculateFlexParams', () => {
    it('should calculate all parameters correctly', () => {
      const result = calculateFlexParams({
        power: 3,
        overshoot: 0.15,
      });

      expect(result.strength).toBeGreaterThan(0);
      expect(result.xParameter).toBeGreaterThan(0);
      expect(result.xParameter).toBeLessThan(1);
      expect(result.criticalPoint).toBeGreaterThan(0);
      expect(result.criticalPoint).toBeLessThan(1);
      expect(result.calculatedOvershoot).toBeCloseTo(0.15, 2);
    });

    it('should have x = strength/(strength+1) relationship', () => {
      const result = calculateFlexParams({
        power: 3,
        overshoot: 0.15,
      });

      const expectedX = result.strength / (result.strength + 1);
      expect(result.xParameter).toBeCloseTo(expectedX, 10);
    });

    it('should return 0 for zero overshoot', () => {
      const result = calculateFlexParams({
        power: 3,
        overshoot: 0,
      });

      expect(result.strength).toBe(0);
      expect(result.xParameter).toBe(0);
      expect(result.calculatedOvershoot).toBe(0);
    });
  });

  describe('integration: flex easing properties', () => {
    it('should have correct overshoot depth', () => {
      const targetOvershoot: NormalizedProgress = 0.2;
      const n = 3;
      const result = calculateFlexParams({
        power: n,
        overshoot: targetOvershoot,
      });

      let minValue = 0;
      for (let u = 0; u <= 1; u += 0.01) {
        const value = evalFlexIn(u as NormalizedTime, n, result.strength);
        if (value < minValue) {
          minValue = value;
        }
      }

      expect(Math.abs(minValue)).toBeCloseTo(targetOvershoot, 1);
    });

    it('should have critical point at expected location', () => {
      const targetOvershoot: NormalizedProgress = 0.15;
      const n = 3;
      const result = calculateFlexParams({
        power: n,
        overshoot: targetOvershoot,
      });

      const velBefore = evalFlexVelocity(
        (result.criticalPoint - 0.01) as NormalizedTime,
        n,
        result.strength,
      );
      const velAt = evalFlexVelocity(
        result.criticalPoint as NormalizedTime,
        n,
        result.strength,
      );
      const velAfter = evalFlexVelocity(
        (result.criticalPoint + 0.01) as NormalizedTime,
        n,
        result.strength,
      );

      expect(Math.abs(velAt)).toBeLessThan(Math.abs(velBefore));
      expect(Math.abs(velAt)).toBeLessThan(Math.abs(velAfter));
    });
  });

  describe('flex callable API', () => {
    it('flex({ power: 3, overshoot: 0.15 }).in: f(0)=0, f(1)=1', () => {
      const easeIn = flex({ power: 3, overshoot: 0.15 }).in;
      expect(easeIn(0)).toBe(0);
      expect(easeIn(1)).toBe(1);
    });

    it('flex({ power: 3, overshoot: 0.15 }).in dips below 0', () => {
      const easeIn = flex({ power: 3, overshoot: 0.15 }).in;
      let foundNegative = false;
      for (let u = 0.05; u < 0.5; u += 0.05) {
        if (easeIn(u as NormalizedTime) < 0) {
          foundNegative = true;
          break;
        }
      }
      expect(foundNegative).toBe(true);
    });

    it('flex({ power: 3, overshoot: 0.15 }).out overshoots above 1', () => {
      const easeOut = flex({ power: 3, overshoot: 0.15 }).out;
      expect(easeOut(0)).toBe(0);
      expect(easeOut(1)).toBe(1);

      let foundOvershoot = false;
      for (let u = 0.5; u < 1; u += 0.05) {
        if (easeOut(u as NormalizedTime) > 1) {
          foundOvershoot = true;
          break;
        }
      }
      expect(foundOvershoot).toBe(true);
    });

    it('flex({ power: 3, overshoot: 0.15 }).inOut: midpoint ≈ 0.5', () => {
      const easeInOut = flex({ power: 3, overshoot: 0.15 }).inOut;
      expect(easeInOut(0)).toBe(0);
      expect(easeInOut(0.5 as NormalizedTime)).toBeCloseTo(0.5, 5);
      expect(easeInOut(1)).toBe(1);
    });

    it('flex({ power: 3, overshoot: 0.15 }).outIn: midpoint ≈ 0.5', () => {
      const easeOutIn = flex({ power: 3, overshoot: 0.15 }).outIn;
      expect(easeOutIn(0)).toBe(0);
      expect(easeOutIn(0.5 as NormalizedTime)).toBeCloseTo(0.5, 5);
      expect(easeOutIn(1)).toBe(1);
    });

    it('default shorthand flex.in: f(0)=0, f(1)=1', () => {
      expect(flex.in(0)).toBe(0);
      expect(flex.in(1)).toBe(1);
    });

    it('flex.in matches flex({ power: 3, overshoot: 0.1 }).in', () => {
      const custom = flex({ power: 3, overshoot: 0.1 }).in;
      for (let i = 0; i <= 20; i++) {
        expect(flex.in((i / 20) as NormalizedTime)).toBeCloseTo(
          custom((i / 20) as NormalizedTime),
          10,
        );
      }
    });

    it('flex.in dips below 0 (default config has overshoot)', () => {
      let foundNegative = false;
      for (let u = 0.05; u < 0.5; u += 0.05) {
        if (flex.in(u as NormalizedTime) < 0) {
          foundNegative = true;
          break;
        }
      }
      expect(foundNegative).toBe(true);
    });

    it('flex({ power: 3, overshoot: 0 }).in matches power({ power: 3 }).in', () => {
      // With zero overshoot, flex degenerates to pure power easing
      const pbIn = flex({ power: 3, overshoot: 0 }).in;
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        expect(pbIn(t as NormalizedTime)).toBeCloseTo(Math.pow(t, 3), 10);
      }
    });
  });

  describe('inOut/outIn overshoot compensation', () => {
    // The half-span mirror constructions render the base curve's excursion
    // at half the total span, so without compensation `overshoot: 0.1`
    // draws only a 5% excursion in the inOut form. Penner's original 2003
    // easeInOutBack counteracted this with s *= 1.525; the compensation
    // here is the exact version: solve the half-curve strength for twice
    // the target excursion.
    const min = (f: EasingFn, lo = 0, hi = 1) => {
      let best = Infinity;
      for (let i = 0; i <= 4000; i++) {
        const u = lo + (i / 4000) * (hi - lo);
        const v = f(u as NormalizedTime);
        if (v < best) best = v;
      }
      return best;
    };
    const max = (f: EasingFn, lo = 0, hi = 1) => {
      let best = -Infinity;
      for (let i = 0; i <= 4000; i++) {
        const u = lo + (i / 4000) * (hi - lo);
        const v = f(u as NormalizedTime);
        if (v > best) best = v;
      }
      return best;
    };

    it('inOut renders the stated overshoot as a fraction of the TOTAL span', () => {
      for (const overshoot of [0.05, 0.1, 0.2]) {
        const easeInOut = flex({ power: 3, overshoot }).inOut;
        expect(min(easeInOut)).toBeCloseTo(-overshoot, 4);
        expect(max(easeInOut)).toBeCloseTo(1 + overshoot, 4);
      }
    });

    it('outIn renders the stated overshoot around the midpoint plateau', () => {
      // outIn's global extrema are its endpoints; the excursion lives in
      // the local bump above 0.5 (first half) and dip below 0.5 (second).
      for (const overshoot of [0.05, 0.1, 0.2]) {
        const easeOutIn = flex({ power: 3, overshoot }).outIn;
        expect(max(easeOutIn, 0, 0.5) - 0.5).toBeCloseTo(overshoot, 4);
        expect(0.5 - min(easeOutIn, 0.5, 1)).toBeCloseTo(overshoot, 4);
      }
    });

    it('the default flex.inOut carries the compensation too', () => {
      expect(min(flex.inOut)).toBeCloseTo(-0.1, 4);
    });

    it('in and out are unchanged: excursion equals the stated overshoot', () => {
      const easeIn = flex({ power: 3, overshoot: 0.1 }).in;
      const easeOut = flex({ power: 3, overshoot: 0.1 }).out;
      expect(min(easeIn)).toBeCloseTo(-0.1, 4);
      expect(max(easeOut)).toBeCloseTo(1.1, 4);
    });

    it('endpoints and midpoint stay pinned after compensation', () => {
      const easeInOut = flex({ power: 3, overshoot: 0.15 }).inOut;
      expect(easeInOut(0)).toBe(0);
      expect(easeInOut(0.5 as NormalizedTime)).toBeCloseTo(0.5, 10);
      expect(easeInOut(1)).toBe(1);
    });

    it('zero overshoot stays degenerate: inOut is the pure power in-out', () => {
      const easeInOut = flex({ power: 3, overshoot: 0 }).inOut;
      expect(min(easeInOut)).toBeCloseTo(0, 10);
      expect(max(easeInOut)).toBeCloseTo(1, 10);
    });
  });
});
