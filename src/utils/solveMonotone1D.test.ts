import { describe, expect, it } from 'vitest';
import { solveMonotone1D } from './solveMonotone1D';

describe('solveMonotone1D', () => {
  it('finds the input where a monotone function hits the target', () => {
    // f(x) = x, target 0.4 → x ≈ 0.4
    const x = solveMonotone1D(v => v, 0.4, { hi: 1, tolerance: 0 });
    expect(x).toBeCloseTo(0.4, 6);
  });

  it('auto-expands the upper bracket past the initial guess', () => {
    // f(x) = x² ; solve x² = 16 → x = 4, which is beyond the default expandFrom of 1
    const x = solveMonotone1D(v => v * v, 16);
    expect(x).toBeCloseTo(4, 5);
  });

  it('respects a fixed upper bracket without expanding', () => {
    // target above f(hi): solution clamps toward hi
    const x = solveMonotone1D(v => v, 5, { hi: 1, tolerance: 0 });
    expect(x).toBeCloseTo(1, 6);
  });

  it('drives toward the lower bracket when the target is below f(lo)', () => {
    // target below f(0)=0 with a monotone increasing f → converges to lo
    const x = solveMonotone1D(v => v + 0.5, 0.1, { hi: 1, tolerance: 0 });
    expect(x).toBeCloseTo(0, 6);
  });

  it('stops expanding at maxExpand', () => {
    // unreachable target; hi doubles from 1 and halts once hi >= maxExpand
    const x = solveMonotone1D(v => v, 1e30, {
      maxExpand: 1024,
      tolerance: 0,
    });
    // hi halts at exactly 1024; bisection converges toward that ceiling
    expect(x).toBeCloseTo(1024, 0);
    expect(x).toBeLessThanOrEqual(1024);
  });
});
