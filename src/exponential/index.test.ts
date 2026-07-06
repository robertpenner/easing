import { describe, expect, it } from 'vitest';
import {
  getExponentialEaseOutEndSlope,
  getExponentialEaseOutMetadata,
  getExponentialEaseOutStartSlope,
  makeExponentialEaseOut,
} from '.';

describe('makeExponentialEaseOut', () => {
  describe('decay = 0 (linear)', () => {
    const ease = makeExponentialEaseOut(0);

    it('returns 0 at t=0', () => expect(ease(0)).toBe(0));
    it('returns 1 at t=1', () => expect(ease(1)).toBe(1));
    it('returns t for intermediate values', () => {
      expect(ease(0.25)).toBeCloseTo(0.25);
      expect(ease(0.5)).toBeCloseTo(0.5);
      expect(ease(0.75)).toBeCloseTo(0.75);
    });
  });

  describe('decay = 1 (step-like limit)', () => {
    const ease = makeExponentialEaseOut(1);

    it('returns 0 at t=0', () => expect(ease(0)).toBe(0));
    it('returns 1 at t=1', () => expect(ease(1)).toBe(1));
    it('returns 1 for any t > 0', () => {
      expect(ease(0.001)).toBe(1);
      expect(ease(0.5)).toBe(1);
      expect(ease(0.999)).toBe(1);
    });
    it('propagates NaN', () => expect(ease(NaN)).toBeNaN());
  });

  describe('typical decay = 0.99', () => {
    const ease = makeExponentialEaseOut(0.99);

    it('returns 0 at t=0', () => expect(ease(0)).toBe(0));
    it('returns 1 at t=1', () => expect(ease(1)).toBe(1));
    it('progresses quickly then slows (ease-out shape)', () => {
      const mid = ease(0.5);
      expect(mid).toBeGreaterThan(0.5);
      expect(mid).toBeLessThan(1);
    });
  });

  describe('endpoint exactness', () => {
    const decayValues = [0, 0.1, 0.5, 0.9, 0.99, 0.999, 1];
    for (const d of decayValues) {
      it(`f(0) === 0 for decay=${d}`, () =>
        expect(makeExponentialEaseOut(d)(0)).toBe(0));
      it(`f(1) === 1 for decay=${d}`, () =>
        expect(makeExponentialEaseOut(d)(1)).toBe(1));
    }
  });

  describe('monotonicity', () => {
    const decayValues = [0, 0.1, 0.5, 0.9, 0.99, 1];
    const steps = 100;

    for (const d of decayValues) {
      it(`monotonically increasing for decay=${d}`, () => {
        const ease = makeExponentialEaseOut(d);
        let prev = ease(0);
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const curr = ease(t);
          expect(curr).toBeGreaterThanOrEqual(prev);
          prev = curr;
        }
      });
    }
  });

  describe('NaN propagation', () => {
    it('NaN decay propagates through the easing function', () => {
      const ease = makeExponentialEaseOut(NaN);
      expect(ease(0.5)).toBeNaN();
    });

    it('NaN t propagates for typical decay', () => {
      const ease = makeExponentialEaseOut(0.99);
      expect(ease(NaN)).toBeNaN();
    });

    it('NaN t propagates for decay=0 (linear)', () => {
      const ease = makeExponentialEaseOut(0);
      expect(ease(NaN)).toBeNaN();
    });
  });

  describe('out-of-range t behavior', () => {
    const ease = makeExponentialEaseOut(0.99);

    it('t < 0 does not clamp', () => {
      expect(ease(-0.5)).not.toBe(0);
    });

    it('t > 1 does not clamp', () => {
      expect(ease(1.5)).not.toBe(1);
    });
  });

  describe('construction-time clamping', () => {
    it('clamps negative decay to 0 (linear)', () => {
      const ease = makeExponentialEaseOut(-0.5);
      expect(ease(0.5)).toBeCloseTo(0.5);
    });

    it('clamps decay > 1 to 1 (step)', () => {
      const ease = makeExponentialEaseOut(2);
      expect(ease(0.5)).toBe(1);
    });
  });
});

describe('getExponentialEaseOutStartSlope', () => {
  it('returns 1 for decay=0', () => {
    expect(getExponentialEaseOutStartSlope(0)).toBe(1);
  });

  it('returns a value > 1 for typical decay', () => {
    expect(getExponentialEaseOutStartSlope(0.99)).toBeGreaterThan(1);
  });
});

describe('getExponentialEaseOutEndSlope', () => {
  it('returns 1 for decay=0 (linear)', () => {
    expect(getExponentialEaseOutEndSlope(0)).toBe(1);
  });

  it('returns a value < startSlope for typical decay', () => {
    const decay = 0.99;
    const start = getExponentialEaseOutStartSlope(decay);
    const end = getExponentialEaseOutEndSlope(decay);
    expect(end).toBeLessThan(start);
    expect(end).toBeGreaterThan(0);
  });

  it('satisfies endSlope = (1 - decay) * startSlope', () => {
    const decay = 0.75;
    const start = getExponentialEaseOutStartSlope(decay);
    const end = getExponentialEaseOutEndSlope(decay);
    expect(end).toBeCloseTo((1 - decay) * start);
  });
});

describe('getExponentialEaseOutMetadata', () => {
  it('returns correct metadata for decay=0.99', () => {
    const meta = getExponentialEaseOutMetadata(0.99);
    expect(meta.decay).toBe(0.99);
    expect(meta.retainedVelocity).toBeCloseTo(0.01);
    expect(meta.negK).toBeCloseTo(Math.log1p(-0.99));
    expect(meta.k).toBeCloseTo(-Math.log1p(-0.99));
    expect(meta.startSlope).toBeCloseTo(-Math.log1p(-0.99) / 0.99);
    expect(meta.endSlope).toBeCloseTo(0.01 * meta.startSlope);
  });
});
