import { describe, expect, it } from 'vitest';
import { force } from './force';
import type { ForceFn } from './integrate';
import { powerLawForce } from './powerLawForce';
import { viscous } from './viscous';
import { viscousDrag } from './viscousDrag';

describe('force', () => {
  // ── Endpoints ──────────────────────────────────────────────────────

  describe('endpoints', () => {
    it('f(0) = 0 and f(1) = 1 with a constant force', () => {
      const f = force([() => 1]);
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });

    it('f(0) = 0 and f(1) = 1 with multiple forces', () => {
      const f = force([() => 10, viscousDrag(5)]);
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });
  });

  // ── Single constant force ─────────────────────────────────────────

  describe('single constant force (no drag)', () => {
    it('produces a parabolic curve (constant acceleration)', () => {
      const f = force([() => 1]);
      // With constant acceleration from rest: x(t) = ½t²
      // Normalized: f(t) = t² (since x(1) = ½, f(t) = x(t)/x(1) = t²)
      expect(f(0.5)).toBeCloseTo(0.25, 2);
    });

    it('different magnitudes produce the same normalized curve', () => {
      const small = force([() => 1]);
      const large = force([() => 100]);
      // Constant force scales position linearly → normalization cancels it
      expect(small(0.5)).toBeCloseTo(large(0.5), 5);
    });
  });

  // ── Force summation ────────────────────────────────────────────────

  describe('force summation', () => {
    it('two constant forces sum correctly', () => {
      const combined = force([() => 3, () => 7]);
      const single = force([() => 10]);
      // 3 + 7 = 10, same constant acceleration → same normalized curve
      expect(combined(0.5)).toBeCloseTo(single(0.5), 5);
    });

    it('drive + drag produces different curve than drive alone', () => {
      const driveOnly = force([() => 10]);
      const driveAndDrag = force([() => 10, viscousDrag(5)]);
      // Drag changes the shape even though endpoints are both 0→1
      expect(driveOnly(0.5)).not.toBeCloseTo(driveAndDrag(0.5), 2);
    });

    it('three forces compose correctly', () => {
      const f = force([() => 20, powerLawForce(1, 10), viscousDrag(8)]);
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
      const mid = f(0.5);
      expect(mid).toBeGreaterThan(0);
      expect(mid).toBeLessThan(1);
    });
  });

  // ── Equivalence with viscous() ─────────────────────────────────────

  describe('equivalence with viscous()', () => {
    it('force([drive, viscousDrag(γ)]) matches viscous({ forceFn: drive, gamma: γ })', () => {
      // This is the fundamental contract: viscous() is sugar for force()
      const drive: ForceFn = ({ position }) => 36 * Math.pow(1 - position, 1);
      const fromForce = force([drive, viscousDrag(24)]);
      const fromViscous = viscous({ forceFn: drive, gamma: 24 });

      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        expect(fromForce(t)).toBeCloseTo(fromViscous(t), 10);
      }
    });
  });

  // ── Monotonicity ───────────────────────────────────────────────────

  describe('monotonicity', () => {
    it('constant force + drag: strictly increasing', () => {
      const f = force([() => 10, viscousDrag(5)]);
      let prev = 0;
      for (let i = 1; i <= 100; i++) {
        const val = f(i / 100);
        expect(val).toBeGreaterThan(prev);
        prev = val;
      }
    });

    it('power-law force + drag: strictly increasing', () => {
      const f = force([powerLawForce(1, 36), viscousDrag(24)]);
      let prev = 0;
      for (let i = 1; i <= 100; i++) {
        const val = f(i / 100);
        expect(val).toBeGreaterThan(prev);
        prev = val;
      }
    });
  });

  // ── Position-dependent forces ──────────────────────────────────────

  describe('position-dependent forces', () => {
    it('spring-like restoring force produces valid easing', () => {
      // F = k(1 - x) with drag — classic overdamped spring
      const f = force([({ position }) => 36 * (1 - position), viscousDrag(24)]);
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
      expect(f(0.5)).toBeGreaterThan(0);
      expect(f(0.5)).toBeLessThan(1);
    });
  });

  // ── Time-dependent forces ──────────────────────────────────────────

  describe('time-dependent forces', () => {
    it('sinusoidal force produces valid easing', () => {
      const f = force([
        ({ time }) => Math.sin(Math.PI * time) * 30,
        viscousDrag(20),
      ]);
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
      expect(f(0.5)).toBeGreaterThan(0);
      expect(f(0.5)).toBeLessThan(1);
    });

    it('pulsed force (swim-like) produces valid easing', () => {
      const f = force([
        ({ time }) => (time % 0.25 < 0.1 ? 1 : 0),
        viscousDrag(6),
      ]);
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });
  });

  // ── Velocity-dependent forces ──────────────────────────────────────

  describe('velocity-dependent forces', () => {
    it('viscous drag alone with initial push decelerates', () => {
      // Large initial force that drops off, plus drag
      const f = force([({ time }) => (time < 0.05 ? 100 : 0), viscousDrag(10)]);
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });
  });

  // ── Degenerate cases ───────────────────────────────────────────────

  describe('degenerate cases', () => {
    it('zero force falls back to linear', () => {
      const f = force([() => 0]);
      // Object never moves → degenerate guard returns linear
      expect(f(0.5)).toBeCloseTo(0.5, 5);
    });

    it('empty forces array falls back to linear', () => {
      const f = force([]);
      expect(f(0.5)).toBeCloseTo(0.5, 5);
    });

    it('opposing forces that cancel fall back to linear', () => {
      const f = force([() => 5, () => -5]);
      expect(f(0.5)).toBeCloseTo(0.5, 5);
    });
  });

  // ── Boundary inputs ────────────────────────────────────────────────

  describe('boundary inputs', () => {
    it('clamps for t ≤ 0', () => {
      const f = force([() => 10, viscousDrag(5)]);
      expect(f(0)).toBe(0);
      expect(f(-0.5)).toBe(0);
    });

    it('clamps for t ≥ 1', () => {
      const f = force([() => 10, viscousDrag(5)]);
      expect(f(1)).toBe(1);
      expect(f(1.5)).toBe(1);
    });
  });
});
