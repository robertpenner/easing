import { describe, expect, it } from 'vitest';
import { cubic } from '../power';
import { back } from './index';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

function sampleFn(fn: (t: number) => number, count = 100): number[] {
  return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
}

function assertBoundaries(fn: (t: number) => number) {
  // Exact equality: toBe uses Object.is, so this rules out -0 and 1 ± ε
  expect(fn(0)).toBe(0);
  expect(fn(1)).toBe(1);
}

describe('back (default shorthand)', () => {
  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`back.${v}: f(0)≈0, f(1)≈1`, () => assertBoundaries(back[v]));
    }
  });

  it('back.in dips below 0 (anticipation)', () => {
    const vals = sampleFn(back.in);
    expect(Math.min(...vals)).toBeLessThan(0);
  });

  it('back.out overshoots above 1', () => {
    const vals = sampleFn(back.out);
    expect(Math.max(...vals)).toBeGreaterThan(1);
  });

  it('back.inOut passes through 0.5 at t=0.5', () => {
    expect(back.inOut(0.5)).toBeCloseTo(0.5, 5);
  });

  it('back.outIn passes through 0.5 at t=0.5', () => {
    expect(back.outIn(0.5)).toBeCloseTo(0.5, 5);
  });
});

describe('back callable API', () => {
  it('back.in matches back({ overshoot: 0.1 }).in', () => {
    const custom = back({ overshoot: 0.1 }).in;
    for (let i = 0; i <= 20; i++) {
      expect(back.in(i / 20)).toBeCloseTo(custom(i / 20), 10);
    }
  });

  it('back({ overshoot: 0.2 }).in produces larger anticipation than default', () => {
    const defaultMin = Math.min(...sampleFn(back.in));
    const bigMin = Math.min(...sampleFn(back({ overshoot: 0.2 }).in));
    expect(bigMin).toBeLessThan(defaultMin);
  });

  it('back({ overshoot: 0.2 }).out: f(0)≈0, f(1)≈1', () => {
    assertBoundaries(back({ overshoot: 0.2 }).out);
  });

  it('back(config) returns a StandardEasingFamily with all four variants', () => {
    const family = back({ overshoot: 0.15 });
    for (const v of VARIANTS) {
      assertBoundaries(family[v]);
    }
  });
});

describe('back degeneration', () => {
  it('back({ overshoot: 0 }).in matches cubic.in', () => {
    const backIn = back({ overshoot: 0 }).in;
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(backIn(t)).toBeCloseTo(cubic.in(t), 10);
    }
  });
});
