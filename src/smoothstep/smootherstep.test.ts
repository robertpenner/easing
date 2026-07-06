import { describe, expect, it } from 'vitest';
import { smootherstep } from './smootherstep';

describe('smootherstep', () => {
  it('endpoints: f(0)=0, f(1)=1', () => {
    expect(smootherstep(0)).toBe(0);
    expect(smootherstep(1)).toBe(1);
  });

  it('midpoint: f(0.5)=0.5', () => {
    expect(smootherstep(0.5)).toBe(0.5);
  });

  it('is monotonically increasing', () => {
    let prev = smootherstep(0);
    for (let t = 0.01; t <= 1; t += 0.01) {
      const current = smootherstep(t);
      expect(current).toBeGreaterThanOrEqual(prev);
      prev = current;
    }
  });

  it('is symmetric: f(t) + f(1-t) = 1', () => {
    for (let t = 0; t <= 0.5; t += 0.05) {
      expect(smootherstep(t) + smootherstep(1 - t)).toBeCloseTo(1);
    }
  });

  it('known values: 6t⁵ − 15t⁴ + 10t³', () => {
    expect(smootherstep(0.25)).toBeCloseTo(
      6 * 0.25 ** 5 - 15 * 0.25 ** 4 + 10 * 0.25 ** 3,
    );
    expect(smootherstep(0.75)).toBeCloseTo(
      6 * 0.75 ** 5 - 15 * 0.75 ** 4 + 10 * 0.75 ** 3,
    );
  });
});
