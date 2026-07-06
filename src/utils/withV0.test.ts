import { describe, expect, it } from 'vitest';
import { withV0, withV0Family, withV0FamilyFactory } from './withV0';

const t2: (t: number) => number = t => t * t;
const t3: (t: number) => number = t => t * t * t;

describe('withV0', () => {
  it('v0 = 0 returns the easeIn function unchanged (reference equality)', () => {
    expect(withV0(t2, 0)).toBe(t2);
  });

  it('preserves boundaries f(0)=0, f(1)=1 across v0 values', () => {
    for (const v0 of [-0.5, 0, 0.5, 1, 1.5]) {
      const f = withV0(t2, v0);
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    }
  });

  it('v0 = 1 collapses any easeIn to the identity', () => {
    const f = withV0(t3, 1);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(f(t)).toBeCloseTo(t, 12);
    }
  });

  it('initial slope equals v0 when easeIn has natural slope 0', () => {
    // The sampled slope `f(eps)/eps` has O(eps) bias from the second-order
    // term — for f(t) = v0·t + (1−v0)·t², f(eps)/eps = v0 + (1−v0)·eps.
    // Pick eps small enough that the bias fits the tolerance.
    const eps = 1e-8;
    for (const v0 of [-0.5, 0.25, 0.5, 0.75, 1.5]) {
      const f = withV0(t2, v0);
      expect(f(eps) / eps).toBeCloseTo(v0, 6);
    }
  });

  it('negative v0 produces values below 0 in the interior', () => {
    const f = withV0(t2, -0.5);
    let minVal = 0;
    for (let i = 0; i <= 100; i++) minVal = Math.min(minVal, f(i / 100));
    expect(minVal).toBeLessThan(0);
  });

  it('matches the closed-form blend at sampled points', () => {
    const v0 = 0.3;
    const f = withV0(t3, v0);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(f(t)).toBeCloseTo(v0 * t + (1 - v0) * (t * t * t), 12);
    }
  });
});

describe('withV0Family', () => {
  it('returns an object with all four variants', () => {
    const family = withV0Family({ easeIn: t2, v0: 0.5 });
    expect(typeof family.in).toBe('function');
    expect(typeof family.out).toBe('function');
    expect(typeof family.inOut).toBe('function');
    expect(typeof family.outIn).toBe('function');
  });

  it('all variants preserve boundaries f(0)=0, f(1)=1', () => {
    const family = withV0Family({ easeIn: t2, v0: 0.4 });
    for (const fn of [family.in, family.out, family.inOut, family.outIn]) {
      expect(fn(0)).toBeCloseTo(0, 12);
      expect(fn(1)).toBeCloseTo(1, 12);
    }
  });

  it('family.in applies withV0 to the supplied easeIn', () => {
    const v0 = 0.3;
    const family = withV0Family({ easeIn: t3, v0 });
    const expected = withV0(t3, v0);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(family.in(t)).toBeCloseTo(expected(t), 12);
    }
  });

  it('family.out is the reverse of family.in', () => {
    const family = withV0Family({ easeIn: t2, v0: 0.5 });
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(family.out(t)).toBeCloseTo(1 - family.in(1 - t), 12);
    }
  });

  it('family.inOut is symmetric about t=0.5', () => {
    const family = withV0Family({ easeIn: t2, v0: 0.4 });
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(family.inOut(t)).toBeCloseTo(1 - family.inOut(1 - t), 12);
    }
  });
});

describe('withV0FamilyFactory', () => {
  const t2factory = ({ power }: { power: number }) => {
    const easeIn = (t: number) => Math.pow(t, power);
    return {
      in: easeIn,
      out: (t: number) => 1 - easeIn(1 - t),
      inOut: (t: number) =>
        t < 0.5 ? easeIn(2 * t) / 2 : 1 - easeIn(2 - 2 * t) / 2,
      outIn: (t: number) =>
        t < 0.5 ? (1 - easeIn(1 - 2 * t)) / 2 : (1 + easeIn(2 * t - 1)) / 2,
    };
  };

  it('returns a callable factory', () => {
    const powerWithV0 = withV0FamilyFactory(t2factory);
    expect(typeof powerWithV0).toBe('function');
  });

  it('produced factory returns a StandardEasingFamily', () => {
    const powerWithV0 = withV0FamilyFactory(t2factory);
    const family = powerWithV0({ power: 2, v0: 0.3 });
    expect(typeof family.in).toBe('function');
    expect(typeof family.out).toBe('function');
    expect(typeof family.inOut).toBe('function');
    expect(typeof family.outIn).toBe('function');
  });

  it('v0 = 0 produces the same values as the base factory', () => {
    const powerWithV0 = withV0FamilyFactory(t2factory);
    const base = t2factory({ power: 3 });
    const derived = powerWithV0({ power: 3, v0: 0 });
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(derived.in(t)).toBeCloseTo(base.in(t), 12);
    }
  });

  it('applies withV0 blend matching manual construction', () => {
    const powerWithV0 = withV0FamilyFactory(t2factory);
    const v0 = 0.4;
    const powerValue = 3;
    const derived = powerWithV0({ power: powerValue, v0 });
    const expected = withV0(t2factory({ power: powerValue }).in, v0);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(derived.in(t)).toBeCloseTo(expected(t), 12);
    }
  });

  it('all variants preserve boundaries f(0)=0, f(1)=1', () => {
    const powerWithV0 = withV0FamilyFactory(t2factory);
    const family = powerWithV0({ power: 2, v0: 0.5 });
    for (const fn of [family.in, family.out, family.inOut, family.outIn]) {
      expect(fn(0)).toBeCloseTo(0, 12);
      expect(fn(1)).toBeCloseTo(1, 12);
    }
  });

  it('omitting v0 defaults to 0 (pure base family)', () => {
    const powerWithV0 = withV0FamilyFactory(t2factory);
    const base = t2factory({ power: 2 });
    const derived = powerWithV0({ power: 2 });
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      expect(derived.in(t)).toBeCloseTo(base.in(t), 12);
    }
  });
});
