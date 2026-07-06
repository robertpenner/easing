import { describe, expect, it } from 'vitest';
import { overdampedSpring } from './overdampedSpring';

describe('overdampedSpring', () => {
  describe('defaults', () => {
    it('exposes the standard easing family using overdamping = 0.5, v0 = 0', () => {
      expect(typeof overdampedSpring.in).toBe('function');
      expect(typeof overdampedSpring.out).toBe('function');
      expect(typeof overdampedSpring.inOut).toBe('function');
      expect(typeof overdampedSpring.outIn).toBe('function');
      expect(overdampedSpring.out(0)).toBe(0);
      expect(overdampedSpring.out(1)).toBe(1);
      expect(overdampedSpring.out(0.5)).toBeGreaterThan(0);
      expect(overdampedSpring.out(0.5)).toBeLessThan(1);
    });
  });

  describe('endpoints', () => {
    it.each([0, 0.1, 0.3, 0.5, 0.7, 0.9, 1])(
      'overdamping=%s: f(0) = 0, f(1) = 1',
      overdamping => {
        const f = overdampedSpring({ overdamping }).out;
        expect(f(0)).toBe(0);
        expect(f(1)).toBe(1);
      },
    );

    it.each([-30, -10, -1, 0, 1, 5, 30])('v0=%s: f(0) = 0, f(1) = 1', v0 => {
      const f = overdampedSpring({ overdamping: 0.5, v0 }).out;
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });
  });

  describe('monotonicity (default v0 = 0)', () => {
    it.each([0.1, 0.3, 0.5, 0.7, 0.9])(
      'overdamping=%s: strictly increasing on (0, 1)',
      overdamping => {
        const f = overdampedSpring({ overdamping }).out;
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

  describe('sluggishness increases with overdamping', () => {
    it('higher overdamping produces less progress at t = 0.5 (with v0 = 0)', () => {
      const sharp = overdampedSpring({ overdamping: 0.1 }).out;
      const moderate = overdampedSpring({ overdamping: 0.5 }).out;
      const heavy = overdampedSpring({ overdamping: 0.85 }).out;

      expect(sharp(0.5)).toBeGreaterThan(moderate(0.5));
      expect(moderate(0.5)).toBeGreaterThan(heavy(0.5));
    });
  });

  describe('critical boundary (overdamping = 0)', () => {
    it('reduces to a normalized critically-damped step response', () => {
      // At β = 0, x(t) = 1 − (1 + 12t)·e^(−12t). Then normalized: f(1) = 1.
      const f = overdampedSpring({ overdamping: 0 }).out;
      // Un-normalized x(1) ≈ 0.99992; the normalized f is very close to the
      // un-normalized critical formula (within ~1e-4).
      const xUnnormalizedAt05 = 1 - 7 * Math.exp(-6);
      expect(f(0.5)).toBeCloseTo(xUnnormalizedAt05, 3);
    });

    it('is continuous in overdamping across the critical boundary', () => {
      const fAt0 = overdampedSpring({ overdamping: 0 }).out;
      const fNearCritical = overdampedSpring({ overdamping: 1e-10 }).out;
      for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        expect(fNearCritical(t)).toBeCloseTo(fAt0(t), 6);
      }
    });
  });

  describe('v0 effects (with overdamping = 0.5)', () => {
    it('v0 = 0 gives zero initial slope (slow start)', () => {
      const f = overdampedSpring({ overdamping: 0.5, v0: 0 }).out;
      // f(0.001) should be very small (≪ 0.001 for slow start)
      expect(f(0.001)).toBeLessThan(0.001);
    });

    it('v0 > 0 gives faster start than v0 = 0', () => {
      const slow = overdampedSpring({ overdamping: 0.5, v0: 0 }).out;
      const fast = overdampedSpring({ overdamping: 0.5, v0: 5 }).out;
      expect(fast(0.05)).toBeGreaterThan(slow(0.05));
    });

    it('v0 < 0 is clamped to v0 = 0 (no anticipation dip)', () => {
      const clamped = overdampedSpring({ overdamping: 0.5, v0: -10 }).out;
      const zero = overdampedSpring({ overdamping: 0.5, v0: 0 }).out;
      for (let i = 0; i <= 100; i++) {
        expect(clamped(i / 100)).toBe(zero(i / 100));
      }
    });

    it('large positive v0 produces an overshoot peak above 1', () => {
      const f = overdampedSpring({ overdamping: 0.5, v0: 50 }).out;
      let maxVal = 0;
      for (let i = 1; i < 100; i++) {
        const v = f(i / 100);
        if (v > maxVal) maxVal = v;
      }
      expect(maxVal).toBeGreaterThan(1.05);
    });
  });

  describe('clamping', () => {
    it('overdamping outside [0, 1] is clamped to the boundary curves', () => {
      const below = overdampedSpring({ overdamping: -1 }).out;
      const critical = overdampedSpring({ overdamping: 0 }).out;
      expect(below(0.5)).toBe(critical(0.5));
      const above = overdampedSpring({ overdamping: 2 }).out;
      const max = overdampedSpring({ overdamping: 1 }).out;
      expect(above(0.5)).toBe(max(0.5));
    });

    it('finite v0 of any sign does not throw', () => {
      for (const v0 of [-1000, -100, -1, 0, 1, 100, 1000]) {
        expect(() =>
          overdampedSpring({ overdamping: 0.5, v0 }).out(0.5),
        ).not.toThrow();
      }
    });
  });
});
