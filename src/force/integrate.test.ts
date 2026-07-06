import { describe, expect, it } from 'vitest';
import { integrate, tableToEasing } from './integrate';

describe('integrate (RK4)', () => {
  it('keeps an object at rest under zero force', () => {
    const positions = integrate(() => 0, 100);
    for (const x of positions) expect(x).toBeCloseTo(0, 12);
  });

  it('reproduces x(t) = 1/2 a t^2 under constant acceleration', () => {
    const a = 2;
    const positions = integrate(() => a, 1000);
    // RK4 is exact for polynomials up to degree 4, so x(1) = 0.5*a*1^2 = 1.
    expect(positions[positions.length - 1]).toBeCloseTo(0.5 * a, 9);
    expect(positions[500]).toBeCloseTo(0.5 * a * 0.5 * 0.5, 9);
  });

  it('matches the analytic solution of a pure drag ODE (v dot = -gamma v) is trivial at rest', () => {
    // Starting from rest with only drag, the object never moves.
    const positions = integrate(({ velocity }) => -3 * velocity, 200);
    for (const x of positions) expect(x).toBeCloseTo(0, 12);
  });

  it('returns sampleCount + 1 entries', () => {
    expect(integrate(() => 1, 64).length).toBe(65);
  });
});

describe('tableToEasing', () => {
  it('normalizes so f(0) = 0 and f(1) = 1', () => {
    const positions = integrate(() => 2, 256);
    const easing = tableToEasing(positions);
    expect(easing(0)).toBe(0);
    expect(easing(1)).toBe(1);
  });

  it('falls back to linear when the object never moves', () => {
    const positions = integrate(() => 0, 16);
    const easing = tableToEasing(positions);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      expect(easing(t)).toBeCloseTo(t, 12);
    }
  });

  it('linearly interpolates between table samples', () => {
    // Constant velocity field via constant acceleration gives a known curve;
    // interpolated value at a midpoint index lies between its neighbors.
    const positions = integrate(() => 2, 4);
    const easing = tableToEasing(positions);
    const mid = easing(0.375); // between indices 1 and 2 of a 4-sample table
    expect(mid).toBeGreaterThan(easing(0.25));
    expect(mid).toBeLessThan(easing(0.5));
  });
});
