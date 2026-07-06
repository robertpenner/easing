import { describe, expect, it } from 'vitest';
import { softsignClamp } from './softsignClamp';

describe('softsignClamp', () => {
  it('returns 0 for input 0', () => {
    expect(softsignClamp(0)).toBe(0);
  });

  it('returns positive values for positive input', () => {
    expect(softsignClamp(1)).toBeGreaterThan(0);
    expect(softsignClamp(10)).toBeGreaterThan(0);
  });

  it('returns negative values for negative input', () => {
    expect(softsignClamp(-1)).toBeLessThan(0);
    expect(softsignClamp(-10)).toBeLessThan(0);
  });

  it('output is always strictly within (-1, 1)', () => {
    for (const v of [-1000, -10, -1, 0, 1, 10, 1000]) {
      const result = softsignClamp(v);
      expect(result).toBeGreaterThan(-1);
      expect(result).toBeLessThan(1);
    }
  });

  it('is antisymmetric: softsignClamp(-v) === -softsignClamp(v)', () => {
    for (const v of [0.5, 1, 2, 5, 100]) {
      expect(softsignClamp(-v)).toBeCloseTo(-softsignClamp(v), 10);
    }
  });

  it('k=1: softsignClamp(1) = 0.5', () => {
    expect(softsignClamp(1, 1)).toBeCloseTo(0.5, 10);
  });

  it('k=1: softsignClamp(2) ≈ 0.667', () => {
    expect(softsignClamp(2, 1)).toBeCloseTo(2 / 3, 5);
  });

  it('larger k saturates faster', () => {
    expect(softsignClamp(1, 2)).toBeGreaterThan(softsignClamp(1, 1));
  });

  it('k=0.2: softsignClamp(2) ≈ 0.286', () => {
    expect(softsignClamp(2, 0.2)).toBeCloseTo(0.4 / 1.4, 5);
  });

  it('approaches 1 for very large positive input', () => {
    expect(softsignClamp(1e9)).toBeCloseTo(1, 6);
  });

  it('approaches -1 for very large negative input', () => {
    expect(softsignClamp(-1e9)).toBeCloseTo(-1, 6);
  });
});
