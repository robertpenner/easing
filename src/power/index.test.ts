import { describe, expect, it } from 'vitest';
import { cubic, power, quadratic, quartic, quintic } from './index';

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

function assertComplementSymmetry(fn: (t: number) => number) {
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    expect(fn(t) + fn(1 - t)).toBeCloseTo(1, 10);
  }
}

describe('power', () => {
  describe('boundary values', () => {
    for (const powerValue of [0.5, 1, 2, 3, 4]) {
      for (const v of VARIANTS) {
        it(`power({ power: ${powerValue} }).${v}: f(0)=0, f(1)=1`, () => {
          assertBoundaries(power({ power: powerValue })[v]);
        });
      }
    }
  });

  describe('monotonicity', () => {
    for (const v of VARIANTS) {
      it(`power({ power: 2 }).${v} is monotonically non-decreasing`, () => {
        assertMonotone(power({ power: 2 })[v]);
      });
    }
  });

  describe('known values', () => {
    it('power({ power: 2 }).in(0.5) === 0.25', () => {
      expect(power({ power: 2 }).in(0.5)).toBe(0.25);
    });
    it('power({ power: 3 }).in(0.5) === 0.125', () => {
      expect(power({ power: 3 }).in(0.5)).toBe(0.125);
    });
    it('power({ power: 2 }).out(0.5) === 0.75', () => {
      expect(power({ power: 2 }).out(0.5)).toBe(0.75);
    });
    it('power({ power: 2 }).inOut(0.25) === 0.125', () => {
      expect(power({ power: 2 }).inOut(0.25)).toBe(0.125);
    });
    it('power({ power: 2 }).inOut(0.5) === 0.5', () => {
      expect(power({ power: 2 }).inOut(0.5)).toBe(0.5);
    });
  });

  describe('symmetry', () => {
    it('inOut: f(t) + f(1-t) ≈ 1', () => {
      assertComplementSymmetry(power({ power: 3 }).inOut);
    });
    it('outIn: f(t) + f(1-t) ≈ 1', () => {
      assertComplementSymmetry(power({ power: 3 }).outIn);
    });
  });

  describe('fractional exponents', () => {
    it('power({ power: 0.5 }).out is valid and monotone', () => {
      const fn = power({ power: 0.5 }).out;
      assertBoundaries(fn);
      assertMonotone(fn);
    });
  });
});

describe('quadratic', () => {
  it('in(0.5) === 0.25', () => expect(quadratic.in(0.5)).toBe(0.25));
  it('out(0.5) === 0.75', () => expect(quadratic.out(0.5)).toBe(0.75));
  it('inOut(0.5) === 0.5', () => expect(quadratic.inOut(0.5)).toBe(0.5));

  for (const v of VARIANTS) {
    it(`${v}: f(0)=0, f(1)=1`, () => assertBoundaries(quadratic[v]));
    it(`${v} is monotone`, () => assertMonotone(quadratic[v]));
  }
});

describe('cubic', () => {
  it('in(0.5) === 0.125', () => expect(cubic.in(0.5)).toBe(0.125));
  it('out(0.5) === 0.875', () => expect(cubic.out(0.5)).toBe(0.875));

  for (const v of VARIANTS) {
    it(`${v}: f(0)=0, f(1)=1`, () => assertBoundaries(cubic[v]));
    it(`${v} is monotone`, () => assertMonotone(cubic[v]));
  }
});

describe('quartic', () => {
  for (const v of VARIANTS) {
    it(`${v}: f(0)=0, f(1)=1`, () => assertBoundaries(quartic[v]));
    it(`${v} matches power({ power: 4 }).${v}`, () => {
      const p4 = power({ power: 4 })[v];
      for (let i = 0; i <= 20; i++) {
        expect(quartic[v](i / 20)).toBeCloseTo(p4(i / 20), 12);
      }
    });
  }
});

describe('quintic', () => {
  for (const v of VARIANTS) {
    it(`${v}: f(0)=0, f(1)=1`, () => assertBoundaries(quintic[v]));
    it(`${v} matches power({ power: 5 }).${v}`, () => {
      const p5 = power({ power: 5 })[v];
      for (let i = 0; i <= 20; i++) {
        expect(quintic[v](i / 20)).toBeCloseTo(p5(i / 20), 12);
      }
    });
  }
});

describe('power aliases match analytic implementations', () => {
  const testPoints = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];

  it('quadratic matches power({ power: 2 }) point-for-point', () => {
    for (const v of VARIANTS) {
      for (const t of testPoints) {
        expect(quadratic[v](t)).toBeCloseTo(power({ power: 2 })[v](t), 12);
      }
    }
  });

  it('cubic matches power({ power: 3 }) point-for-point', () => {
    for (const v of VARIANTS) {
      for (const t of testPoints) {
        expect(cubic[v](t)).toBeCloseTo(power({ power: 3 })[v](t), 12);
      }
    }
  });
});
