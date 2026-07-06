import { describe, expect, it } from 'vitest';
import { swim, viscousPower } from '.';

describe('viscousPower', () => {
  describe('endpoints', () => {
    it('f(0) = 0 and f(1) = 1 with defaults', () => {
      const f = viscousPower();
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });

    it.each([0, 0.5, 1, 2, 3])('power=%s: f(0) = 0, f(1) = 1', power => {
      const f = viscousPower({ power });
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });
  });

  describe('midpoint values are in (0, 1)', () => {
    it.each([0, 0.5, 1, 2, 3])('power=%s: 0 < f(0.5) < 1', power => {
      const f = viscousPower({ power });
      const mid = f(0.5);
      expect(mid).toBeGreaterThan(0);
      expect(mid).toBeLessThan(1);
    });
  });

  describe('monotonicity', () => {
    it.each([0, 1, 2, 3])('power=%s: strictly increasing on (0, 1)', power => {
      const f = viscousPower({ power });
      let prev = 0;
      for (let i = 1; i <= 100; i++) {
        const t = i / 100;
        const val = f(t);
        expect(val).toBeGreaterThan(prev);
        prev = val;
      }
    });
  });

  describe('power=1 matches overdamped spring character', () => {
    it('produces a curve that starts slowly (second-order inertia)', () => {
      const f = viscousPower({ power: 1 });
      // Second-order: x'(0) = 0, so the curve starts flat
      // f(0.01) should be very small compared to f(0.5)
      const earlyProgress = f(0.01);
      const midProgress = f(0.5);
      expect(earlyProgress / midProgress).toBeLessThan(0.01);
    });
  });

  describe('power changes curve shape', () => {
    it('different powers produce distinct curves', () => {
      const p0 = viscousPower({ power: 0 });
      const p1 = viscousPower({ power: 1 });
      const p2 = viscousPower({ power: 2 });
      const p3 = viscousPower({ power: 3 });

      const t = 0.5;
      // Each power produces a meaningfully different curve shape
      expect(p0(t)).not.toBeCloseTo(p1(t), 2);
      expect(p1(t)).not.toBeCloseTo(p2(t), 2);
      expect(p2(t)).not.toBeCloseTo(p3(t), 2);
    });
  });

  describe('force magnitude', () => {
    it('different force values produce different curves', () => {
      const low = viscousPower({ force: 16 });
      const high = viscousPower({ force: 64 });
      // Both still hit endpoints
      expect(low(0)).toBe(0);
      expect(low(1)).toBe(1);
      expect(high(0)).toBe(0);
      expect(high(1)).toBe(1);
      // But different shapes
      expect(low(0.5)).not.toBeCloseTo(high(0.5), 2);
    });
  });

  describe('gamma (damping)', () => {
    it('different gamma values produce different curves', () => {
      const lowDrag = viscousPower({ gamma: 12 });
      const highDrag = viscousPower({ gamma: 48 });
      expect(lowDrag(0)).toBe(0);
      expect(lowDrag(1)).toBe(1);
      expect(highDrag(0)).toBe(0);
      expect(highDrag(1)).toBe(1);
      expect(lowDrag(0.5)).not.toBeCloseTo(highDrag(0.5), 2);
    });
  });
});

describe('swim', () => {
  describe('endpoints', () => {
    it('f(0) = 0 and f(1) = 1 with defaults', () => {
      const f = swim();
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });

    it.each([1, 2, 3, 5])('strokes=%s: f(0) = 0, f(1) = 1', strokes => {
      const f = swim({ strokes });
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });
  });

  describe('monotonicity', () => {
    it.each([1, 2, 3, 5])(
      'strokes=%s: strictly increasing on (0, 1)',
      strokes => {
        const f = swim({ strokes });
        let prev = 0;
        for (let i = 1; i <= 100; i++) {
          const t = i / 100;
          const val = f(t);
          expect(val).toBeGreaterThan(prev);
          prev = val;
        }
      },
    );
  });

  describe('strokes change curve shape', () => {
    it('different stroke counts produce distinct curves', () => {
      const s1 = swim({ strokes: 1 });
      const s3 = swim({ strokes: 3 });
      const s5 = swim({ strokes: 5 });

      const t = 0.5;
      expect(s1(t)).not.toBeCloseTo(s3(t), 2);
      expect(s3(t)).not.toBeCloseTo(s5(t), 2);
    });
  });

  describe('effort changes curve shape', () => {
    it('different effort values produce distinct curves', () => {
      const short = swim({ effort: 0.2 });
      const long = swim({ effort: 0.8 });

      expect(short(0.5)).not.toBeCloseTo(long(0.5), 2);
    });
  });

  describe('drag changes curve shape', () => {
    it('higher drag produces more scalloped motion', () => {
      const thin = swim({ drag: 2 });
      const thick = swim({ drag: 20 });

      // Both hit endpoints
      expect(thin(0)).toBe(0);
      expect(thin(1)).toBe(1);
      expect(thick(0)).toBe(0);
      expect(thick(1)).toBe(1);

      // Different shapes
      expect(thin(0.5)).not.toBeCloseTo(thick(0.5), 2);
    });
  });
});
