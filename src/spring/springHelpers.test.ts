import { describe, expect, it } from 'vitest';
import {
  amplitudeRatio,
  dampingRate,
  settlingPhaseCorrection,
} from './springHelpers';

describe('amplitudeRatio', () => {
  it('returns 1 - totalDecay directly for N <= 1', () => {
    expect(amplitudeRatio(0.3, 1)).toBeCloseTo(0.7, 12);
    expect(amplitudeRatio(0.3, 0.5)).toBeCloseTo(0.7, 12);
  });

  it('clamps a negative final ratio (decay > 1) to 0 at N <= 1', () => {
    expect(amplitudeRatio(1.5, 1)).toBe(0);
  });

  it('takes the (N-1)th root of the final ratio for N > 1', () => {
    // r^(N-1) = 1 - totalDecay  =>  r = (1 - totalDecay)^(1/(N-1))
    const totalDecay = 0.875; // final ratio 0.125
    const N = 4; // N - 1 = 3 → cube root of 0.125 = 0.5
    expect(amplitudeRatio(totalDecay, N)).toBeCloseTo(0.5, 12);
  });

  it('returns 0 when fully decayed (final ratio <= 0)', () => {
    expect(amplitudeRatio(1, 4)).toBe(0);
  });
});

describe('dampingRate', () => {
  it('computes gamma = -N * ln(r)', () => {
    expect(dampingRate(4, 0.5)).toBeCloseTo(-4 * Math.log(0.5), 12);
  });

  it('is 0 when there is no decay (r = 1)', () => {
    expect(dampingRate(4, 1)).toBeCloseTo(0, 12);
  });

  it('clamps r away from 0 to avoid log(0), staying finite', () => {
    const gamma = dampingRate(4, 0);
    expect(Number.isFinite(gamma)).toBe(true);
    expect(gamma).toBeGreaterThan(0);
  });
});

describe('settlingPhaseCorrection', () => {
  it('uses the closed form atan(-ln(r)/pi)/pi for v0 = 0', () => {
    const r = 0.5;
    const L = -Math.log(r) / Math.PI;
    expect(settlingPhaseCorrection(r)).toBeCloseTo(Math.atan(L) / Math.PI, 12);
  });

  it('approaches 0 as decay vanishes (r -> 1)', () => {
    expect(settlingPhaseCorrection(1)).toBeCloseTo(0, 12);
  });

  it('returns the closed form when Nbase is omitted even with v0 != 0', () => {
    const r = 0.5;
    const closed = settlingPhaseCorrection(r);
    expect(settlingPhaseCorrection(r, 5)).toBe(closed);
  });

  it('converges to a fixed point of kappa = atan(L - v0/(pi*(Nbase+kappa)))/pi', () => {
    const r = 0.5;
    const v0 = 3;
    const Nbase = 4.5;
    const L = -Math.log(r) / Math.PI;
    const kappa = settlingPhaseCorrection(r, v0, Nbase);
    const residual = Math.atan(L - v0 / (Math.PI * (Nbase + kappa))) / Math.PI;
    expect(kappa).toBeCloseTo(residual, 10);
  });
});
