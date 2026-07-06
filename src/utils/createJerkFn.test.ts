import { describe, expect, it } from 'vitest';
import type { EasingFn } from '../types';
import { createJerkFn } from './createJerkFn';

describe('createJerkFn', () => {
  // --- Quadratic: p(t) = t², p'''(t) = 0 ---
  describe('quadratic easing (t²)', () => {
    const quadIn: EasingFn = t => t * t;

    it('returns zero jerk everywhere', () => {
      const jerk = createJerkFn(quadIn);
      expect(jerk(0.2)).toBeCloseTo(0, 1);
      expect(jerk(0.5)).toBeCloseTo(0, 1);
      expect(jerk(0.8)).toBeCloseTo(0, 1);
    });
  });

  // --- Cubic: p(t) = t³, p'''(t) = 6 (constant) ---
  describe('cubic easing (t³)', () => {
    const cubicIn: EasingFn = t => t * t * t;

    it('returns constant jerk of 6', () => {
      const jerk = createJerkFn(cubicIn);
      expect(jerk(0.2)).toBeCloseTo(6, 0);
      expect(jerk(0.5)).toBeCloseTo(6, 0);
      expect(jerk(0.8)).toBeCloseTo(6, 0);
    });
  });

  // --- Quartic: p(t) = t⁴, p'''(t) = 24t ---
  describe('quartic easing (t⁴)', () => {
    const quartIn: EasingFn = t => t * t * t * t;

    it('returns jerk 24t at sample points', () => {
      const jerk = createJerkFn(quartIn);
      expect(jerk(0.25)).toBeCloseTo(6, 0); // 24 * 0.25 = 6
      expect(jerk(0.5)).toBeCloseTo(12, 0); // 24 * 0.5 = 12
      expect(jerk(0.75)).toBeCloseTo(18, 0); // 24 * 0.75 = 18
    });
  });

  // --- Linear: p(t) = t, p'''(t) = 0 ---
  describe('linear easing', () => {
    const linear: EasingFn = t => t;

    it('returns zero jerk everywhere', () => {
      const jerk = createJerkFn(linear);
      expect(jerk(0.2)).toBeCloseTo(0, 1);
      expect(jerk(0.5)).toBeCloseTo(0, 1);
      expect(jerk(0.8)).toBeCloseTo(0, 1);
    });
  });

  // --- Custom step size ---
  describe('custom step size', () => {
    const cubicIn: EasingFn = t => t * t * t;

    it('works with custom step', () => {
      const jerk = createJerkFn(cubicIn, { step: 2e-3 });
      expect(jerk(0.5)).toBeCloseTo(6, 0);
    });
  });

  // --- Boundary behavior ---
  describe('boundary behavior', () => {
    const cubicIn: EasingFn = t => t * t * t;

    it('returns finite values at boundaries', () => {
      const jerk = createJerkFn(cubicIn);
      expect(Number.isFinite(jerk(0))).toBe(true);
      expect(Number.isFinite(jerk(1))).toBe(true);
    });

    it('returns ~6 at boundaries for cubic', () => {
      const jerk = createJerkFn(cubicIn);
      expect(jerk(0)).toBeCloseTo(6, -1);
      expect(jerk(1)).toBeCloseTo(6, -1);
    });
  });

  // --- Boundary sample option ---
  describe('boundarySample option', () => {
    const quartIn: EasingFn = t => t * t * t * t;

    it('uses interior sample at boundaries when boundarySample is set', () => {
      const jerk = createJerkFn(quartIn, { boundarySample: 0.5 });
      // At boundary, should sample from u=0.5 where jerk = 24*0.5 = 12
      expect(jerk(0)).toBeCloseTo(12, 0);
    });
  });
});
