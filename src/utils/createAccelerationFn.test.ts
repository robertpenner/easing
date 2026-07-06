import { describe, expect, it } from 'vitest';
import type { EasingFn } from '../types';
import { createAccelerationFn } from './createAccelerationFn';

describe('createAccelerationFn', () => {
  // --- Quadratic: p(t) = t², p''(t) = 2 (constant) ---
  describe('quadratic easing (t²)', () => {
    const quadIn: EasingFn = t => t * t;

    it('returns constant acceleration of 2', () => {
      const accel = createAccelerationFn(quadIn);
      expect(accel(0.1)).toBeCloseTo(2, 2);
      expect(accel(0.5)).toBeCloseTo(2, 2);
      expect(accel(0.9)).toBeCloseTo(2, 2);
    });

    it('returns ~2 at boundaries', () => {
      const accel = createAccelerationFn(quadIn);
      expect(accel(0)).toBeCloseTo(2, 1);
      expect(accel(1)).toBeCloseTo(2, 1);
    });
  });

  // --- Cubic: p(t) = t³, p''(t) = 6t ---
  describe('cubic easing (t³)', () => {
    const cubicIn: EasingFn = t => t * t * t;

    it('returns acceleration 6t at sample points', () => {
      const accel = createAccelerationFn(cubicIn);
      expect(accel(0.25)).toBeCloseTo(1.5, 2); // 6 * 0.25 = 1.5
      expect(accel(0.5)).toBeCloseTo(3, 2); // 6 * 0.5 = 3
      expect(accel(0.75)).toBeCloseTo(4.5, 2); // 6 * 0.75 = 4.5
    });

    it('returns ~0 at t=0', () => {
      const accel = createAccelerationFn(cubicIn);
      expect(accel(0)).toBeCloseTo(0, 1);
    });

    it('returns ~6 at t=1', () => {
      const accel = createAccelerationFn(cubicIn);
      expect(accel(1)).toBeCloseTo(6, 1);
    });
  });

  // --- Quartic: p(t) = t⁴, p''(t) = 12t² ---
  describe('quartic easing (t⁴)', () => {
    const quartIn: EasingFn = t => t * t * t * t;

    it('returns acceleration 12t² at sample points', () => {
      const accel = createAccelerationFn(quartIn);
      expect(accel(0.5)).toBeCloseTo(3, 2); // 12 * 0.25 = 3
      expect(accel(0.75)).toBeCloseTo(6.75, 1); // 12 * 0.5625 = 6.75
    });
  });

  // --- Linear: p(t) = t, p''(t) = 0 ---
  describe('linear easing', () => {
    const linear: EasingFn = t => t;

    it('returns zero acceleration everywhere', () => {
      const accel = createAccelerationFn(linear);
      expect(accel(0.1)).toBeCloseTo(0, 2);
      expect(accel(0.5)).toBeCloseTo(0, 2);
      expect(accel(0.9)).toBeCloseTo(0, 2);
    });
  });

  // --- Custom step size ---
  describe('custom step size', () => {
    const quadIn: EasingFn = t => t * t;

    it('works with custom step', () => {
      const accel = createAccelerationFn(quadIn, { step: 1e-3 });
      expect(accel(0.5)).toBeCloseTo(2, 1);
    });
  });

  // --- Boundary sample option ---
  describe('boundarySample option', () => {
    const cubicIn: EasingFn = t => t * t * t;

    it('uses interior sample at boundaries when boundarySample is set', () => {
      const accel = createAccelerationFn(cubicIn, { boundarySample: 0.01 });
      // At the boundary, it should sample from 0.01 instead
      // Acceleration at t=0.01 is 6*0.01 = 0.06
      expect(accel(0)).toBeCloseTo(0.06, 1);
    });
  });
});
