import { describe, expect, it } from 'vitest';
import { asinhNormalize, softsignNormalize } from './velocityNormalize';

describe('softsignNormalize', () => {
  it('maps charVel to softsign(1) ≈ 0.5', () => {
    const norm = softsignNormalize(100);
    expect(norm(100)).toBeCloseTo(0.5, 5);
  });

  it('maps 0 to 0', () => {
    const norm = softsignNormalize(100);
    expect(norm(0)).toBe(0);
  });

  it('maps negative velocity symmetrically', () => {
    const norm = softsignNormalize(100);
    expect(norm(-100)).toBeCloseTo(-0.5, 5);
  });

  it('asymptotes toward 1 for very large velocities', () => {
    const norm = softsignNormalize(1);
    expect(norm(1e6)).toBeGreaterThan(0.999);
    expect(norm(1e6)).toBeLessThan(1);
  });

  it('falls back to k=1 when charVel is 0', () => {
    const norm = softsignNormalize(0);
    // Should not throw; k defaults to 1
    expect(norm(1)).toBeCloseTo(0.5, 5);
  });
});

describe('asinhNormalize', () => {
  it('maps charVel to asinh(1)/asinh(1) = 1', () => {
    const norm = asinhNormalize(100);
    expect(norm(100)).toBeCloseTo(1, 5);
  });

  it('maps 0 to 0', () => {
    const norm = asinhNormalize(100);
    expect(norm(0)).toBe(0);
  });

  it('maps negative velocity symmetrically', () => {
    const norm = asinhNormalize(100);
    expect(norm(-100)).toBeCloseTo(-1, 5);
  });

  it('compresses large velocities: a 100x spike produces far less than 100x the output', () => {
    const norm = asinhNormalize(100);
    // 100x charVel (10000 px/s) → asinh(100)/asinh(1) ≈ 6 vs linear ratio of 100
    const moderate = norm(100);
    const spike = norm(10000);
    const ratio = spike / moderate;
    // Logarithmic: ratio << 100 (linear would be 100)
    expect(ratio).toBeLessThan(20);
    expect(ratio).toBeGreaterThan(1);
  });

  it('falls back gracefully when charVel is 0', () => {
    const norm = asinhNormalize(0);
    expect(norm(0)).toBe(0);
    expect(() => norm(1)).not.toThrow();
  });
});
