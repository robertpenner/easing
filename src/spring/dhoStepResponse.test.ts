import { describe, expect, it } from 'vitest';
import {
  dhoCriticalOrOverdamped,
  dhoFirstPeakOvershoot,
  dhoUnderdamped,
  sinhc,
} from './dhoStepResponse';

describe('sinhc', () => {
  it('equals 1 at the origin (the removable singularity)', () => {
    expect(sinhc(0)).toBe(1);
  });

  it('stays ~1 for tiny arguments via the Taylor branch', () => {
    expect(sinhc(1e-6)).toBeCloseTo(1, 12);
    expect(sinhc(-1e-5)).toBeCloseTo(1, 10);
  });

  it('matches sinh(x)/x for larger arguments', () => {
    expect(sinhc(2)).toBeCloseTo(Math.sinh(2) / 2, 12);
    expect(sinhc(0.5)).toBeCloseTo(Math.sinh(0.5) / 0.5, 12);
  });

  it('is continuous across the Taylor/direct branch boundary (x = 1e-4)', () => {
    const justBelow = sinhc(1e-4 - 1e-9);
    const justAbove = sinhc(1e-4 + 1e-9);
    expect(justBelow).toBeCloseTo(justAbove, 12);
  });
});

describe('dhoCriticalOrOverdamped', () => {
  it('starts at 0 (rest position) for v0 = 0', () => {
    expect(dhoCriticalOrOverdamped(0, 1, 0, 0)).toBe(0);
  });

  it('reduces to the critical closed form 1 - (1 + kt)e^{-kt} at beta = 0', () => {
    const k = 1.5;
    for (const t of [0.1, 0.3, 0.6, 0.9]) {
      const expected = 1 - (1 + k * t) * Math.exp(-k * t);
      expect(dhoCriticalOrOverdamped(t, k, 0, 0)).toBeCloseTo(expected, 12);
    }
  });

  it('is monotonic and stays below 1 for an overdamped system (v0 = 0)', () => {
    // k = 3, beta = 2 → ζ > 1, no overshoot
    let prev = -Infinity;
    for (let i = 0; i <= 20; i++) {
      const v = dhoCriticalOrOverdamped(i / 20, 3, 2, 0);
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeLessThanOrEqual(1 + 1e-9);
      prev = v;
    }
  });
});

describe('dhoUnderdamped', () => {
  it('starts at 0 (rest position) for v0 = 0', () => {
    expect(dhoUnderdamped(0, 1, 10, 0)).toBe(0);
  });

  it('overshoots above 1 for a lightly damped oscillator', () => {
    // gamma = 1, omegaD = 10 → ζ small → visible overshoot
    let max = 0;
    for (let i = 0; i <= 1000; i++) {
      max = Math.max(max, dhoUnderdamped(i / 1000, 1, 10, 0));
    }
    expect(max).toBeGreaterThan(1);
  });
});

describe('dhoFirstPeakOvershoot', () => {
  it('is positive at v0 = 0 for an underdamped oscillator', () => {
    expect(dhoFirstPeakOvershoot(0, 10, 1)).toBeGreaterThan(0);
  });

  it('increases monotonically with v0', () => {
    let prev = -Infinity;
    for (const v0 of [0, 1, 2, 5, 10]) {
      const overshoot = dhoFirstPeakOvershoot(v0, 10, 1);
      expect(overshoot).toBeGreaterThan(prev);
      prev = overshoot;
    }
  });
});
