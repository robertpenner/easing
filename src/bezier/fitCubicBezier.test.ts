import bezierEasing from '@penner/fast-bezier-easing';
import { describe, expect, it } from 'vitest';
import { back, power } from '../index';
import { fitCubicBezier } from './fitCubicBezier';

/**
 * Measure maximum absolute error between two easing functions over [0, 1].
 */
function maxError(
  fn1: (t: number) => number,
  fn2: (t: number) => number,
  samples = 200,
): number {
  let max = 0;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const err = Math.abs(fn1(t) - fn2(t));
    if (err > max) max = err;
  }
  return max;
}

describe('fitCubicBezier', () => {
  describe('power ease-in', () => {
    it('fits quadratic (t^2) with max error < 1%', () => {
      const target = power({ power: 2 }).in;
      const { x1, y1, x2, y2 } = fitCubicBezier(target);
      const fitted = bezierEasing(x1, y1, x2, y2);
      expect(maxError(target, fitted)).toBeLessThan(0.01);
    });

    it('fits cubic (t^3) with max error < 1%', () => {
      const target = power({ power: 3 }).in;
      const { x1, y1, x2, y2 } = fitCubicBezier(target);
      const fitted = bezierEasing(x1, y1, x2, y2);
      expect(maxError(target, fitted)).toBeLessThan(0.01);
    });

    it('fits quartic (t^4) with max error < 2%', () => {
      const target = power({ power: 4 }).in;
      const { x1, y1, x2, y2 } = fitCubicBezier(target);
      const fitted = bezierEasing(x1, y1, x2, y2);
      expect(maxError(target, fitted)).toBeLessThan(0.02);
    });

    it('fits quintic (t^5) with max error < 3%', () => {
      const target = power({ power: 5 }).in;
      const { x1, y1, x2, y2 } = fitCubicBezier(target);
      const fitted = bezierEasing(x1, y1, x2, y2);
      expect(maxError(target, fitted)).toBeLessThan(0.03);
    });
  });

  describe('power ease-out (via symmetry)', () => {
    it('fits quadratic ease-out with max error < 1%', () => {
      const target = power({ power: 2 }).out;
      const { x1, y1, x2, y2 } = fitCubicBezier(target);
      const fitted = bezierEasing(x1, y1, x2, y2);
      expect(maxError(target, fitted)).toBeLessThan(0.01);
    });
  });

  describe('back ease-in', () => {
    it('fits 10% overshoot with max error < 2%', () => {
      const target = back({ overshoot: 0.1 }).in;
      const { x1, y1, x2, y2 } = fitCubicBezier(target);
      const fitted = bezierEasing(x1, y1, x2, y2);
      expect(maxError(target, fitted)).toBeLessThan(0.02);
    });

    it('fits 20% overshoot with max error < 3%', () => {
      const target = back({ overshoot: 0.2 }).in;
      const { x1, y1, x2, y2 } = fitCubicBezier(target);
      const fitted = bezierEasing(x1, y1, x2, y2);
      expect(maxError(target, fitted)).toBeLessThan(0.03);
    });

    it('produces negative y1 for back ease-in with overshoot', () => {
      const target = back({ overshoot: 0.15 }).in;
      const { y1 } = fitCubicBezier(target);
      // Back ease-in overshoots below 0, so y1 should be negative
      expect(y1).toBeLessThan(0);
    });
  });

  describe('back ease-out', () => {
    it('fits 10% overshoot with max error < 2%', () => {
      const target = back({ overshoot: 0.1 }).out;
      const { x1, y1, x2, y2 } = fitCubicBezier(target);
      const fitted = bezierEasing(x1, y1, x2, y2);
      expect(maxError(target, fitted)).toBeLessThan(0.02);
    });

    it('produces y2 > 1 for back ease-out with overshoot', () => {
      const target = back({ overshoot: 0.15 }).out;
      const { y2 } = fitCubicBezier(target);
      expect(y2).toBeGreaterThan(1);
    });
  });

  describe('control point constraints', () => {
    it('keeps x1 in [0, 1]', () => {
      const target = power({ power: 3 }).in;
      const { x1 } = fitCubicBezier(target);
      expect(x1).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThanOrEqual(1);
    });

    it('keeps x2 in [0, 1]', () => {
      const target = power({ power: 3 }).in;
      const { x2 } = fitCubicBezier(target);
      expect(x2).toBeGreaterThanOrEqual(0);
      expect(x2).toBeLessThanOrEqual(1);
    });
  });

  describe('linear', () => {
    it('fits identity with near-zero error', () => {
      const target = (t: number) => t;
      const { x1, y1, x2, y2 } = fitCubicBezier(target);
      const fitted = bezierEasing(x1, y1, x2, y2);
      expect(maxError(target, fitted)).toBeLessThan(0.001);
    });
  });
});
