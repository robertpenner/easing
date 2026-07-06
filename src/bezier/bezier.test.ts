import { describe, expect, it } from 'vitest';
import { bezier, bezierEasing } from './index';

describe('bezier', () => {
  it('matches bezierEasing for the same control points', () => {
    const ref = bezierEasing(0.25, 0.1, 0.25, 1);
    const fn = bezier({ x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 });

    for (const t of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
      expect(fn(t)).toBeCloseTo(ref(t), 6);
    }
  });

  it('returns a function', () => {
    expect(typeof bezier({ x1: 0.42, y1: 0, x2: 0.58, y2: 1 })).toBe(
      'function',
    );
  });

  it('evaluates CSS ease-in-out correctly', () => {
    const ref = bezierEasing(0.42, 0, 0.58, 1);
    const fn = bezier({ x1: 0.42, y1: 0, x2: 0.58, y2: 1 });
    for (const t of [0.25, 0.5, 0.75]) {
      expect(fn(t)).toBeCloseTo(ref(t), 6);
    }
  });

  it('passes through t=0 and t=1', () => {
    const fn = bezier({ x1: 0.3, y1: 0.7, x2: 0.7, y2: 0.3 });
    expect(fn(0)).toBeCloseTo(0, 6);
    expect(fn(1)).toBeCloseTo(1, 6);
  });
});
