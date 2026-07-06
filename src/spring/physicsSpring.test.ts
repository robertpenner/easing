import { describe, expect, it } from 'vitest';
import { physicsSpring, springPhysicsFirstPeak } from './physicsSpring';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

describe('physicsSpring', () => {
  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`physicsSpring.${v}: f(0) = 0, f(1) = 1 exactly`, () => {
        expect(physicsSpring[v](0)).toBe(0);
        expect(physicsSpring[v](1)).toBe(1);
      });
    }
  });

  describe('defaults', () => {
    it('defaults match documented (4 bounces, 95% decay)', () => {
      const fn = physicsSpring.out;
      const fnExplicit = physicsSpring({ bounces: 4, decay: 0.95 }).out;
      for (let i = 0; i <= 100; i++) {
        const t = i / 100;
        expect(fn(t)).toBeCloseTo(fnExplicit(t), 12);
      }
    });
  });

  describe('underdamped regime (bounces > 0)', () => {
    it('overshoots above 1', () => {
      const fn = physicsSpring({ bounces: 4, decay: 0.5 }).out;
      let maxVal = 0;
      for (let i = 0; i <= 1000; i++) {
        maxVal = Math.max(maxVal, fn(i / 1000));
      }
      expect(maxVal).toBeGreaterThan(1);
    });

    it('more bounces produce more zero-crossings of (f − 1)', () => {
      const countCrossings = (fn: (t: number) => number) => {
        let crossings = 0;
        for (let i = 1; i < 1000; i++) {
          const a = fn((i - 1) / 1000) - 1;
          const b = fn(i / 1000) - 1;
          if (a * b < 0) crossings++;
        }
        return crossings;
      };
      const fn2 = physicsSpring({ bounces: 2, decay: 0.5 }).out;
      const fn6 = physicsSpring({ bounces: 6, decay: 0.5 }).out;
      expect(countCrossings(fn6)).toBeGreaterThan(countCrossings(fn2));
    });

    it('higher decay diminishes oscillation amplitude', () => {
      const fnLow = physicsSpring({ bounces: 4, decay: 0.2 }).out;
      const fnHigh = physicsSpring({ bounces: 4, decay: 0.95 }).out;
      const peak = (fn: (t: number) => number) => {
        let m = 0;
        for (let i = 0; i <= 1000; i++) m = Math.max(m, fn(i / 1000));
        return m;
      };
      expect(peak(fnHigh)).toBeLessThan(peak(fnLow));
    });
  });

  describe('non-oscillating regime (bounces = 0)', () => {
    it('does not exceed 1 with v0 = 0', () => {
      const fn = physicsSpring({ bounces: 0, v0: 0 }).out;
      for (let i = 0; i <= 1000; i++) {
        expect(fn(i / 1000)).toBeLessThanOrEqual(1 + 1e-10);
      }
    });

    it('higher decay produces a more overdamped (slower) response at bounces = 0', () => {
      const critical = physicsSpring({ bounces: 0, decay: 0 }).out;
      const overdamped = physicsSpring({ bounces: 0, decay: 1 }).out;
      expect(overdamped(0.5)).toBeLessThan(critical(0.5));
      expect(overdamped(0.75)).toBeLessThan(critical(0.75));
    });

    it('settles within 1% of target by t = 1', () => {
      const fn = physicsSpring({ bounces: 0 }).out;
      expect(Math.abs(fn(1) - 1)).toBeLessThan(0.01);
    });
  });

  describe('v0 (initial velocity)', () => {
    it('positive v0 produces a faster start than v0 = 0', () => {
      const fn0 = physicsSpring({ bounces: 4, v0: 0 }).out;
      const fnFast = physicsSpring({ bounces: 4, v0: 10 }).out;
      // Sample near t = 0
      const t = 0.05;
      expect(fnFast(t)).toBeGreaterThan(fn0(t));
    });

    it('negative v0 produces an initial backward dip', () => {
      const fn = physicsSpring({ bounces: 4, v0: -5 }).out;
      let minVal = 0;
      for (let i = 0; i <= 500; i++) {
        minVal = Math.min(minVal, fn(i / 1000));
      }
      expect(minVal).toBeLessThan(0);
    });
  });

  describe('amplitude branch', () => {
    it('amplitude config produces a finite curve hitting 0 and 1 at endpoints', () => {
      const fn = physicsSpring({ bounces: 4, amplitude: 0.6 }).out;
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
      for (let i = 0; i <= 1000; i++) {
        expect(Number.isFinite(fn(i / 1000))).toBe(true);
      }
    });

    it('larger amplitude produces a higher first peak (within solver tolerance)', () => {
      const peak = (fn: (t: number) => number) => {
        let m = 0;
        for (let i = 0; i <= 1000; i++) m = Math.max(m, fn(i / 1000));
        return m;
      };
      const fnSmall = physicsSpring({ bounces: 4, amplitude: 0.3 }).out;
      const fnLarge = physicsSpring({ bounces: 4, amplitude: 0.8 }).out;
      expect(peak(fnLarge)).toBeGreaterThan(peak(fnSmall));
    });
  });

  describe('springPhysicsFirstPeak', () => {
    it('returns { time: 0, overshoot: 0 } at bounces = 0', () => {
      expect(springPhysicsFirstPeak({ bounces: 0 })).toEqual({
        time: 0,
        overshoot: 0,
      });
    });

    it('returns a positive overshoot for underdamped configs', () => {
      const peak = springPhysicsFirstPeak({ bounces: 4, decay: 0.5 });
      expect(peak.time).toBeGreaterThan(0);
      expect(peak.time).toBeLessThan(1);
      expect(peak.overshoot).toBeGreaterThan(0);
    });
  });

  describe('family API', () => {
    it('returns StandardEasingFamily with all four variants', () => {
      const family = physicsSpring({ bounces: 2, decay: 0.5 });
      for (const v of VARIANTS) {
        expect(family[v](0)).toBe(0);
        expect(family[v](1)).toBe(1);
      }
    });

    it('custom config differs from default', () => {
      const custom = physicsSpring({ bounces: 1, decay: 0.1 }).out;
      let differs = false;
      for (let i = 1; i < 100; i++) {
        if (Math.abs(custom(i / 100) - physicsSpring.out(i / 100)) > 1e-6) {
          differs = true;
          break;
        }
      }
      expect(differs).toBe(true);
    });
  });
});
