import { describe, expect, it } from 'vitest';
import { smoothstep } from './smoothstep';

describe('smoothstep', () => {
  it('endpoints: f(0)=0, f(1)=1', () => {
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
  });

  it('midpoint: f(0.5)=0.5', () => {
    expect(smoothstep(0.5)).toBe(0.5);
  });

  it('is monotonically increasing', () => {
    let prev = smoothstep(0);
    for (let t = 0.01; t <= 1; t += 0.01) {
      const current = smoothstep(t);
      expect(current).toBeGreaterThanOrEqual(prev);
      prev = current;
    }
  });

  it('is symmetric: f(t) + f(1-t) = 1', () => {
    for (let t = 0; t <= 0.5; t += 0.05) {
      expect(smoothstep(t) + smoothstep(1 - t)).toBeCloseTo(1);
    }
  });

  it('known values: 3t² − 2t³', () => {
    expect(smoothstep(0.25)).toBeCloseTo(3 * 0.25 ** 2 - 2 * 0.25 ** 3);
    expect(smoothstep(0.75)).toBeCloseTo(3 * 0.75 ** 2 - 2 * 0.75 ** 3);
  });
});
