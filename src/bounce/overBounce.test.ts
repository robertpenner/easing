import { describe, expect, it } from 'vitest';
import { createOverBounceOut, overBounce } from './overBounce';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

function sampleFn(fn: (t: number) => number, count = 500): number[] {
  return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
}

// ──────────────────────────────────────────────────────────────────────────────
//  Boundary invariants
// ──────────────────────────────────────────────────────────────────────────────

describe('overBounce boundary values', () => {
  for (const v of VARIANTS) {
    it(`overBounce.${v}: f(0) = 0, f(1) = 1 exactly`, () => {
      expect(overBounce[v](0)).toBe(0);
      expect(overBounce[v](1)).toBe(1);
    });
  }

  it('overBounce.out with various configs: f(0) = 0 and f(1) = 1', () => {
    const configs = [
      {},
      { overshoot: 0.1 },
      { overshoot: 0.8 },
      { bounces: 0 },
      { bounces: 0, overshoot: 0.5 },
      { bounces: 6, decay: 0.9 },
      { v0: 3.0 },
      { v0: 8.0 },
    ] as const;
    for (const cfg of configs) {
      const fn = createOverBounceOut(cfg);
      expect(fn(0), JSON.stringify(cfg)).toBe(0);
      expect(fn(1), JSON.stringify(cfg)).toBe(1);
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────────
//  Overshoot: curve must exceed 1 during the arc phase
// ──────────────────────────────────────────────────────────────────────────────

describe('overBounce.out overshoots above 1', () => {
  it('default config peaks above 1', () => {
    const vals = sampleFn(overBounce.out);
    expect(Math.max(...vals)).toBeGreaterThan(1);
  });

  it('peak is close to 1 + overshoot in overshoot mode', () => {
    for (const overshoot of [0.1, 0.3, 0.5, 0.8]) {
      const fn = createOverBounceOut({ overshoot, bounces: 0 });
      const peak = Math.max(...sampleFn(fn, 2000));
      // With bounces = 0, the full arc is visible — peak should match closely
      expect(peak).toBeCloseTo(1 + overshoot, 1);
    }
  });

  it('peak matches v0-derived overshoot in v0 mode', () => {
    for (const v0 of [2.5, 4.0, 7.0]) {
      const expectedP = (v0 * v0) / (4 * (v0 - 1)) - 1;
      const fn = createOverBounceOut({ v0, bounces: 0 });
      const peak = Math.max(...sampleFn(fn, 2000));
      expect(peak).toBeCloseTo(1 + expectedP, 1);
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────────
//  Bounces stay above 1
// ──────────────────────────────────────────────────────────────────────────────

describe('overBounce.out bounce phase stays at or above 1', () => {
  it('values never dip below 1 after the arc peaks', () => {
    const fn = createOverBounceOut({ overshoot: 0.3, bounces: 3, decay: 0.6 });
    let passedPeak = false;
    for (let i = 0; i <= 2000; i++) {
      const v = fn(i / 2000);
      if (v > 1.1) passedPeak = true;
      // After the peak the easing must stay at or above 1 until the very end
      if (passedPeak && i < 2000) {
        expect(v).toBeGreaterThanOrEqual(1 - 1e-9);
      }
    }
    expect(passedPeak).toBe(true);
  });

  it('zero bounces: curve stays at or above 1 after peak', () => {
    const fn = createOverBounceOut({ overshoot: 0.4, bounces: 0 });
    let passedPeak = false;
    for (let i = 0; i <= 2000; i++) {
      const v = fn(i / 2000);
      if (v > 1.1) passedPeak = true;
      if (passedPeak && i < 2000) {
        expect(v).toBeGreaterThanOrEqual(1 - 1e-9);
      }
    }
    expect(passedPeak).toBe(true);
  });
});

// ──────────────────────────────────────────────────────────────────────────────
//  More bounces → more local extrema
// ──────────────────────────────────────────────────────────────────────────────

describe('overBounce bounce count reflects in curve shape', () => {
  function countReversals(vals: number[]): number {
    let count = 0;
    for (let i = 1; i < vals.length - 1; i++) {
      const up = vals[i] > vals[i - 1];
      const nextUp = vals[i + 1] > vals[i];
      if (up !== nextUp) count++;
    }
    return count;
  }

  it('more bounces produce more local extrema', () => {
    const few = sampleFn(createOverBounceOut({ bounces: 1 }));
    const many = sampleFn(createOverBounceOut({ bounces: 5 }));
    expect(countReversals(many)).toBeGreaterThan(countReversals(few));
  });

  it('zero bounces: only the arc peak (1 reversal)', () => {
    const fn = createOverBounceOut({ bounces: 0 });
    const reversals = countReversals(sampleFn(fn));
    // Arc goes up then comes down: exactly one peak
    expect(reversals).toBe(1);
  });
});

// ──────────────────────────────────────────────────────────────────────────────
//  v0 mode
// ──────────────────────────────────────────────────────────────────────────────

describe('overBounce v0 mode', () => {
  it('v0 ≤ 2 throws RangeError', () => {
    expect(() => createOverBounceOut({ v0: 2 })).toThrow(RangeError);
    expect(() => createOverBounceOut({ v0: 1.5 })).toThrow(RangeError);
    expect(() => createOverBounceOut({ v0: -1 })).toThrow(RangeError);
  });

  it('v0 just above 2 produces a very small overshoot', () => {
    const fn = createOverBounceOut({ v0: 2.01, bounces: 0 });
    const peak = Math.max(...sampleFn(fn, 2000));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.05);
  });

  it('high v0 produces a large overshoot', () => {
    const fn = createOverBounceOut({ v0: 10, bounces: 0 });
    const peak = Math.max(...sampleFn(fn, 2000));
    expect(peak).toBeGreaterThan(2);
  });
});

// ──────────────────────────────────────────────────────────────────────────────
//  Callable API
// ──────────────────────────────────────────────────────────────────────────────

describe('overBounce callable API', () => {
  it('overBounce.out matches overBounce({}).out', () => {
    const custom = overBounce({}).out;
    for (let i = 0; i <= 50; i++) {
      expect(overBounce.out(i / 50)).toBeCloseTo(custom(i / 50), 10);
    }
  });

  it('overBounce(config) returns a StandardEasingFamily with all four variants', () => {
    const family = overBounce({ overshoot: 0.4, bounces: 2, decay: 0.7 });
    for (const v of VARIANTS) {
      expect(family[v](0)).toBe(0);
      expect(family[v](1)).toBe(1);
    }
  });

  it('overBounce.in(t) ≈ 1 - overBounce.out(1 - t) (reverse relationship)', () => {
    for (let i = 1; i <= 99; i++) {
      const t = i / 100;
      expect(overBounce.in(t)).toBeCloseTo(1 - overBounce.out(1 - t), 10);
    }
  });

  it('overBounce.inOut passes through 0.5 at t=0.5', () => {
    expect(overBounce.inOut(0.5)).toBeCloseTo(0.5, 5);
  });

  it('overBounce.inOut complement symmetry: f(t) + f(1-t) ≈ 1', () => {
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(overBounce.inOut(t) + overBounce.inOut(1 - t)).toBeCloseTo(1, 10);
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────────
//  Overshoot mode: pinned peak contract
// ──────────────────────────────────────────────────────────────────────────────

describe('overBounce overshoot mode pins the peak', () => {
  it.each([0.1, 0.2, 0.4, 0.7, 1.0])(
    'overshoot=%s: peak ≈ 1 + overshoot',
    overshoot => {
      const fn = createOverBounceOut({ overshoot, bounces: 0 });
      const peak = Math.max(...sampleFn(fn, 2000));
      expect(peak).toBeCloseTo(1 + overshoot, 2);
    },
  );
});
