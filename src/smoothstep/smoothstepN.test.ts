import { describe, expect, it } from 'vitest';
import { smootherstep } from './smootherstep';
import { smootheststep } from './smootheststep';
import { smoothstep } from './smoothstep';
import { smoothstepN } from './smoothstepN';

describe('smoothstepN', () => {
  describe('equivalence with named functions', () => {
    const samplePoints = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];

    it('smoothstepN(1) matches smoothstep', () => {
      const fn = smoothstepN(1);
      for (const t of samplePoints) {
        expect(fn(t)).toBeCloseTo(smoothstep(t), 12);
      }
    });

    it('smoothstepN(2) matches smootherstep', () => {
      const fn = smoothstepN(2);
      for (const t of samplePoints) {
        expect(fn(t)).toBeCloseTo(smootherstep(t), 12);
      }
    });

    it('smoothstepN(3) matches smootheststep', () => {
      const fn = smoothstepN(3);
      for (const t of samplePoints) {
        expect(fn(t)).toBeCloseTo(smootheststep(t), 12);
      }
    });
  });

  describe('general properties for n=1..5', () => {
    for (let n = 1; n <= 5; n++) {
      describe(`n=${n}`, () => {
        const fn = smoothstepN(n);

        it('endpoints: f(0)=0, f(1)=1', () => {
          expect(fn(0)).toBeCloseTo(0, 10);
          expect(fn(1)).toBeCloseTo(1, 10);
        });

        it('midpoint: f(0.5)=0.5', () => {
          expect(fn(0.5)).toBeCloseTo(0.5, 10);
        });

        it('is symmetric: f(t) + f(1-t) = 1', () => {
          for (let t = 0; t <= 0.5; t += 0.1) {
            expect(fn(t) + fn(1 - t)).toBeCloseTo(1, 10);
          }
        });

        it('is monotonically increasing', () => {
          let prev = fn(0);
          for (let t = 0.01; t <= 1; t += 0.01) {
            const current = fn(t);
            expect(current).toBeGreaterThanOrEqual(prev - 1e-12);
            prev = current;
          }
        });
      });
    }
  });
});
