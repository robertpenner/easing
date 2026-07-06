import { describe, expect, it } from 'vitest';
import { createVelocityFn } from './createVelocityFn';

describe('createVelocityFn', () => {
  it('returns a function', () => {
    const vFn = createVelocityFn(u => u);
    expect(typeof vFn).toBe('function');
  });

  it('computes derivative of linear (constant velocity = 1)', () => {
    const vFn = createVelocityFn(u => u);

    expect(vFn(0)).toBeCloseTo(1, 4);
    expect(vFn(0.5)).toBeCloseTo(1, 4);
    expect(vFn(1)).toBeCloseTo(1, 4);
  });

  it('computes derivative of u^2 (velocity = 2u)', () => {
    const vFn = createVelocityFn(u => u * u);

    expect(vFn(0)).toBeCloseTo(0, 4);
    expect(vFn(0.25)).toBeCloseTo(0.5, 4);
    expect(vFn(0.5)).toBeCloseTo(1.0, 4);
    expect(vFn(1)).toBeCloseTo(2.0, 4);
  });

  it('computes derivative of u^3 (velocity = 3u^2)', () => {
    const vFn = createVelocityFn(u => u * u * u);

    expect(vFn(0)).toBeCloseTo(0, 3);
    expect(vFn(0.5)).toBeCloseTo(0.75, 4);
    expect(vFn(1)).toBeCloseTo(3.0, 4);
  });

  it('accepts a custom step size', () => {
    const vFn = createVelocityFn(u => u * u, { step: 1e-4 });

    expect(vFn(0.5)).toBeCloseTo(1.0, 3);
    expect(vFn(1)).toBeCloseTo(2.0, 3);
  });

  it('accepts a custom boundary sample distance', () => {
    // With boundary sampling, velocity at 0 and 1 is sampled from a nearby interior point
    const vFn = createVelocityFn(u => u * u, { boundarySample: 0.001 });

    // At u=0, samples velocity at u=0.001 instead → ~0.002
    expect(vFn(0)).toBeCloseTo(0.002, 3);
    // At u=1, samples velocity at u=0.999 instead → ~1.998
    expect(vFn(1)).toBeCloseTo(1.998, 3);
  });

  it('uses central difference in the interior', () => {
    // For a symmetric function, central difference should be very accurate
    const vFn = createVelocityFn(u => Math.sin(u * Math.PI));

    // Derivative of sin(πu) = π·cos(πu)
    expect(vFn(0.25)).toBeCloseTo(Math.PI * Math.cos(0.25 * Math.PI), 4);
    expect(vFn(0.5)).toBeCloseTo(0, 4); // cos(π/2) = 0
  });
});
