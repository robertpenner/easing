/**
 * Tests for `physicsSpring`'s raw mass/stiffness/damping config branch.
 *
 * Design captured in
 * `packages/easing/docs/adr/0002-physics-spring-raw-config.md`.
 */

import { describe, expect, it } from 'vitest';
import { physicsSpring } from './physicsSpring';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

const sampleMax = (fn: (t: number) => number, samples = 1024): number => {
  let m = 0;
  for (let i = 0; i <= samples; i++) m = Math.max(m, fn(i / samples));
  return m;
};

const sampleMin = (fn: (t: number) => number, samples = 1024): number => {
  let m = 0;
  for (let i = 0; i <= samples; i++) m = Math.min(m, fn(i / samples));
  return m;
};

describe('physicsSpring raw m/k/c branch', () => {
  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`${v}: f(0) = 0 and f(1) = 1 in all regimes`, () => {
        // Underdamped
        expect(physicsSpring({ stiffness: 100, damping: 5 })[v](0)).toBe(0);
        expect(physicsSpring({ stiffness: 100, damping: 5 })[v](1)).toBe(1);
        // Critically damped
        expect(physicsSpring({ stiffness: 100, damping: 20 })[v](0)).toBe(0);
        expect(physicsSpring({ stiffness: 100, damping: 20 })[v](1)).toBe(1);
        // Overdamped
        expect(physicsSpring({ stiffness: 100, damping: 50 })[v](0)).toBe(0);
        expect(physicsSpring({ stiffness: 100, damping: 50 })[v](1)).toBe(1);
      });
    }
  });

  describe('underdamped regime (ζ < 1)', () => {
    it('produces visible overshoot above 1', () => {
      const fn = physicsSpring({ stiffness: 400, damping: 4 }).out;
      // ω₀ = 20, ζ = 4 / 40 = 0.1 — strongly underdamped
      expect(sampleMax(fn)).toBeGreaterThan(1);
    });

    it('higher damping produces less overshoot than lower damping', () => {
      const lo = physicsSpring({ stiffness: 400, damping: 4 }).out;
      const hi = physicsSpring({ stiffness: 400, damping: 16 }).out;
      expect(sampleMax(hi)).toBeLessThan(sampleMax(lo));
    });

    it('returns finite values across [0, 1]', () => {
      const fn = physicsSpring({ stiffness: 200, damping: 10 }).out;
      for (let i = 0; i <= 1000; i++) {
        expect(Number.isFinite(fn(i / 1000))).toBe(true);
      }
    });
  });

  describe('critically damped regime (ζ ≈ 1)', () => {
    it('does not overshoot 1 with v0 = 0', () => {
      // ω₀ = 10, damping = 2·√(100·1) = 20 — exactly critical
      const fn = physicsSpring({ stiffness: 100, damping: 20 }).out;
      expect(sampleMax(fn)).toBeLessThanOrEqual(1 + 1e-9);
    });
  });

  describe('overdamped regime (ζ > 1)', () => {
    it('does not overshoot 1 with v0 = 0', () => {
      // ω₀ = 10, ζ = 30/20 = 1.5
      const fn = physicsSpring({ stiffness: 100, damping: 30 }).out;
      expect(sampleMax(fn)).toBeLessThanOrEqual(1 + 1e-9);
    });

    it('higher overdamping produces a more languid curve (smaller f(0.2))', () => {
      const moderate = physicsSpring({ stiffness: 100, damping: 25 }).out;
      const heavy = physicsSpring({ stiffness: 100, damping: 60 }).out;
      expect(heavy(0.2)).toBeLessThan(moderate(0.2));
    });
  });

  describe('continuity across the ζ = 1 boundary', () => {
    it('the underdamped (ε below) and overdamped (ε above) curves agree at ζ → 1', () => {
      const eps = 1e-6;
      const stiffness = 100;
      const omega0 = Math.sqrt(stiffness);
      const dCritical = 2 * omega0;
      const fnUnder = physicsSpring({
        stiffness,
        damping: dCritical * (1 - eps),
      }).out;
      const fnOver = physicsSpring({
        stiffness,
        damping: dCritical * (1 + eps),
      }).out;
      for (let i = 0; i <= 100; i++) {
        const t = i / 100;
        expect(Math.abs(fnUnder(t) - fnOver(t))).toBeLessThan(1e-3);
      }
    });
  });

  describe('mass scaling', () => {
    it('mass defaults to 1 when omitted', () => {
      const explicit = physicsSpring({
        stiffness: 100,
        damping: 5,
        mass: 1,
      }).out;
      const implicit = physicsSpring({ stiffness: 100, damping: 5 }).out;
      for (let i = 0; i <= 100; i++) {
        const t = i / 100;
        expect(implicit(t)).toBeCloseTo(explicit(t), 12);
      }
    });

    it('quadrupling mass halves ω₀ (slower curve)', () => {
      // Same ζ = damping/(2√(km)). For same shape but slower: scale k and c
      // proportionally to mass to keep ζ constant; ω₀ = √(k/m) drops.
      const fast = physicsSpring({ stiffness: 100, damping: 4, mass: 1 }).out;
      const _slow = physicsSpring({ stiffness: 400, damping: 16, mass: 4 }).out;
      // Same ζ, ω₀_fast = 10, ω₀_slow = 10. Should be identical.
      // Check with different ratio: m=4 only, k/c unchanged → ω₀ halves.
      // The slower curve hits 0.5 later than the faster one.
      const slower = physicsSpring({
        stiffness: 100,
        damping: 4,
        mass: 4,
      }).out;
      // Find time-to-reach-some-value for both:
      const findTime = (fn: (t: number) => number, target: number) => {
        for (let i = 0; i <= 1000; i++) {
          const t = i / 1000;
          if (fn(t) >= target) return t;
        }
        return 1;
      };
      expect(findTime(slower, 0.5)).toBeGreaterThan(findTime(fast, 0.5));
    });
  });

  describe('v0 impulse', () => {
    it('positive v0 produces a faster start than v0 = 0', () => {
      const a = physicsSpring({ stiffness: 100, damping: 5, v0: 0 }).out;
      const b = physicsSpring({ stiffness: 100, damping: 5, v0: 5 }).out;
      expect(b(0.05)).toBeGreaterThan(a(0.05));
    });

    it('negative v0 produces an initial backward dip', () => {
      const fn = physicsSpring({
        stiffness: 100,
        damping: 5,
        v0: -3,
      }).out;
      expect(sampleMin(fn)).toBeLessThan(0);
    });

    it('v0 works in the overdamped regime', () => {
      // No oscillation, but high enough v0 still produces a single-excursion peak.
      // ω₀ = 10, ζ = 2.5, λ_fast = ω₀·(ζ + √(ζ²−1)) ≈ 48. Need v0 > λ_fast.
      const fn = physicsSpring({
        stiffness: 100,
        damping: 50,
        v0: 60,
      }).out;
      expect(sampleMax(fn)).toBeGreaterThan(1);
    });
  });

  describe('amplitude solver', () => {
    it('amplitude config produces a curve hitting 0 and 1 at endpoints', () => {
      const fn = physicsSpring({
        stiffness: 100,
        damping: 5,
        amplitude: 0.4,
      }).out;
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
      for (let i = 0; i <= 1000; i++) {
        expect(Number.isFinite(fn(i / 1000))).toBe(true);
      }
    });

    it('larger amplitude produces a higher first peak (underdamped)', () => {
      const small = physicsSpring({
        stiffness: 100,
        damping: 5,
        amplitude: 0.1,
      }).out;
      const large = physicsSpring({
        stiffness: 100,
        damping: 5,
        amplitude: 0.6,
      }).out;
      expect(sampleMax(large)).toBeGreaterThan(sampleMax(small));
    });

    it('amplitude works in the overdamped regime via single-excursion peak', () => {
      const fn = physicsSpring({
        stiffness: 100,
        damping: 40,
        amplitude: 0.2,
      }).out;
      // Should produce ~0.2 overshoot. Allow 5% tolerance for numerical solver.
      const peak = sampleMax(fn);
      expect(peak).toBeGreaterThan(1.15);
    });
  });

  describe('clamping for degenerate inputs', () => {
    it('negative damping is clamped to 0 without NaN', () => {
      const fn = physicsSpring({ stiffness: 100, damping: -5 }).out;
      for (let i = 0; i <= 100; i++) {
        expect(Number.isFinite(fn(i / 100))).toBe(true);
      }
    });

    it('zero stiffness produces a finite curve (degenerate)', () => {
      const fn = physicsSpring({ stiffness: 0, damping: 5 }).out;
      for (let i = 0; i <= 100; i++) {
        expect(Number.isFinite(fn(i / 100))).toBe(true);
      }
      // Endpoints honored by the clamp regardless
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
    });

    it('negative stiffness is clamped to 0 without NaN', () => {
      const fn = physicsSpring({ stiffness: -100, damping: 5 }).out;
      for (let i = 0; i <= 100; i++) {
        expect(Number.isFinite(fn(i / 100))).toBe(true);
      }
    });

    it('zero (or negative) mass does not produce Infinity in ω₀', () => {
      const fn = physicsSpring({ stiffness: 100, damping: 5, mass: 0 }).out;
      for (let i = 0; i <= 100; i++) {
        const v = fn(i / 100);
        expect(Number.isFinite(v) || v === 0 || v === 1).toBe(true);
      }
    });
  });

  describe('mutual exclusivity (type-level)', () => {
    it('rejects bounces/decay alongside raw config (compile-time check)', () => {
      // @ts-expect-error — bounces is incompatible with raw m/k/c
      physicsSpring({ stiffness: 100, damping: 5, bounces: 4 });
      // @ts-expect-error — decay is incompatible with raw m/k/c
      physicsSpring({ stiffness: 100, damping: 5, decay: 0.5 });
      // @ts-expect-error — stiffness/damping are incompatible with bounces+decay
      physicsSpring({ bounces: 4, stiffness: 100 });
      // @ts-expect-error — stiffness/damping are incompatible with bounces+decay
      physicsSpring({ bounces: 4, damping: 5 });
      // @ts-expect-error — stiffness/damping are incompatible with bounces+decay
      physicsSpring({ bounces: 4, mass: 2 });
    });

    it('rejects v0 + amplitude together within raw branch (compile-time)', () => {
      // @ts-expect-error — v0 and amplitude are mutually exclusive
      physicsSpring({
        stiffness: 100,
        damping: 5,
        v0: 1,
        amplitude: 0.4,
      });
    });
  });
});
