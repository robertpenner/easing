import { describe, expect, it, vi } from 'vitest';
import { easingKit } from './easingKit';
import type { EasingFn, VelocityFn } from './types';

/** Simple quadratic easing for testing */
const quadratic: EasingFn = u => u * u;

describe('easingKit', () => {
  it('is callable directly', () => {
    const result = easingKit({
      easingFn: quadratic,
      meta: { factory: 'test', factoryArgs: [] },
    });

    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      expect(result(t)).toBe(quadratic(t));
    });
  });

  it('easingFn is a self-reference to the kit', () => {
    const result = easingKit({
      easingFn: quadratic,
      meta: { factory: 'test', factoryArgs: [] },
    });

    expect(result.easingFn).toBe(result);
    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      expect(result.easingFn(t)).toBe(quadratic(t));
    });
  });

  it('stores meta', () => {
    const meta = { factory: 'power', factoryArgs: [2] };
    const result = easingKit({ easingFn: quadratic, meta });

    expect(result.meta).toBe(meta);
  });

  describe('easing', () => {
    it('is a CSS linear() string', () => {
      const result = easingKit({ easingFn: quadratic });

      expect(typeof result.easing).toBe('string');
      expect(result.easing).toContain('linear(');
    });

    it('caches the result across accesses', () => {
      const result = easingKit({ easingFn: quadratic });

      expect(result.easing).toBe(result.easing);
    });

    it('is not computed until first accessed', () => {
      let computeCount = 0;
      const counting: EasingFn = u => {
        computeCount++;
        return u * u;
      };
      easingKit({ easingFn: counting });

      expect(computeCount).toBe(0);
    });
  });

  describe('toString', () => {
    it('returns the easing CSS string', () => {
      const result = easingKit({ easingFn: quadratic });

      expect(result.toString()).toBe(result.easing);
    });

    it('is bound (works without this context)', () => {
      const result = easingKit({ easingFn: quadratic });
      const { toString } = result;

      expect(toString()).toBe(result.easing);
    });

    it('auto-stringifies in a template string', () => {
      const result = easingKit({ easingFn: quadratic });

      expect(`${result}`).toBe(result.easing);
    });
  });

  describe('velocityFn', () => {
    it('returns numerical derivative of easingFn', () => {
      // For u^2, derivative is 2u
      const result = easingKit({ easingFn: quadratic });

      expect(result.velocityFn(0)).toBeCloseTo(0, 4);
      expect(result.velocityFn(0.5)).toBeCloseTo(1.0, 4);
      expect(result.velocityFn(1)).toBeCloseTo(2.0, 4);
    });

    it('uses custom velocityFn when provided', () => {
      const analyticalVelocity: VelocityFn = t => 2 * t;
      const result = easingKit({
        easingFn: quadratic,
        velocityFn: analyticalVelocity,
      });

      expect(result.velocityFn).toBe(analyticalVelocity);
      expect(result.velocityFn(0)).toBe(0);
      expect(result.velocityFn(0.5)).toBe(1);
      expect(result.velocityFn(1)).toBe(2);
    });

    it('falls back to numerical derivative when velocityFn not provided', () => {
      const result = easingKit({ easingFn: quadratic });

      // Should still work via numerical approximation
      expect(result.velocityFn(0.5)).toBeCloseTo(1.0, 4);
    });

    it('caches the result across accesses', () => {
      const result = easingKit({ easingFn: quadratic });

      expect(result.velocityFn).toBe(result.velocityFn);
    });

    it('is not computed until first accessed when no custom velocityFn', () => {
      const compute = vi.fn((u: number) => u * u);
      const result = easingKit({ easingFn: compute as EasingFn });

      expect(compute).not.toHaveBeenCalled();

      result.velocityFn(0.5);
      expect(compute).toHaveBeenCalled();
    });

    it('is eagerly available when custom velocityFn is provided', () => {
      const analyticalVelocity: VelocityFn = t => 2 * t;
      const compute = vi.fn((u: number) => u * u);
      const result = easingKit({
        easingFn: compute as EasingFn,
        velocityFn: analyticalVelocity,
      });

      // The easingFn should not be called just to get velocityFn
      expect(compute).not.toHaveBeenCalled();
      expect(result.velocityFn(0.5)).toBe(1);
      expect(compute).not.toHaveBeenCalled();
    });
  });
});
