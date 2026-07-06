import { describe, expect, it } from 'vitest';
import { bezierEasing } from '../bezier';
import { cssEasingToFn } from './cssEasingToFn';

describe('cssEasingToFn', () => {
  describe('boundary conditions', () => {
    const cases = [
      'linear',
      'ease',
      'ease-in',
      'ease-out',
      'ease-in-out',
      'cubic-bezier(0.25, 0.1, 0.25, 1)',
      'linear(0, 1)',
    ];

    it.each(cases)('%s returns 0 at t=0 and 1 at t=1', css => {
      const fn = cssEasingToFn(css);
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
    });
  });

  describe('linear keyword', () => {
    it('is the identity function', () => {
      const fn = cssEasingToFn('linear');
      expect(fn(0.25)).toBe(0.25);
      expect(fn(0.5)).toBe(0.5);
      expect(fn(0.75)).toBe(0.75);
    });
  });

  describe('CSS keywords → cubic-bezier equivalence', () => {
    it.each([
      ['ease', 0.25, 0.1, 0.25, 1] as const,
      ['ease-in', 0.42, 0, 1, 1] as const,
      ['ease-out', 0, 0, 0.58, 1] as const,
      ['ease-in-out', 0.42, 0, 0.58, 1] as const,
    ])('%s matches bezierEasing(%f, %f, %f, %f)', (css, x1, y1, x2, y2) => {
      const fn = cssEasingToFn(css);
      const ref = bezierEasing(x1, y1, x2, y2);
      expect(fn(0.25)).toBeCloseTo(ref(0.25), 6);
      expect(fn(0.5)).toBeCloseTo(ref(0.5), 6);
      expect(fn(0.75)).toBeCloseTo(ref(0.75), 6);
    });
  });

  describe('cubic-bezier()', () => {
    it('parses control points and returns matching easing function', () => {
      const fn = cssEasingToFn('cubic-bezier(0.42, 0, 0.58, 1)');
      const ref = bezierEasing(0.42, 0, 0.58, 1);
      expect(fn(0.25)).toBeCloseTo(ref(0.25), 6);
      expect(fn(0.5)).toBeCloseTo(ref(0.5), 6);
      expect(fn(0.75)).toBeCloseTo(ref(0.75), 6);
    });

    it('handles compact notation without spaces', () => {
      const fn = cssEasingToFn('cubic-bezier(0.42,0,0.58,1)');
      const ref = bezierEasing(0.42, 0, 0.58, 1);
      expect(fn(0.5)).toBeCloseTo(ref(0.5), 6);
    });
  });

  describe('linear()', () => {
    it('linear(0, 1) is the identity', () => {
      const fn = cssEasingToFn('linear(0, 1)');
      expect(fn(0)).toBe(0);
      expect(fn(0.5)).toBeCloseTo(0.5, 6);
      expect(fn(1)).toBe(1);
    });

    it('three evenly-distributed stops use implicit positions', () => {
      const fn = cssEasingToFn('linear(0, 0.25, 1)');
      expect(fn(0)).toBe(0);
      expect(fn(0.5)).toBeCloseTo(0.25, 6);
      expect(fn(1)).toBe(1);
    });

    it('three evenly-distributed identity stops preserve identity', () => {
      const fn = cssEasingToFn('linear(0, 0.5, 1)');
      expect(fn(0.25)).toBeCloseTo(0.25, 6);
      expect(fn(0.5)).toBeCloseTo(0.5, 6);
      expect(fn(0.75)).toBeCloseTo(0.75, 6);
    });

    it('explicit position maps correctly: linear(0, 0.5 25%, 1)', () => {
      const fn = cssEasingToFn('linear(0, 0.5 25%, 1)');
      expect(fn(0)).toBe(0);
      expect(fn(0.25)).toBeCloseTo(0.5, 6);
      expect(fn(1)).toBe(1);
    });

    it('interpolates within a segment: midpoint of first segment', () => {
      // linear(0, 0.5 25%, 1): first segment is [0%→25%] mapping [0→0.5]
      // at t=0.125 (midpoint), expected output ≈ 0.25
      const fn = cssEasingToFn('linear(0, 0.5 25%, 1)');
      expect(fn(0.125)).toBeCloseTo(0.25, 6);
    });

    it('MDN explicit position example reaches 0.25 at 75%', () => {
      const fn = cssEasingToFn('linear(0, 0.25 75%, 1)');
      expect(fn(0.375)).toBeCloseTo(0.125, 6);
      expect(fn(0.75)).toBeCloseTo(0.25, 6);
      expect(fn(0.875)).toBeCloseTo(0.625, 6);
    });

    it('supports percentage-first stops allowed by && order flexibility', () => {
      const numberFirst = cssEasingToFn('linear(0, 0.25 75%, 1)');
      const percentageFirst = cssEasingToFn('linear(0, 75% 0.25, 1)');
      expect(percentageFirst(0.375)).toBeCloseTo(numberFirst(0.375), 6);
      expect(percentageFirst(0.75)).toBeCloseTo(numberFirst(0.75), 6);
      expect(percentageFirst(0.875)).toBeCloseTo(numberFirst(0.875), 6);
    });

    it('extrapolates before the first stop', () => {
      // linear(0 25%, 1): extrapolate using first segment slope
      const fn = cssEasingToFn('linear(0 25%, 1)');
      expect(fn(0)).toBeCloseTo(-1 / 3, 6);
      expect(fn(0.1)).toBeCloseTo(-0.2, 6);
    });

    it('extrapolates after the last stop', () => {
      // linear(0, 1 75%): extrapolate using final segment slope
      const fn = cssEasingToFn('linear(0, 1 75%)');
      expect(fn(0.75)).toBe(1);
      expect(fn(1)).toBeCloseTo(4 / 3, 6);
    });

    it('two-position stop creates a hold segment', () => {
      // linear(0, 0.5 25% 75%, 1): hold 0.5 from 25% to 75%
      const fn = cssEasingToFn('linear(0, 0.5 25% 75%, 1)');
      expect(fn(0.25)).toBeCloseTo(0.5, 6);
      expect(fn(0.5)).toBeCloseTo(0.5, 6);
      expect(fn(0.75)).toBeCloseTo(0.5, 6);
    });

    it('two-position stop is equivalent to two one-position stops', () => {
      const hold = cssEasingToFn('linear(0, 0.5 25% 75%, 1)');
      const expanded = cssEasingToFn('linear(0, 0.5 25%, 0.5 75%, 1)');
      expect(hold(0.125)).toBeCloseTo(expanded(0.125), 6);
      expect(hold(0.5)).toBeCloseTo(expanded(0.5), 6);
      expect(hold(0.875)).toBeCloseTo(expanded(0.875), 6);
    });

    it('supports percentage-first two-position stops', () => {
      const numberFirst = cssEasingToFn('linear(0, 0.5 25% 75%, 1)');
      const percentageFirst = cssEasingToFn('linear(0, 25% 75% 0.5, 1)');
      expect(percentageFirst(0.125)).toBeCloseTo(numberFirst(0.125), 6);
      expect(percentageFirst(0.5)).toBeCloseTo(numberFirst(0.5), 6);
      expect(percentageFirst(0.875)).toBeCloseTo(numberFirst(0.875), 6);
    });

    it.each([
      'linear(0.5)',
      'linear(0, 0.25 80%, 0.5 60%, 1)',
      'linear(start, middle, end)',
      'linear(0, 25% 75%, 1)',
      'linear(0, 0.25 0.5 75%, 1)',
    ])('falls back to identity for invalid %s', css => {
      const fn = cssEasingToFn(css);
      expect(fn(0)).toBe(0);
      expect(fn(0.5)).toBe(0.5);
      expect(fn(1)).toBe(1);
    });
  });

  describe('steps()', () => {
    describe('steps(n, end) — jump at end of each interval', () => {
      it('stays at 0 through the first interval', () => {
        const fn = cssEasingToFn('steps(4, end)');
        expect(fn(0)).toBe(0);
        expect(fn(0.24)).toBe(0);
      });

      it('jumps to 0.25 at the first step boundary', () => {
        expect(cssEasingToFn('steps(4, end)')(0.25)).toBe(0.25);
      });

      it('steps through all four values', () => {
        const fn = cssEasingToFn('steps(4, end)');
        expect(fn(0.5)).toBe(0.5);
        expect(fn(0.75)).toBe(0.75);
        expect(fn(1)).toBe(1);
      });
    });

    describe('steps(n, start) — jump at start of each interval', () => {
      it('immediately jumps to the first step value at t=0', () => {
        expect(cssEasingToFn('steps(4, start)')(0)).toBe(0.25);
      });

      it('steps through all four values', () => {
        const fn = cssEasingToFn('steps(4, start)');
        expect(fn(0.25)).toBe(0.5);
        expect(fn(0.5)).toBe(0.75);
        expect(fn(0.75)).toBe(1);
        expect(fn(1)).toBe(1);
      });

      it('can exceed 1 when input progress is greater than 1', () => {
        const fn = cssEasingToFn('steps(4, start)');
        expect(fn(1.2)).toBe(1.25);
      });
    });

    describe('jump-end and jump-start are aliases', () => {
      it('jump-end matches end', () => {
        const end = cssEasingToFn('steps(4, end)');
        const jumpEnd = cssEasingToFn('steps(4, jump-end)');
        expect(jumpEnd(0.1)).toBe(end(0.1));
        expect(jumpEnd(0.5)).toBe(end(0.5));
        expect(jumpEnd(1)).toBe(end(1));
      });

      it('jump-start matches start', () => {
        const start = cssEasingToFn('steps(4, start)');
        const jumpStart = cssEasingToFn('steps(4, jump-start)');
        expect(jumpStart(0)).toBe(start(0));
        expect(jumpStart(0.5)).toBe(start(0.5));
        expect(jumpStart(1)).toBe(start(1));
      });
    });

    describe('jump-none — no jump at either end', () => {
      it('starts at 0 and ends at 1', () => {
        const fn = cssEasingToFn('steps(4, jump-none)');
        expect(fn(0)).toBe(0);
        expect(fn(1)).toBe(1);
      });

      it('distributes steps evenly across [0, 1]', () => {
        const fn = cssEasingToFn('steps(4, jump-none)');
        expect(fn(0.25)).toBeCloseTo(1 / 3, 6);
        expect(fn(0.5)).toBeCloseTo(2 / 3, 6);
        expect(fn(0.75)).toBeCloseTo(1, 6);
      });

      it('can exceed 1 when input progress is greater than 1', () => {
        const fn = cssEasingToFn('steps(4, jump-none)');
        expect(fn(1.2)).toBeCloseTo(4 / 3, 6);
      });
    });

    describe('jump-both — jump at both start and end', () => {
      it('immediately jumps above 0 at t=0', () => {
        const fn = cssEasingToFn('steps(4, jump-both)');
        expect(fn(0)).toBeGreaterThan(0);
      });

      it('reaches 1 at t=1', () => {
        expect(cssEasingToFn('steps(4, jump-both)')(1)).toBe(1);
      });

      it('steps through intermediate values', () => {
        const fn = cssEasingToFn('steps(4, jump-both)');
        expect(fn(0)).toBeCloseTo(1 / 5, 6);
        expect(fn(0.25)).toBeCloseTo(2 / 5, 6);
        expect(fn(0.5)).toBeCloseTo(3 / 5, 6);
        expect(fn(0.75)).toBeCloseTo(4 / 5, 6);
        expect(fn(1)).toBe(1);
      });
    });

    describe('default direction is end', () => {
      it('steps(4) behaves like steps(4, end)', () => {
        const defaultFn = cssEasingToFn('steps(4)');
        const endFn = cssEasingToFn('steps(4, end)');
        expect(defaultFn(0)).toBe(endFn(0));
        expect(defaultFn(0.5)).toBe(endFn(0.5));
        expect(defaultFn(1)).toBe(endFn(1));
      });
    });
  });

  describe('step-start / step-end aliases', () => {
    it('step-start outputs 1 for all t (including t=0)', () => {
      const fn = cssEasingToFn('step-start');
      expect(fn(0)).toBe(1);
      expect(fn(0.5)).toBe(1);
      expect(fn(1)).toBe(1);
    });

    it('step-end outputs 0 until t=1, then 1', () => {
      const fn = cssEasingToFn('step-end');
      expect(fn(0)).toBe(0);
      expect(fn(0.99)).toBe(0);
      expect(fn(1)).toBe(1);
    });
  });

  describe('case insensitivity', () => {
    it('accepts uppercase keyword', () => {
      const fn = cssEasingToFn('EASE-IN');
      const ref = cssEasingToFn('ease-in');
      expect(fn(0.5)).toBeCloseTo(ref(0.5), 6);
    });

    it('accepts mixed-case cubic-bezier', () => {
      const fn = cssEasingToFn('Cubic-Bezier(0.42, 0, 0.58, 1)');
      const ref = cssEasingToFn('cubic-bezier(0.42, 0, 0.58, 1)');
      expect(fn(0.5)).toBeCloseTo(ref(0.5), 6);
    });
  });

  describe('unknown input', () => {
    it('falls back to linear for unrecognized strings', () => {
      const fn = cssEasingToFn('not-an-easing');
      expect(fn(0)).toBe(0);
      expect(fn(0.5)).toBe(0.5);
      expect(fn(1)).toBe(1);
    });
  });
});
