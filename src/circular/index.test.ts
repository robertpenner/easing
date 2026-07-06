import { describe, expect, it } from 'vitest';
import { circular } from './index';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

function sampleFn(fn: (t: number) => number, count = 100): number[] {
  return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
}

describe('circular', () => {
  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`${v}: f(0) = 0, f(1) = 1 exactly`, () => {
        // toBe uses Object.is, ruling out -0 and 1 ± ε
        expect(circular[v](0)).toBe(0);
        expect(circular[v](1)).toBe(1);
      });
    }
  });

  describe('monotonicity', () => {
    for (const v of VARIANTS) {
      it(`${v} is monotonically non-decreasing`, () => {
        const vals = sampleFn(circular[v]);
        for (let i = 1; i < vals.length; i++) {
          expect(vals[i]).toBeGreaterThanOrEqual(vals[i - 1] - 1e-12);
        }
      });
    }
  });

  describe('known values', () => {
    // f_in(t) = 1 - √(1 - t²); at t=0.5: 1 - √0.75
    it('in(0.5) = 1 - √0.75', () => {
      expect(circular.in(0.5)).toBeCloseTo(1 - Math.sqrt(0.75), 12);
    });
    // f_out(t) = √(1 - (t-1)²); at t=0.5: √(1 - 0.25) = √0.75
    it('out(0.5) = √0.75', () => {
      expect(circular.out(0.5)).toBeCloseTo(Math.sqrt(0.75), 12);
    });
    it('inOut(0.5) = 0.5', () => {
      expect(circular.inOut(0.5)).toBeCloseTo(0.5, 10);
    });
  });

  describe('symmetry', () => {
    it('inOut: f(t) + f(1-t) ≈ 1', () => {
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        expect(circular.inOut(t) + circular.inOut(1 - t)).toBeCloseTo(1, 10);
      }
    });
    it('outIn: f(t) + f(1-t) ≈ 1', () => {
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        expect(circular.outIn(t) + circular.outIn(1 - t)).toBeCloseTo(1, 10);
      }
    });
    it('in and out are complementary: in(t) + out(1-t) ≈ 1', () => {
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        expect(circular.in(t) + circular.out(1 - t)).toBeCloseTo(1, 10);
      }
    });
  });
});
