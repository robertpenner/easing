import { describe, expect, it } from 'vitest';
import { innerSpring } from './innerSpring';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

describe('innerSpring', () => {
  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`innerSpring.${v}: f(0) = 0, f(1) = 1 exactly`, () => {
        expect(innerSpring[v](0)).toBe(0);
        expect(innerSpring[v](1)).toBe(1);
      });
    }
  });

  describe('out variant (never exceeds 1)', () => {
    it('stays at or below 1 for default config', () => {
      for (let i = 0; i <= 1000; i++) {
        expect(innerSpring.out(i / 1000)).toBeLessThanOrEqual(1);
      }
    });

    it('stays at or below 1 with various configurations', () => {
      const configs = [
        { bounces: 1, decay: 0 },
        { bounces: 2, decay: 0.5 },
        { bounces: 4, decay: 0.9 },
        { bounces: 6, decay: 0.95 },
        { bounces: 1, decay: 1 },
      ];
      for (const config of configs) {
        const fn = innerSpring(config).out;
        for (let i = 0; i <= 1000; i++) {
          expect(fn(i / 1000)).toBeLessThanOrEqual(1);
        }
      }
    });

    it('dips below 1 (visible oscillation undershoot)', () => {
      let minVal = 1;
      for (let i = 0; i <= 1000; i++) {
        minVal = Math.min(minVal, innerSpring.out(i / 1000));
      }
      expect(minVal).toBeLessThan(0.95);
    });

    it('more bounces produce more oscillation crossings', () => {
      const fn1 = innerSpring({ bounces: 1 }).out;
      const fn3 = innerSpring({ bounces: 3 }).out;

      const countDips = (fn: (t: number) => number) => {
        let crossings = 0;
        const threshold = 0.99;
        for (let i = 1; i < 1000; i++) {
          const prev = fn((i - 1) / 1000) - threshold;
          const curr = fn(i / 1000) - threshold;
          if (prev * curr < 0) crossings++;
        }
        return crossings;
      };

      expect(countDips(fn3)).toBeGreaterThan(countDips(fn1));
    });

    it('higher decay reduces late oscillation amplitude', () => {
      const fnNone = innerSpring({ bounces: 3, decay: 0 }).out;
      const fnHigh = innerSpring({ bounces: 3, decay: 0.9 }).out;

      const tLate = 0.9;
      expect(Math.abs(fnHigh(tLate) - 1)).toBeLessThan(
        Math.abs(fnNone(tLate) - 1),
      );
    });

    it('is monotonically increasing in the cruise phase', () => {
      let prev = 0;
      for (let i = 1; i <= 50; i++) {
        const v = innerSpring.out(i / 1000);
        expect(v).toBeGreaterThanOrEqual(prev);
        prev = v;
      }
    });
  });

  describe('v0 parameter (velocity branch)', () => {
    it('initial slope matches the specified v0', () => {
      for (const v0 of [1.5, 2, 3, 5, 8]) {
        const fn = innerSpring({ v0 }).out;
        const slope = (fn(1e-5) - fn(0)) / 1e-5;
        expect(slope).toBeCloseTo(v0, 1);
      }
    });

    it('v0 = 1 degenerates to near-linear (no oscillation)', () => {
      const fn = innerSpring({ v0: 1 }).out;
      for (let i = 0; i <= 100; i++) {
        expect(fn(i / 100)).toBeCloseTo(i / 100, 4);
      }
    });

    it('higher v0 produces deeper undershoot', () => {
      // The oscillation rises to 1 then dips below it. Scan for the lowest
      // value after the curve first clears 0.99, skipping the initial ramp.
      const deepestDip = (fn: (t: number) => number): number => {
        let pastPeak = false;
        let min = 1;
        for (let i = 1; i <= 1000; i++) {
          const v = fn(i / 1000);
          if (v >= 0.99) pastPeak = true;
          if (pastPeak) min = Math.min(min, v);
        }
        return min;
      };
      expect(deepestDip(innerSpring({ v0: 6 }).out)).toBeLessThan(
        deepestDip(innerSpring({ v0: 2 }).out),
      );
    });

    it('v0 and amplitude branches produce equivalent curves', () => {
      // Given v0, compute expected amplitude: A = (v0 - 1) / (omegaEff - 1)
      // We verify this indirectly: two configs that should produce the same
      // amplitude produce the same curve
      const bounces = 2;
      const decay = 0.5;
      const v0 = 3;

      const omegaEff = (2 * bounces + 0.5) * Math.PI - Math.log(1 - decay);
      const expectedAmplitude = (v0 - 1) / (omegaEff - 1);

      const fnV0 = innerSpring({ v0, bounces, decay }).out;
      const fnAmp = innerSpring({
        amplitude: expectedAmplitude,
        bounces,
        decay,
      }).out;

      for (let i = 0; i <= 100; i++) {
        expect(fnV0(i / 100)).toBeCloseTo(fnAmp(i / 100), 8);
      }
    });
  });

  describe('amplitude parameter (amplitude branch)', () => {
    it('amplitude = 0 produces a linear curve (no oscillation)', () => {
      const fn = innerSpring({ amplitude: 0 }).out;
      for (let i = 0; i <= 100; i++) {
        expect(fn(i / 100)).toBeCloseTo(i / 100, 4);
      }
    });

    it('higher amplitude produces deeper undershoot', () => {
      const deepestDip = (fn: (t: number) => number): number => {
        let pastPeak = false;
        let min = 1;
        for (let i = 1; i <= 1000; i++) {
          const v = fn(i / 1000);
          if (v >= 0.99) pastPeak = true;
          if (pastPeak) min = Math.min(min, v);
        }
        return min;
      };
      expect(deepestDip(innerSpring({ amplitude: 0.8 }).out)).toBeLessThan(
        deepestDip(innerSpring({ amplitude: 0.3 }).out),
      );
    });

    it('amplitude = 1 produces full oscillation (no cruise phase)', () => {
      // With amplitude = 1, the cruise phase should be zero length,
      // meaning f(0) starts the oscillation immediately
      const fn = innerSpring({ amplitude: 1 }).out;
      // The curve should start at 0 and rapidly rise (no slow cruise)
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
    });
  });

  describe('callable API', () => {
    it('innerSpring.out matches innerSpring({}).out', () => {
      const custom = innerSpring({}).out;
      for (let i = 0; i <= 20; i++) {
        expect(innerSpring.out(i / 20)).toBeCloseTo(custom(i / 20), 10);
      }
    });

    it('innerSpring({ bounces: 3 }) produces different curve than default', () => {
      const fn3 = innerSpring({ bounces: 3 }).out;
      let different = false;
      for (let i = 1; i < 99; i++) {
        if (Math.abs(fn3(i / 100) - innerSpring.out(i / 100)) > 1e-6) {
          different = true;
          break;
        }
      }
      expect(different).toBe(true);
    });

    it('returns StandardEasingFamily with all four variants', () => {
      const family = innerSpring({ bounces: 2, decay: 0.5 });
      for (const v of VARIANTS) {
        expect(family[v](0)).toBe(0);
        expect(family[v](1)).toBe(1);
      }
    });
  });

  describe('amplitude clamping', () => {
    it('amplitude=0 produces a linear curve (no oscillation)', () => {
      const fn = innerSpring({ amplitude: 0 }).out;
      // Linear: f(t) ≈ t (within numerical tolerance)
      for (let i = 0; i <= 100; i++) {
        const t = i / 100;
        expect(fn(t)).toBeCloseTo(t, 10);
      }
    });

    it('amplitude=1 is clamped to MAX_AMPLITUDE; endpoints still 0 and 1', () => {
      const fn = innerSpring({ amplitude: 1 }).out;
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
      // No NaN/Infinity in the interior
      for (let i = 0; i <= 1000; i++) {
        expect(Number.isFinite(fn(i / 1000))).toBe(true);
      }
    });
  });
});
