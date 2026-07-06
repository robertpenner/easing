import { describe, expect, it } from 'vitest';
import { smootheststep } from './smootheststep';

describe('smootheststep', () => {
  it('endpoints: f(0)=0, f(1)=1', () => {
    expect(smootheststep(0)).toBe(0);
    expect(smootheststep(1)).toBe(1);
  });

  it('midpoint: f(0.5)=0.5', () => {
    expect(smootheststep(0.5)).toBe(0.5);
  });

  it('is monotonically increasing', () => {
    let prev = smootheststep(0);
    for (let t = 0.01; t <= 1; t += 0.01) {
      const current = smootheststep(t);
      expect(current).toBeGreaterThanOrEqual(prev);
      prev = current;
    }
  });

  it('is symmetric: f(t) + f(1-t) = 1', () => {
    for (let t = 0; t <= 0.5; t += 0.05) {
      expect(smootheststep(t) + smootheststep(1 - t)).toBeCloseTo(1);
    }
  });

  it('known values: 35t⁴ − 84t⁵ + 70t⁶ − 20t⁷', () => {
    expect(smootheststep(0.25)).toBeCloseTo(
      35 * 0.25 ** 4 - 84 * 0.25 ** 5 + 70 * 0.25 ** 6 - 20 * 0.25 ** 7,
    );
    expect(smootheststep(0.75)).toBeCloseTo(
      35 * 0.75 ** 4 - 84 * 0.75 ** 5 + 70 * 0.75 ** 6 - 20 * 0.75 ** 7,
    );
  });

  it('has zero 1st derivative at t=0 and t=1', () => {
    const h = 1e-8;
    const d0 = (smootheststep(h) - smootheststep(0)) / h;
    const d1 = (smootheststep(1) - smootheststep(1 - h)) / h;
    expect(Math.abs(d0)).toBeLessThan(1e-4);
    expect(Math.abs(d1)).toBeLessThan(1e-4);
  });

  it('has zero 2nd derivative at t=0 and t=1', () => {
    const h = 1e-5;
    const dd0 =
      (smootheststep(2 * h) - 2 * smootheststep(h) + smootheststep(0)) /
      (h * h);
    const dd1 =
      (smootheststep(1) - 2 * smootheststep(1 - h) + smootheststep(1 - 2 * h)) /
      (h * h);
    expect(Math.abs(dd0)).toBeLessThan(1e-2);
    expect(Math.abs(dd1)).toBeLessThan(1e-2);
  });

  it('has zero 3rd derivative at t=0 and t=1', () => {
    const h = 1e-4;
    // Forward finite difference for 3rd derivative at t=0
    const ddd0 =
      (smootheststep(3 * h) -
        3 * smootheststep(2 * h) +
        3 * smootheststep(h) -
        smootheststep(0)) /
      h ** 3;
    // Backward finite difference for 3rd derivative at t=1
    const ddd1 =
      (smootheststep(1) -
        3 * smootheststep(1 - h) +
        3 * smootheststep(1 - 2 * h) -
        smootheststep(1 - 3 * h)) /
      h ** 3;
    expect(Math.abs(ddd0)).toBeLessThan(1);
    expect(Math.abs(ddd1)).toBeLessThan(1);
  });
});
