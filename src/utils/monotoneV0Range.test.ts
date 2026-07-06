import { describe, expect, it } from 'vitest';
import { monotoneV0Range, monotoneV0RangeOf } from './monotoneV0Range';
import { withV0 } from './withV0';

const t3: (t: number) => number = t => t * t * t;

/** Sampled monotonicity check on [0, 1]. */
function isMonotone(f: (t: number) => number, samples = 2048): boolean {
  let prev = f(0);
  for (let i = 1; i <= samples; i++) {
    const cur = f(i / samples);
    if (cur < prev - 1e-12) return false;
    prev = cur;
  }
  return true;
}

describe('monotoneV0Range (closed form from velocity extremes)', () => {
  // Derivation: g = withV0(f, v0) has g'(t) = v0 + (1 − v0)·f'(t).
  // As a gain-blend: g = u + (1 − v0)·p with p = f − u, so g is monotone iff
  // (1 − v0)·p' ≥ −1 everywhere — the monotonicity criterion.
  // With f' ∈ [m, M]: v0 ∈ [−m/(1−m), M/(M−1)] (±∞ when m ≥ 1 / M ≤ 1).

  it('power cubic (m=0, M=3): range is [0, 1.5]', () => {
    const range = monotoneV0Range({ minVelocity: 0, maxVelocity: 3 });
    expect(range.min).toBeCloseTo(0, 12);
    expect(range.max).toBeCloseTo(1.5, 12);
  });

  it('smoothstep-like extremes (m=0, M=1.5): range is [0, 3]', () => {
    const range = monotoneV0Range({ minVelocity: 0, maxVelocity: 1.5 });
    expect(range.min).toBeCloseTo(0, 12);
    expect(range.max).toBeCloseTo(3, 12);
  });

  it('identity velocity (m=M=1): unbounded both ways', () => {
    const range = monotoneV0Range({ minVelocity: 1, maxVelocity: 1 });
    expect(range.min).toBe(Number.NEGATIVE_INFINITY);
    expect(range.max).toBe(Number.POSITIVE_INFINITY);
  });

  it('mild easing with m=0.5, M=1: min = −1, no upper bound', () => {
    const range = monotoneV0Range({ minVelocity: 0.5, maxVelocity: 1 });
    expect(range.min).toBeCloseTo(-1, 12);
    expect(range.max).toBe(Number.POSITIVE_INFINITY);
  });

  it('bounds are sharp for the cubic: inside stays monotone, outside backtracks', () => {
    expect(isMonotone(withV0(t3, 1.5))).toBe(true);
    expect(isMonotone(withV0(t3, 0))).toBe(true);
    expect(isMonotone(withV0(t3, 1.55))).toBe(false);
    expect(isMonotone(withV0(t3, -0.05))).toBe(false);
  });
});

describe('monotoneV0RangeOf (sampled velocity extremes)', () => {
  it('recovers the cubic range [0, 1.5] approximately', () => {
    const range = monotoneV0RangeOf(t3);
    expect(range.min).toBeCloseTo(0, 3);
    expect(range.max).toBeCloseTo(1.5, 2);
  });
});

describe('withV0 is a gain-blend', () => {
  it('withV0(f, v0)(t) = t + (1 − v0)·(f(t) − t) at sampled points', () => {
    // The gain identity: withV0 ≡ gain-blend with k = 1 − v0
    // (gain(f, k) = u + k·(f − u)).
    for (const v0 of [-0.5, 0, 0.3, 1, 1.5]) {
      const g = withV0(t3, v0);
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        expect(g(t)).toBeCloseTo(t + (1 - v0) * (t3(t) - t), 12);
      }
    }
  });
});
