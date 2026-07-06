import { describe, expect, it } from 'vitest';
import { outerSpring } from './outerSpring';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

describe('outerSpring', () => {
  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`outerSpring.${v}: f(0) = 0, f(1) = 1 exactly`, () => {
        expect(outerSpring[v](0)).toBe(0);
        expect(outerSpring[v](1)).toBe(1);
      });
    }
  });

  describe('out variant (overshoots above 1)', () => {
    it('exceeds 1 during the oscillation phase', () => {
      let maxVal = 0;
      for (let i = 0; i <= 1000; i++) {
        maxVal = Math.max(maxVal, outerSpring.out(i / 1000));
      }
      expect(maxVal).toBeGreaterThan(1);
    });

    it('stays at or above 1 after the cruise phase', () => {
      const fn = outerSpring.out;
      let passedCruise = false;
      for (let i = 0; i <= 1000; i++) {
        const v = fn(i / 1000);
        if (v > 1.01) passedCruise = true;
        if (passedCruise && i < 999) {
          expect(v).toBeGreaterThanOrEqual(1 - 1e-10);
        }
      }
      expect(passedCruise).toBe(true);
    });

    it('overshoots above 1 with various configurations', () => {
      const configs = [
        { bounces: 1, decay: 0 },
        { bounces: 2, decay: 0.5 },
        { bounces: 4, decay: 0.9 },
      ];
      for (const config of configs) {
        const fn = outerSpring(config).out;
        let maxVal = 0;
        for (let i = 0; i <= 1000; i++) {
          maxVal = Math.max(maxVal, fn(i / 1000));
        }
        expect(maxVal).toBeGreaterThan(1);
      }
    });

    it('more bounces produce more oscillation crossings above 1', () => {
      const fn1 = outerSpring({ bounces: 1 }).out;
      const fn3 = outerSpring({ bounces: 3 }).out;

      const countPeaks = (fn: (t: number) => number) => {
        let crossings = 0;
        const threshold = 1.01;
        for (let i = 1; i < 1000; i++) {
          const prev = fn((i - 1) / 1000) - threshold;
          const curr = fn(i / 1000) - threshold;
          if (prev * curr < 0) crossings++;
        }
        return crossings;
      };

      expect(countPeaks(fn3)).toBeGreaterThan(countPeaks(fn1));
    });

    it('higher decay reduces late oscillation amplitude', () => {
      const fnNone = outerSpring({ bounces: 3, decay: 0 }).out;
      const fnHigh = outerSpring({ bounces: 3, decay: 0.9 }).out;

      const tLate = 0.9;
      expect(Math.abs(fnHigh(tLate) - 1)).toBeLessThan(
        Math.abs(fnNone(tLate) - 1),
      );
    });

    it('is monotonically increasing in the cruise phase', () => {
      let prev = 0;
      for (let i = 1; i <= 50; i++) {
        const v = outerSpring.out(i / 1000);
        expect(v).toBeGreaterThanOrEqual(prev);
        prev = v;
      }
    });
  });

  describe('callable API', () => {
    it('outerSpring.out matches outerSpring({}).out', () => {
      const custom = outerSpring({}).out;
      for (let i = 0; i <= 20; i++) {
        expect(outerSpring.out(i / 20)).toBeCloseTo(custom(i / 20), 10);
      }
    });

    it('outerSpring({ bounces: 3 }) produces different curve than default', () => {
      const fn3 = outerSpring({ bounces: 3 }).out;
      let different = false;
      for (let i = 1; i < 99; i++) {
        if (Math.abs(fn3(i / 100) - outerSpring.out(i / 100)) > 1e-6) {
          different = true;
          break;
        }
      }
      expect(different).toBe(true);
    });

    it('returns StandardEasingFamily with all four variants', () => {
      const family = outerSpring({ bounces: 2, decay: 0.5 });
      for (const v of VARIANTS) {
        expect(family[v](0)).toBe(0);
        expect(family[v](1)).toBe(1);
      }
    });
  });

  describe('amplitude clamping', () => {
    it('amplitude=0 produces no overshoot (curve stays at or near 1 in osc phase)', () => {
      const fn = outerSpring({ amplitude: 0 }).out;
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
      let maxVal = 0;
      for (let i = 0; i <= 1000; i++) {
        maxVal = Math.max(maxVal, fn(i / 1000));
      }
      expect(maxVal).toBeLessThanOrEqual(1 + 1e-6);
    });

    it('amplitude=1 is clamped to MAX_AMPLITUDE; endpoints still 0 and 1', () => {
      const fn = outerSpring({ amplitude: 1 }).out;
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
      for (let i = 0; i <= 1000; i++) {
        expect(Number.isFinite(fn(i / 1000))).toBe(true);
      }
    });
  });
});
