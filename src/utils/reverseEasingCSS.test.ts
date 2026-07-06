import { describe, expect, it } from 'vitest';
import { reverseEasingCSS } from './reverseEasingCSS';

describe('reverseEasingCSS', () => {
  describe('step-start / step-end aliases', () => {
    it('swaps step-start and step-end', () => {
      expect(reverseEasingCSS('step-start')).toBe('step-end');
      expect(reverseEasingCSS('step-end')).toBe('step-start');
    });
  });

  describe('steps()', () => {
    it('steps(n, end) → steps(n, start)', () => {
      expect(reverseEasingCSS('steps(4, end)')).toBe('steps(4, start)');
    });

    it('steps(n, start) → steps(n, end)', () => {
      expect(reverseEasingCSS('steps(4, start)')).toBe('steps(4, end)');
    });

    it('steps(n) with no direction defaults to end, returns start', () => {
      expect(reverseEasingCSS('steps(4)')).toBe('steps(4, start)');
    });

    it('steps with jump-end → jump-start and vice versa', () => {
      expect(reverseEasingCSS('steps(4, jump-end)')).toBe('steps(4, start)');
      expect(reverseEasingCSS('steps(4, jump-start)')).toBe('steps(4, end)');
    });

    it('jump-none is its own reverse (geometrically symmetric)', () => {
      expect(reverseEasingCSS('steps(4, jump-none)')).toBe(
        'steps(4, jump-none)',
      );
    });

    it('jump-both is its own reverse (geometrically symmetric)', () => {
      expect(reverseEasingCSS('steps(4, jump-both)')).toBe(
        'steps(4, jump-both)',
      );
    });

    it('returns linear for unknown direction', () => {
      expect(reverseEasingCSS('steps(4, sideways)')).toBe('linear');
    });
  });

  describe('falls through to reverseEasingCSSWithoutSteps for non-step inputs', () => {
    it('handles ease-in', () => {
      expect(reverseEasingCSS('ease-in')).toBe('ease-out');
    });

    it('handles ease keyword', () => {
      expect(reverseEasingCSS('ease')).toBe('cubic-bezier(0.75, 0, 0.75, 0.9)');
    });

    it('handles cubic-bezier', () => {
      expect(reverseEasingCSS('cubic-bezier(0.42, 0, 1, 1)')).toBe(
        `cubic-bezier(0, 0, ${1 - 0.42}, 1)`,
      );
    });
  });
});
