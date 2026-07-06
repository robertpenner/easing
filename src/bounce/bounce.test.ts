import { describe, expect, it } from 'vitest';
import { bounce } from './bounce';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

function sampleFn(fn: (t: number) => number, count = 100): number[] {
  return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
}

function assertBoundaries(fn: (t: number) => number) {
  // Exact equality: toBe uses Object.is, so this rules out -0 and 1 ± ε
  expect(fn(0)).toBe(0);
  expect(fn(1)).toBe(1);
}

describe('bounce (default shorthand)', () => {
  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`bounce.${v}: f(0)≈0, f(1)≈1`, () => assertBoundaries(bounce[v]));
    }
  });

  it('bounce.out values stay within [0, 1]', () => {
    const vals = sampleFn(bounce.out);
    expect(Math.min(...vals)).toBeGreaterThanOrEqual(-1e-10);
    expect(Math.max(...vals)).toBeLessThanOrEqual(1 + 1e-10);
  });

  it('bounce.in values stay within [0, 1]', () => {
    const vals = sampleFn(bounce.in);
    expect(Math.min(...vals)).toBeGreaterThanOrEqual(-1e-10);
    expect(Math.max(...vals)).toBeLessThanOrEqual(1 + 1e-10);
  });

  it('bounce.in(t) ≈ 1 - bounce.out(1 - t) (reverse relationship)', () => {
    for (let i = 1; i <= 99; i++) {
      const t = i / 100;
      expect(bounce.in(t)).toBeCloseTo(1 - bounce.out(1 - t), 10);
    }
  });

  it('bounce.inOut passes through 0.5 at t=0.5', () => {
    expect(bounce.inOut(0.5)).toBeCloseTo(0.5, 5);
  });

  it('bounce.inOut complement symmetry: f(t) + f(1-t) ≈ 1', () => {
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(bounce.inOut(t) + bounce.inOut(1 - t)).toBeCloseTo(1, 10);
    }
  });
});

describe('bounce callable API', () => {
  it('bounce.out matches bounce({}).out', () => {
    const custom = bounce({}).out;
    for (let i = 0; i <= 20; i++) {
      expect(bounce.out(i / 20)).toBeCloseTo(custom(i / 20), 10);
    }
  });

  it('bounce({ bounces: 2 }).out: f(0)≈0, f(1)≈1', () => {
    assertBoundaries(bounce({ bounces: 2 }).out);
  });

  it('bounce(config) returns a StandardEasingFamily with all four variants', () => {
    const family = bounce({ bounces: 3, decay: 0.8 });
    for (const v of VARIANTS) {
      assertBoundaries(family[v]);
    }
  });

  it('more bounces produce more visible peaks in output', () => {
    const few = sampleFn(bounce({ bounces: 1 }).out);
    const many = sampleFn(bounce({ bounces: 6 }).out);

    // Count direction reversals (local maxima/minima) as a proxy for peaks
    function countReversals(vals: number[]): number {
      let count = 0;
      for (let i = 1; i < vals.length - 1; i++) {
        const goingUp = vals[i] > vals[i - 1];
        const nextGoingUp = vals[i + 1] > vals[i];
        if (goingUp !== nextGoingUp) count++;
      }
      return count;
    }

    expect(countReversals(many)).toBeGreaterThan(countReversals(few));
  });

  it('bounce({ bounces: 2 }).out values stay within [0, 1]', () => {
    const vals = sampleFn(bounce({ bounces: 2, decay: 0.8 }).out);
    expect(Math.min(...vals)).toBeGreaterThanOrEqual(-1e-10);
    expect(Math.max(...vals)).toBeLessThanOrEqual(1 + 1e-10);
  });
});

describe('bounce v0 parameter', () => {
  it('negative v0 creates an anticipation dip below 0 (no bounces)', () => {
    const fn = bounce({ v0: -1, bounces: 0 }).out;
    expect(fn(0)).toBe(0);
    expect(fn(1)).toBe(1);
    const vals = Array.from({ length: 101 }, (_, i) => fn(i / 100));
    expect(Math.min(...vals)).toBeLessThan(0);
  });

  it('negative v0 creates an anticipation dip below 0 even with bounces', () => {
    const fn = bounce({ v0: -1, bounces: 3 }).out;
    expect(fn(0)).toBe(0);
    expect(fn(1)).toBe(1);
    // Dip below 0 occurs in the arc phase before the bounce phase
    const vals = Array.from({ length: 201 }, (_, i) => fn(i / 200));
    expect(Math.min(...vals)).toBeLessThan(0);
    // Bounce phase still stays ≤ 1
    expect(Math.max(...vals)).toBeLessThanOrEqual(1 + 1e-10);
  });
});
