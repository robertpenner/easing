import { describe, expect, it } from 'vitest';
import {
  evaluateBounceSeries,
  geometricHeights,
  symmetricBounceDurations,
} from './bouncePhysics';

describe('geometricHeights', () => {
  it('returns an empty array for zero bounces', () => {
    expect(geometricHeights(1, 0.5, 0)).toEqual([]);
  });

  it('produces h[i] = throwHeight * ratio^(i+1)', () => {
    const heights = geometricHeights(1, 0.5, 4);
    expect(heights).toHaveLength(4);
    expect(heights[0]).toBeCloseTo(0.5, 12);
    expect(heights[1]).toBeCloseTo(0.25, 12);
    expect(heights[2]).toBeCloseTo(0.125, 12);
    expect(heights[3]).toBeCloseTo(0.0625, 12);
  });

  it('scales with the throw height', () => {
    const heights = geometricHeights(0.4, 0.5, 2);
    expect(heights[0]).toBeCloseTo(0.2, 12);
    expect(heights[1]).toBeCloseTo(0.1, 12);
  });
});

describe('symmetricBounceDurations', () => {
  it('returns durations proportional to 2*sqrt(height)', () => {
    expect(symmetricBounceDurations([1, 0.25, 0])).toEqual([2, 1, 0]);
  });

  it('clamps negative heights to 0 before the square root', () => {
    expect(symmetricBounceDurations([-1])).toEqual([0]);
  });
});

describe('evaluateBounceSeries', () => {
  const heights = [0.5, 0.25];
  const durations = symmetricBounceDurations(heights); // [√2, 1]
  const bounceStart = 0.2;
  const totalDuration =
    durations.reduce((a, b) => a + b, 0) / (1 - bounceStart);

  it('returns the target (1) at the start of each bounce window', () => {
    // direction -1 (bounce below): parabola is 0 at window edges → value 1
    const atStart = evaluateBounceSeries(
      bounceStart,
      bounceStart,
      heights,
      durations,
      totalDuration,
      -1,
    );
    expect(atStart).toBeCloseTo(1, 12);
  });

  it('dips below 1 for direction -1 and rises above 1 for direction +1', () => {
    const firstWidth = durations[0]! / totalDuration;
    const mid = bounceStart + firstWidth / 2; // peak of first parabola
    const below = evaluateBounceSeries(
      mid,
      bounceStart,
      heights,
      durations,
      totalDuration,
      -1,
    );
    const above = evaluateBounceSeries(
      mid,
      bounceStart,
      heights,
      durations,
      totalDuration,
      1,
    );
    expect(below).toBeLessThan(1);
    expect(above).toBeGreaterThan(1);
    // Symmetric about y = 1.
    expect(1 - below).toBeCloseTo(above - 1, 12);
  });

  it('peaks at the documented depth h * (direction) at window midpoint', () => {
    const firstWidth = durations[0]! / totalDuration;
    const mid = bounceStart + firstWidth / 2;
    // localProgress = 0.5 → 4*0.5*0.5 = 1, so value = 1 + direction*h[0]
    const value = evaluateBounceSeries(
      mid,
      bounceStart,
      heights,
      durations,
      totalDuration,
      -1,
    );
    expect(value).toBeCloseTo(1 - heights[0]!, 12);
  });
});
