import { describe, expect, it } from 'vitest';
import type { EasingFn } from '../types';
import { progressWave } from './progressWave';

const quadIn: EasingFn = (t: number) => t * t;

describe('progressWave', () => {
  describe('spread = 0 (uniform cross-fade)', () => {
    it('should equal globalProgress for all t values', () => {
      expect(progressWave(0, 0.5, 0)).toBeCloseTo(0.5);
      expect(progressWave(0.5, 0.5, 0)).toBeCloseTo(0.5);
      expect(progressWave(1, 0.5, 0)).toBeCloseTo(0.5);
    });

    it('should return 0 at globalProgress 0', () => {
      expect(progressWave(0, 0, 0)).toBeCloseTo(0);
      expect(progressWave(1, 0, 0)).toBeCloseTo(0);
    });

    it('should return 1 at globalProgress 1', () => {
      expect(progressWave(0, 1, 0)).toBeCloseTo(1);
      expect(progressWave(1, 1, 0)).toBeCloseTo(1);
    });
  });

  describe('left-to-right wave (default waveFn)', () => {
    it('left edge should lead right edge', () => {
      const spread = 0.5;
      const globalProgress = 0.5;
      const left = progressWave(0, globalProgress, spread);
      const right = progressWave(1, globalProgress, spread);
      expect(left).toBeGreaterThan(right);
    });

    it('left edge should complete before right edge starts (spread = 0.5)', () => {
      // At globalProgress = 0.5, left edge (t=0) should be fully done
      expect(progressWave(0, 0.5, 0.5)).toBeCloseTo(1);
      // At globalProgress = 0.5, right edge (t=1) should just be starting
      expect(progressWave(1, 0.5, 0.5)).toBeCloseTo(0);
    });

    it('should clamp to [0, 1]', () => {
      // Right edge at the very start should be 0, not negative
      expect(progressWave(1, 0, 0.5)).toBeCloseTo(0);
      // Left edge at the end should be 1, not greater
      expect(progressWave(0, 1, 0.5)).toBeCloseTo(1);
    });
  });

  describe('right-to-left wave', () => {
    const rtl: EasingFn = (t: number) => 1 - t;

    it('right edge should lead left edge', () => {
      const spread = 0.5;
      const globalProgress = 0.5;
      const left = progressWave(0, globalProgress, spread, undefined, rtl);
      const right = progressWave(1, globalProgress, spread, undefined, rtl);
      expect(right).toBeGreaterThan(left);
    });
  });

  describe('localEasing', () => {
    it('should apply easing to the local progress', () => {
      // With quadIn localEasing and spread=0, localProgress is just
      // quadIn(globalProgress)
      expect(progressWave(0.5, 0.5, 0, quadIn)).toBeCloseTo(0.25);
      expect(progressWave(0.5, 0.75, 0, quadIn)).toBeCloseTo(0.5625);
    });

    it('should not affect endpoints', () => {
      // localEasing(0) = 0 and localEasing(1) = 1 for well-behaved easings
      expect(progressWave(0, 0, 0.5, quadIn)).toBeCloseTo(0);
      expect(progressWave(0, 1, 0.5, quadIn)).toBeCloseTo(1);
    });
  });

  describe('monotonicity', () => {
    it('should be monotonically non-decreasing in globalProgress for fixed t', () => {
      const spread = 0.6;
      let prev = 0;
      for (let gp = 0; gp <= 1; gp += 0.05) {
        const val = progressWave(0.3, gp, spread);
        expect(val).toBeGreaterThanOrEqual(prev - 1e-10);
        prev = val;
      }
    });

    it('should be monotonically non-increasing in t for fixed globalProgress (ltr)', () => {
      const spread = 0.6;
      const gp = 0.5;
      let prev = 1;
      for (let t = 0; t <= 1; t += 0.05) {
        const val = progressWave(t, gp, spread);
        expect(val).toBeLessThanOrEqual(prev + 1e-10);
        prev = val;
      }
    });
  });
});
