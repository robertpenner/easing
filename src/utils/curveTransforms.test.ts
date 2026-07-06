import { describe, expect, it } from 'vitest';
import type { EasingFn, VelocityFn } from '../types';
import { createVelocityFn } from './createVelocityFn';
import {
  mirrorEasingFnToLeft,
  mirrorEasingFnToRight,
  mirrorVelocityFnToRight,
  reverseEasingFn,
} from './curveTransforms';

const linear: EasingFn = t => t;
const quadIn: EasingFn = t => t * t;
const quadOut: EasingFn = t => 1 - (1 - t) * (1 - t);

describe('reverseEasingFn', () => {
  it('should reverse a linear function', () => {
    expect(reverseEasingFn(linear)(0)).toBeCloseTo(0);
    expect(reverseEasingFn(linear)(0.5)).toBeCloseTo(0.5);
    expect(reverseEasingFn(linear)(1)).toBeCloseTo(1);
    expect(reverseEasingFn(linear)(0.25)).toBeCloseTo(0.25);
    expect(reverseEasingFn(linear)(0.75)).toBeCloseTo(0.75);
  });
});

describe('mirrorEasingFnToRight', () => {
  it('should mirror a linear function', () => {
    expect(mirrorEasingFnToRight(linear)(0)).toBeCloseTo(0);
    expect(mirrorEasingFnToRight(linear)(0.5)).toBeCloseTo(0.5);
    expect(mirrorEasingFnToRight(linear)(1)).toBeCloseTo(1);
    expect(mirrorEasingFnToRight(linear)(0.25)).toBeCloseTo(0.25);
    expect(mirrorEasingFnToRight(linear)(0.75)).toBeCloseTo(0.75);
  });

  it('should mirror a quadratic function', () => {
    const quadInOut = mirrorEasingFnToRight(quadIn);
    // Endpoints are standard [0, 0] and [1, 1]
    expect(quadInOut(0)).toBeCloseTo(0);
    expect(quadInOut(1)).toBeCloseTo(1);
    // A mirrored easing function's midpoint is at [0.5, 0.5]
    expect(quadInOut(0.5)).toBeCloseTo(0.5);
    // Test the symmetry
    // Take 2 time values that are symmetrical: equidistant from the midpoint
    const t1 = 0.2;
    const t1Complement = 0.8; // reflected using 1 - t1
    // The progress outputs for the 2 symmetrical time values should also be symmetrical
    const p1 = quadInOut(t1);
    const p1Complement = 1 - quadInOut(t1Complement);
    expect(p1).toBeCloseTo(p1Complement);
  });
});

describe('mirrorEasingFnToLeft', () => {
  it('should satisfy the standard easing boundary conditions', () => {
    const fn = mirrorEasingFnToLeft(quadOut);
    expect(fn(0)).toBeCloseTo(0);
    expect(fn(0.5)).toBeCloseTo(0.5);
    expect(fn(1)).toBeCloseTo(1);
  });

  it('should produce a linear in-out from a linear out', () => {
    const fn = mirrorEasingFnToLeft(linear);
    expect(fn(0)).toBeCloseTo(0);
    expect(fn(0.25)).toBeCloseTo(0.25);
    expect(fn(0.5)).toBeCloseTo(0.5);
    expect(fn(0.75)).toBeCloseTo(0.75);
    expect(fn(1)).toBeCloseTo(1);
  });

  it('should produce symmetric outputs: fn(t) + fn(1 - t) === 1', () => {
    const fn = mirrorEasingFnToLeft(quadOut);
    const t1 = 0.2;
    const t2 = 0.3;
    expect(fn(t1) + fn(1 - t1)).toBeCloseTo(1);
    expect(fn(t2) + fn(1 - t2)).toBeCloseTo(1);
  });

  it('should match mirrorEasingFn(reverseEasingFn(out))', () => {
    const equivalent = mirrorEasingFnToRight(reverseEasingFn(quadOut));
    const fn = mirrorEasingFnToLeft(quadOut);
    const steps = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
    for (const t of steps) {
      expect(fn(t)).toBeCloseTo(equivalent(t));
    }
  });
});

// Analytical derivatives of common easings
const linearVelocity: VelocityFn = () => 1;

const quadInVelocity: VelocityFn = t => 2 * t; // f'(t) = 2t

const cubicIn: EasingFn = t => t * t * t;
const cubicInVelocity: VelocityFn = t => 3 * t * t; // f'(t) = 3t^2

describe('mirrorVelocityFnToRight', () => {
  describe('linear velocity', () => {
    it('produces constant velocity 1 for linear easing (mirror is identity)', () => {
      const v = mirrorVelocityFnToRight(linearVelocity);
      // Mirror of linear is still linear, so velocity is constant 1 everywhere
      expect(v(0)).toBeCloseTo(1);
      expect(v(0.25)).toBeCloseTo(1);
      expect(v(0.5)).toBeCloseTo(1);
      expect(v(0.75)).toBeCloseTo(1);
      expect(v(1)).toBeCloseTo(1);
    });
  });

  describe('quadratic velocity', () => {
    it('returns 0 at t=0 (ease-in start, at rest)', () => {
      const v = mirrorVelocityFnToRight(quadInVelocity);
      expect(v(0)).toBeCloseTo(0);
    });

    it('returns 0 at t=1 (ease-out end, at rest)', () => {
      const v = mirrorVelocityFnToRight(quadInVelocity);
      // At t=1: inner = 2*(1-1) = 0, so velocity = quadInVelocity(0) = 0
      expect(v(1)).toBeCloseTo(0);
    });

    it('peaks at t=0.5 with velocity = fn(1) = 2', () => {
      const v = mirrorVelocityFnToRight(quadInVelocity);
      // At t=0.5 (midpoint): inner = 2*0.5 = 1, velocity = quadInVelocity(1) = 2
      expect(v(0.5)).toBeCloseTo(2);
    });

    it('is symmetric around t=0.5', () => {
      const v = mirrorVelocityFnToRight(quadInVelocity);
      // v(0.25) should equal v(0.75) by symmetry
      expect(v(0.25)).toBeCloseTo(v(0.75));
      expect(v(0.1)).toBeCloseTo(v(0.9));
      expect(v(0.33)).toBeCloseTo(v(0.67));
    });

    it('matches the analytical piecewise formula', () => {
      const v = mirrorVelocityFnToRight(quadInVelocity);
      // Left half: v(t) = quadInVelocity(2t) = 2*(2t) = 4t
      // Right half: v(t) = quadInVelocity(2*(1-t)) = 2*2*(1-t) = 4*(1-t)
      expect(v(0.25)).toBeCloseTo(4 * 0.25); // 1.0
      expect(v(0.4)).toBeCloseTo(4 * 0.4); // 1.6
      expect(v(0.75)).toBeCloseTo(4 * (1 - 0.75)); // 1.0
      expect(v(0.9)).toBeCloseTo(4 * (1 - 0.9)); // 0.4
    });
  });

  describe('cubic velocity', () => {
    it('is symmetric around t=0.5', () => {
      const v = mirrorVelocityFnToRight(cubicInVelocity);
      expect(v(0.25)).toBeCloseTo(v(0.75));
      expect(v(0.1)).toBeCloseTo(v(0.9));
    });

    it('peaks at t=0.5 with velocity = 3 (cubic end-velocity)', () => {
      const v = mirrorVelocityFnToRight(cubicInVelocity);
      // At t=0.5: inner = 1, v = cubicInVelocity(1) = 3*1*1 = 3
      expect(v(0.5)).toBeCloseTo(3);
    });
  });

  describe('consistency with numerical differentiation', () => {
    it('matches the numerical derivative of mirrorEasingFnToRight(quadIn)', () => {
      const analyticalV = mirrorVelocityFnToRight(quadInVelocity);
      const mirroredEasing = mirrorEasingFnToRight(quadIn);
      const numericalV = createVelocityFn(mirroredEasing);

      // Sample points away from the discontinuity at t=0.5
      for (const t of [0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9]) {
        expect(analyticalV(t)).toBeCloseTo(numericalV(t), 3);
      }
    });

    it('matches the numerical derivative of mirrorEasingFnToRight(cubicIn)', () => {
      const analyticalV = mirrorVelocityFnToRight(cubicInVelocity);
      const mirroredEasing = mirrorEasingFnToRight(cubicIn);
      const numericalV = createVelocityFn(mirroredEasing);

      for (const t of [0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9]) {
        expect(analyticalV(t)).toBeCloseTo(numericalV(t), 3);
      }
    });
  });
});
