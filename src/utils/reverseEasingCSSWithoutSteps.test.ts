import { describe, expect, it } from 'vitest';
import { reverseEasingCSSWithoutSteps } from './reverseEasingCSSWithoutSteps';

describe('reverseEasingCSSWithoutSteps', () => {
  describe('named keywords', () => {
    it('returns linear for linear', () => {
      expect(reverseEasingCSSWithoutSteps('linear')).toBe('linear');
    });

    it('swaps ease-in and ease-out', () => {
      expect(reverseEasingCSSWithoutSteps('ease-in')).toBe('ease-out');
      expect(reverseEasingCSSWithoutSteps('ease-out')).toBe('ease-in');
    });

    it('returns ease-in-out for ease-in-out', () => {
      expect(reverseEasingCSSWithoutSteps('ease-in-out')).toBe('ease-in-out');
    });

    it('converts ease to its cubic-bezier reverse', () => {
      expect(reverseEasingCSSWithoutSteps('ease')).toBe(
        'cubic-bezier(0.75, 0, 0.75, 0.9)',
      );
    });

    it('is case-insensitive', () => {
      expect(reverseEasingCSSWithoutSteps('Ease-In')).toBe('ease-out');
      expect(reverseEasingCSSWithoutSteps('LINEAR')).toBe('linear');
    });
  });

  describe('cubic-bezier()', () => {
    it('applies the reversal formula: cubic-bezier(1-x2, 1-y2, 1-x1, 1-y1)', () => {
      // ease-in = cubic-bezier(0.42, 0, 1, 1) → reverse = ease-out = cubic-bezier(0, 0, 0.58, 1)
      expect(reverseEasingCSSWithoutSteps('cubic-bezier(0.42, 0, 1, 1)')).toBe(
        `cubic-bezier(0, 0, ${1 - 0.42}, 1)`,
      );
    });

    it('reverse of ease-out equals ease-in', () => {
      // ease-out = cubic-bezier(0, 0, 0.58, 1) → reverse = cubic-bezier(0.42, 0, 1, 1) = ease-in
      expect(reverseEasingCSSWithoutSteps('cubic-bezier(0, 0, 0.58, 1)')).toBe(
        `cubic-bezier(${1 - 0.58}, 0, 1, 1)`,
      );
    });

    it('double-reversal returns the original cubic-bezier', () => {
      // Note: double-reversal accumulates floating-point noise, so we check
      // structural equivalence rather than exact string equality
      const result = reverseEasingCSSWithoutSteps(
        reverseEasingCSSWithoutSteps('cubic-bezier(0.25, 0.1, 0.75, 0.9)'),
      );
      const nums = result
        .match(/cubic-bezier\(([^)]+)\)/)![1]
        .split(',')
        .map(Number);
      expect(nums[0]).toBeCloseTo(0.25, 10);
      expect(nums[1]).toBeCloseTo(0.1, 10);
      expect(nums[2]).toBeCloseTo(0.75, 10);
      expect(nums[3]).toBeCloseTo(0.9, 10);
    });

    it('accepts extra internal whitespace', () => {
      expect(
        reverseEasingCSSWithoutSteps('cubic-bezier(  0.42,  0,  1,  1  )'),
      ).toBe(`cubic-bezier(0, 0, ${1 - 0.42}, 1)`);
    });

    it('handles y-coordinates outside [0, 1] (overshoot/undershoot)', () => {
      // CSS allows y outside [0, 1]; reversal must preserve this correctly
      // cubic-bezier(0.2, -0.5, 0.8, 1.5) → cubic-bezier(1-0.8, 1-1.5, 1-0.2, 1-(-0.5))
      //                                     = cubic-bezier(0.2, -0.5, 0.8, 1.5)
      // This particular bezier is self-reversing (symmetric about (0.5, 0.5))
      const result = reverseEasingCSSWithoutSteps(
        'cubic-bezier(0.2, -0.5, 0.8, 1.5)',
      );
      const nums = result
        .match(/cubic-bezier\(([^)]+)\)/)![1]
        .split(',')
        .map(Number);
      expect(nums[0]).toBeCloseTo(0.2, 10);
      expect(nums[1]).toBeCloseTo(-0.5, 10);
      expect(nums[2]).toBeCloseTo(0.8, 10);
      expect(nums[3]).toBeCloseTo(1.5, 10);
    });

    it('ease-in-out is its own reverse', () => {
      // ease-in-out = cubic-bezier(0.42, 0, 0.58, 1) — symmetric, so reversal is identity
      const result = reverseEasingCSSWithoutSteps(
        'cubic-bezier(0.42, 0, 0.58, 1)',
      );
      const nums = result
        .match(/cubic-bezier\(([^)]+)\)/)![1]
        .split(',')
        .map(Number);
      expect(nums[0]).toBeCloseTo(0.42, 10);
      expect(nums[1]).toBeCloseTo(0, 10);
      expect(nums[2]).toBeCloseTo(0.58, 10);
      expect(nums[3]).toBeCloseTo(1, 10);
    });
  });

  describe('linear(...)', () => {
    it('reverses a steep-start curve to a flat-start curve', () => {
      // linear(0, 0.75 25%, 1): steep rise in first 25%, then gradual to 1
      // reversed(t) = 1 - f(1-t): gradual for first 75%, then steep
      // → value 0.25 at position 75%
      expect(reverseEasingCSSWithoutSteps('linear(0, 0.75 25%, 1)')).toBe(
        'linear(0, 0.25 75%, 1)',
      );
    });

    it('double-reversal of linear() returns an equivalent encoding', () => {
      // Reversing twice should reproduce the original curve
      expect(
        reverseEasingCSSWithoutSteps(
          reverseEasingCSSWithoutSteps('linear(0, 0.75 25%, 1)'),
        ),
      ).toBe('linear(0, 0.75 25%, 1)');
    });

    it('reverses a linear() with implicit positions correctly', () => {
      // linear(0, 0.1, 0.25, 1): implicit positions at 0%, 33.3%, 66.6%, 100%
      // After reversal: values flip (1-v) and array reverses
      // New values: [1-1, 1-0.25, 1-0.1, 1-0] = [0, 0.75, 0.9, 1]
      expect(reverseEasingCSSWithoutSteps('linear(0, 0.1, 0.25, 1)')).toBe(
        'linear(0, 0.75, 0.9, 1)',
      );
    });

    it('reverses a linear() with two-position (hold) stops', () => {
      // linear(0, 0.5 10% 30%, 1): value 0.5 held from 10% to 30%
      // reversed: value 0.5 held from (100-30)% to (100-10)% = 70% to 90%
      expect(reverseEasingCSSWithoutSteps('linear(0, 0.5 10% 30%, 1)')).toBe(
        'linear(0, 0.5 70% 90%, 1)',
      );
    });
  });

  describe('unrecognized input', () => {
    it('returns linear for unrecognized CSS easing strings', () => {
      expect(reverseEasingCSSWithoutSteps('bounce')).toBe('linear');
      expect(reverseEasingCSSWithoutSteps('not-a-valid-easing')).toBe('linear');
    });
  });
});
