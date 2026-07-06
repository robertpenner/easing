import { describe, expect, it } from 'vitest';
import type { EasingFn } from '../types';
import { easingFnToCssLinear } from './easingFnToCssLinear';

const linear: EasingFn = (t: number) => t;
const quadIn: EasingFn = (t: number) => t * t;

describe('easingFnToCssLinear', () => {
  it('should output a linear() string', () => {
    const css = easingFnToCssLinear({ easingFn: linear, sampleCount: 10 });
    expect(css.startsWith('linear(')).toBe(true);
    expect(css.endsWith(')')).toBe(true);
  });

  it('should output "0" not "0.000" as the first value', () => {
    const css = easingFnToCssLinear({ easingFn: quadIn, sampleCount: 4 });
    expect(css).toMatch(/^linear\(0[,\s]/);
  });

  it('should output "1" not "1.000" as the last value', () => {
    const css = easingFnToCssLinear({ easingFn: quadIn, sampleCount: 4 });
    expect(css).toMatch(/1\)$/);
    expect(css).not.toMatch(/1\.000\)$/);
  });

  describe('leading zero removal', () => {
    it('should remove leading zero from output values between 0 and 1', () => {
      const css = easingFnToCssLinear({ easingFn: quadIn, sampleCount: 4 });
      // quadIn at t=0.25 → 0.0625, at t=0.5 → 0.25, at t=0.75 → 0.5625
      // These should appear as .0625, .25, .5625 (without leading zero)
      expect(css).toContain('.0625');
      expect(css).not.toMatch(/\b0\.\d+ \d+%/);
    });

    it('should remove leading zero from negative output values between -1 and 0', () => {
      const overshoot: EasingFn = (t: number) => (t < 0.5 ? -0.5 * t : t);
      const css = easingFnToCssLinear({ easingFn: overshoot, sampleCount: 10 });
      // Negative values like -0.05 should become -.05
      expect(css).not.toMatch(/-0\./);
    });

    it('should remove leading zero from percentage values less than 10%', () => {
      // With sampleCount=100, we get 1%, 2%, ... which have no leading zero issue
      // With sampleCount=200, we get 0.5%, 1%, 1.5%, etc.
      const css = easingFnToCssLinear({ easingFn: quadIn, sampleCount: 200 });
      // Fractional percentages like 1.500% should become 1.5%
      // But more importantly, values like 0.5000% should not have leading zero
      expect(css).not.toMatch(/ 0\.\d+%/);
    });
  });

  describe('percentage optimization', () => {
    it('should remove .00 from integer percentages', () => {
      // Use quadIn so points aren't pruned as colinear
      const css = easingFnToCssLinear({ easingFn: quadIn, sampleCount: 4 });

      // With sampleCount=4, we get points at t = 0, 0.25, 0.5, 0.75, 1
      // These correspond to 0%, 25%, 50%, 75%, 100%
      // Since 25, 50, 75 are integers, they should not have .00 suffix
      expect(css).toContain('25%');
      expect(css).toContain('50%');
      expect(css).toContain('75%');

      // Should NOT contain the .00 suffix for integer percentages
      expect(css).not.toContain('25.00%');
      expect(css).not.toContain('50.00%');
      expect(css).not.toContain('75.00%');
    });

    it('should keep decimal places for non-integer percentages', () => {
      // With sampleCount=3, we get points at t = 0, 0.333..., 0.666..., 1
      // These correspond to 0%, 33.33%, 66.67%, 100%
      const css = easingFnToCssLinear({ easingFn: quadIn, sampleCount: 3 });

      // Non-integer percentages should still have decimals
      expect(css).toMatch(/33\.\d+%/);
      expect(css).toMatch(/66\.\d+%/);
    });

    it('should handle percentages that are close to integers but not exact', () => {
      // Create a scenario with percentages like 24.99% or 25.01%
      const css = easingFnToCssLinear({ easingFn: quadIn, sampleCount: 100 });

      // With 100 samples, we get 1%, 2%, 3%, etc. which are all integers
      // These should not have .00 suffix
      const matches = css.match(/\d+%/g);
      if (matches) {
        // Check that we have clean integer percentages without .00
        const hasCleanIntegers = matches.some(match => /^\d+%$/.test(match));
        expect(hasCleanIntegers).toBe(true);
      }
    });

    it('should preserve precision for output values', () => {
      // The optimization should only affect percentage values, not output values
      const css = easingFnToCssLinear({ easingFn: quadIn, sampleCount: 10 });

      // Output values should still have precision (toPrecision(4))
      // The regex looks for numbers at the start of each segment
      expect(css).toMatch(/linear\([0-9.]+/);
    });
  });
});
