import { describe, expect, it } from 'vitest';
import {
  boundedAmplitudeToV0,
  boundedEffectiveRate,
  boundedV0ToAmplitude,
  createBoundedSpringOut,
} from './springBounded';

const INNER = 1 as const; // oscillation below y = 1
const OUTER = -1 as const; // oscillation above y = 1

describe('boundedEffectiveRate', () => {
  it('steepens for innerSpring and softens for outerSpring relative to oscRate', () => {
    const bounces = 2;
    const decay = 0.5;
    const innerOsc = (2 * bounces + 0.5) * Math.PI;
    const outerOsc = (2 * bounces - 0.5) * Math.PI;
    // inner subtracts d*ln(retention) with d=+1 and ln(0.5) < 0 → larger
    expect(boundedEffectiveRate(INNER, bounces, decay)).toBeGreaterThan(
      innerOsc,
    );
    // outer adds ln(retention) (d=-1) → smaller than its oscRate
    expect(boundedEffectiveRate(OUTER, bounces, decay)).toBeLessThan(outerOsc);
  });
});

describe('boundedV0ToAmplitude / boundedAmplitudeToV0', () => {
  it('round-trips amplitude -> v0 -> amplitude for innerSpring', () => {
    for (const amplitude of [0, 0.1, 0.25, 0.5, 0.9]) {
      const v0 = boundedAmplitudeToV0(INNER, amplitude, 2, 0.95);
      const back = boundedV0ToAmplitude(INNER, v0, 2, 0.95);
      expect(back).toBeCloseTo(amplitude, 12);
    }
  });

  it('round-trips amplitude -> v0 -> amplitude for outerSpring', () => {
    for (const amplitude of [0, 0.1, 0.25, 0.5, 0.9]) {
      const v0 = boundedAmplitudeToV0(OUTER, amplitude, 2, 0.95);
      const back = boundedV0ToAmplitude(OUTER, v0, 2, 0.95);
      expect(back).toBeCloseTo(amplitude, 12);
    }
  });

  it('maps v0 = 1 to amplitude 0 (no oscillation)', () => {
    expect(boundedV0ToAmplitude(INNER, 1, 2, 0.95)).toBeCloseTo(0, 12);
    expect(boundedV0ToAmplitude(OUTER, 1, 2, 0.95)).toBeCloseTo(0, 12);
  });
});

describe('createBoundedSpringOut', () => {
  it('anchors the curve at the endpoints', () => {
    const inner = createBoundedSpringOut(INNER, { bounces: 2, amplitude: 0.3 });
    const outer = createBoundedSpringOut(OUTER, { bounces: 2, amplitude: 0.3 });
    expect(inner(0)).toBe(0);
    expect(inner(1)).toBe(1);
    expect(outer(0)).toBe(0);
    expect(outer(1)).toBe(1);
  });

  it('keeps innerSpring oscillation at or below 1', () => {
    const inner = createBoundedSpringOut(INNER, { bounces: 3, amplitude: 0.5 });
    for (let i = 0; i <= 1000; i++) {
      expect(inner(i / 1000)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('lets outerSpring oscillation exceed 1', () => {
    const outer = createBoundedSpringOut(OUTER, { bounces: 3, amplitude: 0.5 });
    let max = 0;
    for (let i = 0; i <= 1000; i++) max = Math.max(max, outer(i / 1000));
    expect(max).toBeGreaterThan(1);
  });
});
