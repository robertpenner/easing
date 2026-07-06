import { describe, expect, it } from 'vitest';
import { sine } from './index';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

function sampleFn(fn: (t: number) => number, count = 100): number[] {
  return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
}

describe('sine', () => {
  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`${v}: f(0) = 0, f(1) = 1 exactly`, () => {
        // toBe uses Object.is, ruling out -0 and 1 ± ε
        expect(sine[v](0)).toBe(0);
        expect(sine[v](1)).toBe(1);
      });
    }
  });

  describe('monotonicity', () => {
    for (const v of VARIANTS) {
      it(`${v} is monotonically non-decreasing`, () => {
        const vals = sampleFn(sine[v]);
        for (let i = 1; i < vals.length; i++) {
          expect(vals[i]).toBeGreaterThanOrEqual(vals[i - 1] - 1e-12);
        }
      });
    }
  });

  describe('known values', () => {
    it('in(0.5) = 1 - √2/2', () => {
      expect(sine.in(0.5)).toBeCloseTo(1 - Math.SQRT2 / 2, 10);
    });
    it('out(0.5) = √2/2', () => {
      expect(sine.out(0.5)).toBeCloseTo(Math.SQRT2 / 2, 10);
    });
    it('inOut(0.5) = 0.5', () => {
      expect(sine.inOut(0.5)).toBeCloseTo(0.5, 10);
    });
  });

  describe('symmetry', () => {
    it('inOut: f(t) + f(1-t) ≈ 1', () => {
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        expect(sine.inOut(t) + sine.inOut(1 - t)).toBeCloseTo(1, 10);
      }
    });
    it('outIn: f(t) + f(1-t) ≈ 1', () => {
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        expect(sine.outIn(t) + sine.outIn(1 - t)).toBeCloseTo(1, 10);
      }
    });
    it('in and out are complementary: in(t) + out(1-t) ≈ 1', () => {
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        expect(sine.in(t) + sine.out(1 - t)).toBeCloseTo(1, 10);
      }
    });
  });
});
