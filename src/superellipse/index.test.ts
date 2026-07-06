import { describe, expect, it } from 'vitest';
import { circular } from '../circular';
import { superellipse } from './index';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

function sampleFn(fn: (t: number) => number, count = 100): number[] {
  return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
}

function assertBoundaries(fn: (t: number) => number) {
  expect(fn(0)).toBe(0);
  expect(fn(1)).toBe(1);
}

function assertMonotone(fn: (t: number) => number) {
  const vals = sampleFn(fn);
  for (let i = 1; i < vals.length; i++) {
    expect(vals[i]).toBeGreaterThanOrEqual(vals[i - 1] - 1e-12);
  }
}

describe('superellipse', () => {
  describe('boundary values', () => {
    for (const powerValue of [0.5, 1, 2, 3, 4, 10]) {
      for (const v of VARIANTS) {
        it(`superellipse({ power: ${powerValue} }).${v}: f(0)=0, f(1)=1`, () => {
          assertBoundaries(superellipse({ power: powerValue })[v]);
        });
      }
    }
  });

  describe('monotonicity', () => {
    for (const powerValue of [1, 2, 3, 4]) {
      for (const v of VARIANTS) {
        it(`superellipse({ power: ${powerValue} }).${v} is monotonically non-decreasing`, () => {
          assertMonotone(superellipse({ power: powerValue })[v]);
        });
      }
    }
  });

  describe('midpoint symmetry (inOut and outIn only)', () => {
    for (const v of ['inOut', 'outIn'] as const) {
      it(`superellipse({ power: 2 }).${v}(0.5) === 0.5`, () => {
        expect(superellipse({ power: 2 })[v](0.5)).toBeCloseTo(0.5, 12);
      });
    }
  });

  describe('n=2 matches circular', () => {
    const circ2 = superellipse({ power: 2 });
    for (const v of VARIANTS) {
      it(`superellipse({ power: 2 }).${v} matches circular.${v}`, () => {
        for (let i = 0; i <= 20; i++) {
          const t = i / 20;
          expect(circ2[v](t)).toBeCloseTo(circular[v](t), 10);
        }
      });
    }
  });

  describe('known values at n=3', () => {
    const s3 = superellipse({ power: 3 });
    // in(0.5) = 1 - (1 - 0.5^3)^(1/3) = 1 - (7/8)^(1/3)
    it('in(0.5) = 1 - (7/8)^(1/3)', () => {
      expect(s3.in(0.5)).toBeCloseTo(1 - Math.cbrt(7 / 8), 12);
    });
    // out(0.5) = (1 - 0.5^3)^(1/3) = (7/8)^(1/3)
    it('out(0.5) = (7/8)^(1/3)', () => {
      expect(s3.out(0.5)).toBeCloseTo(Math.cbrt(7 / 8), 12);
    });
  });

  describe('out/in complement symmetry', () => {
    for (const powerValue of [2, 3, 4]) {
      it(`superellipse({ power: ${powerValue} }): out(t) = 1 - in(1-t)`, () => {
        const s = superellipse({ power: powerValue });
        for (let i = 0; i <= 20; i++) {
          const t = i / 20;
          expect(s.out(t)).toBeCloseTo(1 - s.in(1 - t), 12);
        }
      });
    }
  });
});
