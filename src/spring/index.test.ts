import { describe, expect, it } from 'vitest';
import {
  amplitudeRatio,
  dampingRate,
  physicsSpring,
  springPhysicsFirstPeak,
} from './index';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

describe('amplitudeRatio', () => {
  it('returns 1 when totalDecay is 0 (no decay)', () => {
    expect(amplitudeRatio(0, 4.5)).toBe(1);
  });

  it('returns 0 when totalDecay is 1 (full decay)', () => {
    expect(amplitudeRatio(1, 4.5)).toBe(0);
  });

  it('returns the per-half-cycle ratio for typical values', () => {
    // 95% total decay over 4.5 effective half-cycles
    // r = 0.05^(1/3.5) ≈ 0.422
    const r = amplitudeRatio(0.95, 4.5);
    expect(r).toBeGreaterThan(0.4);
    expect(r).toBeLessThan(0.5);
    // Verify: r^(N-1) = r^3.5 should equal 0.05
    expect(Math.pow(r, 3.5)).toBeCloseTo(0.05, 6);
  });

  it('handles N <= 1 by returning finalRatio directly', () => {
    expect(amplitudeRatio(0.8, 1)).toBeCloseTo(0.2);
    expect(amplitudeRatio(0.8, 0.5)).toBeCloseTo(0.2);
  });

  it('clamps finalRatio to non-negative for N <= 1', () => {
    expect(amplitudeRatio(1.5, 1)).toBe(0);
  });

  it('higher decay produces lower ratio', () => {
    const rLow = amplitudeRatio(0.5, 4.5);
    const rHigh = amplitudeRatio(0.95, 4.5);
    expect(rHigh).toBeLessThan(rLow);
  });

  it('more half-cycles with same total decay produce higher per-cycle ratio', () => {
    // Spreading the same total decay over more cycles means less decay per cycle
    const rFew = amplitudeRatio(0.95, 2.5);
    const rMany = amplitudeRatio(0.95, 8.5);
    expect(rMany).toBeGreaterThan(rFew);
  });
});

describe('dampingRate', () => {
  it('returns 0 when r is 1 (no decay per cycle)', () => {
    expect(dampingRate(4.5, 1)).toBeCloseTo(0, 10);
  });

  it('increases with lower r (more decay per cycle)', () => {
    const gammaLow = dampingRate(4.5, 0.8);
    const gammaHigh = dampingRate(4.5, 0.2);
    expect(gammaHigh).toBeGreaterThan(gammaLow);
  });

  it('increases with more half-cycles at the same r', () => {
    const gammaFew = dampingRate(2.5, 0.5);
    const gammaMany = dampingRate(8.5, 0.5);
    expect(gammaMany).toBeGreaterThan(gammaFew);
  });

  it('satisfies the defining equation e^(−γ·π/ωd) = r', () => {
    const N = 4.5;
    const r = 0.42;
    const gamma = dampingRate(N, r);
    const omegaD = Math.PI * N;
    // e^(-gamma * pi / omegaD) should equal r
    expect(Math.exp((-gamma * Math.PI) / omegaD)).toBeCloseTo(r, 10);
  });

  it('clamps r near 0 to avoid log(0)', () => {
    const gamma = dampingRate(4.5, 0);
    expect(gamma).toBeGreaterThan(0);
    expect(Number.isFinite(gamma)).toBe(true);
  });
});

describe('springPhysicsFirstPeak', () => {
  it('returns time = 1/N where N includes phase correction', () => {
    const { time } = springPhysicsFirstPeak({ bounces: 4 });
    // N = 4.5 + phase correction (~0.085 for default decay=0.95)
    // Peak time is slightly earlier than 1/4.5
    expect(time).toBeLessThan(1 / 4.5);
    expect(time).toBeGreaterThan(1 / 5);
  });

  it('returns overshoot = r (per-half-cycle amplitude ratio)', () => {
    const config = { bounces: 4, decay: 0.95 };
    const { overshoot } = springPhysicsFirstPeak(config);
    const r = amplitudeRatio(0.95, 4.5);
    expect(overshoot).toBeCloseTo(r, 10);
  });

  it('returns { time: 0, overshoot: 0 } for critically damped (bounces=0)', () => {
    const peak = springPhysicsFirstPeak({ bounces: 0 });
    expect(peak.time).toBe(0);
    expect(peak.overshoot).toBe(0);
  });

  it('uses defaults (bounces=4, decay=0.95) when no config given', () => {
    const peak = springPhysicsFirstPeak();
    expect(peak.time).toBeLessThan(1 / 4.5);
    expect(peak.time).toBeGreaterThan(1 / 5);
    expect(peak.overshoot).toBeGreaterThan(0);
  });

  it('higher decay produces less overshoot', () => {
    const low = springPhysicsFirstPeak({ bounces: 4, decay: 0.5 });
    const high = springPhysicsFirstPeak({ bounces: 4, decay: 0.99 });
    expect(high.overshoot).toBeLessThan(low.overshoot);
  });

  it('matches actual easing function output at the first peak', () => {
    const configs = [
      { bounces: 4, decay: 0.95 },
      { bounces: 2, decay: 0.5 },
      { bounces: 6, decay: 0.99 },
      { bounces: 1, decay: 0.8 },
    ];

    for (const config of configs) {
      const { time, overshoot } = springPhysicsFirstPeak(config);
      const fn = physicsSpring(config).out;

      // The easing function at the analytically predicted peak time
      // should equal 1 + overshoot
      expect(fn(time)).toBeCloseTo(1 + overshoot, 6);
    }
  });

  it('low-bounce low-decay springs settle close to 1 by t=1', () => {
    // bounces=1, decay=30%: with a naive fixed +0.5 half-cycle offset,
    // γ is so low (~1.07) that the curve is still at ~1.08 at t=1.
    // The spring must settle within a reasonable tolerance of 1.0.
    const fn = physicsSpring({ bounces: 1, decay: 0.3 }).out;
    const nearEnd = fn(0.999);
    // Should be within 5% of 1.0 (not 8%+ above like the naive formula)
    expect(Math.abs(nearEnd - 1)).toBeLessThan(0.05);
  });

  it('the easing function derivative is ~0 at the analytical peak time', () => {
    const config = { bounces: 4, decay: 0.95 };
    const { time } = springPhysicsFirstPeak(config);
    const fn = physicsSpring(config).out;

    // Numerical derivative at peak should be near zero
    const dt = 1e-8;
    const derivative = (fn(time + dt) - fn(time - dt)) / (2 * dt);
    expect(Math.abs(derivative)).toBeLessThan(0.01);
  });
});

describe('physicsSpring (default shorthand)', () => {
  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`physicsSpring.${v}: f(0) = 0, f(1) = 1 exactly`, () => {
        expect(physicsSpring[v](0)).toBe(0);
        expect(physicsSpring[v](1)).toBe(1);
      });
    }
  });

  it('physicsSpring.out overshoots above 1', () => {
    let found = false;
    for (let i = 1; i < 100; i++) {
      if (physicsSpring.out(i / 100) > 1) {
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
  });
});

describe('physicsSpring callable API', () => {
  it('physicsSpring.out matches physicsSpring({}).out', () => {
    const custom = physicsSpring({}).out;
    for (let i = 0; i <= 20; i++) {
      expect(physicsSpring.out(i / 20)).toBeCloseTo(custom(i / 20), 10);
    }
  });

  it('physicsSpring({ bounces: 2 }) produces different curve than default', () => {
    const fn2 = physicsSpring({ bounces: 2 }).out;
    const fnDefault = physicsSpring.out;
    // Different bounce count — values should diverge in the middle
    let different = false;
    for (let i = 1; i < 99; i++) {
      if (Math.abs(fn2(i / 100) - fnDefault(i / 100)) > 1e-6) {
        different = true;
        break;
      }
    }
    expect(different).toBe(true);
  });

  it('physicsSpring(config) returns a StandardEasingFamily with all four variants', () => {
    const family = physicsSpring({ bounces: 3, decay: 0.8 });
    for (const v of VARIANTS) {
      expect(family[v](0)).toBe(0);
      expect(family[v](1)).toBe(1);
    }
  });
});

describe('physicsSpring v0 (initial velocity)', () => {
  it('v0 = 0 matches the default step response (no initial velocity)', () => {
    const defaultFn = physicsSpring({ bounces: 4, decay: 0.95 }).out;
    const withV0 = physicsSpring({ bounces: 4, decay: 0.95, v0: 0 }).out;
    for (let i = 0; i <= 20; i++) {
      expect(withV0(i / 20)).toBeCloseTo(defaultFn(i / 20), 10);
    }
  });

  it('boundary values hold: f(0) = 0, f(1) = 1', () => {
    const fn = physicsSpring({ bounces: 4, decay: 0.95, v0: 5 }).out;
    expect(fn(0)).toBe(0);
    expect(fn(1)).toBe(1);
  });

  it('initial slope approximates v0', () => {
    const v0 = 5;
    const fn = physicsSpring({ bounces: 4, decay: 0.95, v0 }).out;
    const dt = 1e-6;
    const slope = fn(dt) / dt;
    expect(slope).toBeCloseTo(v0, 0);
  });

  it('higher v0 produces more overshoot than default', () => {
    const defaultFn = physicsSpring({ bounces: 4, decay: 0.95 }).out;
    const fastFn = physicsSpring({ bounces: 4, decay: 0.95, v0: 10 }).out;

    let maxDefault = 0;
    let maxFast = 0;
    for (let i = 0; i <= 100; i++) {
      maxDefault = Math.max(maxDefault, defaultFn(i / 100));
      maxFast = Math.max(maxFast, fastFn(i / 100));
    }
    expect(maxFast).toBeGreaterThan(maxDefault);
  });

  it('negative v0 starts moving backward (curve dips below 0 initially)', () => {
    const fn = physicsSpring({ bounces: 4, decay: 0.95, v0: -5 }).out;
    // With negative initial velocity, the curve should go below 0 near the start
    const earlyValue = fn(0.01);
    expect(earlyValue).toBeLessThan(0);
  });

  it('non-oscillating bounces=0 with v0 still has f(0)=0, f(1)=1', () => {
    const fn = physicsSpring({ bounces: 0, v0: 5 }).out;
    expect(fn(0)).toBe(0);
    expect(fn(1)).toBe(1);
  });

  it('bounces=0 initial slope approximates v0', () => {
    const v0 = 8;
    const fn = physicsSpring({ bounces: 0, v0 }).out;
    const dt = 1e-6;
    const slope = fn(dt) / dt;
    expect(slope).toBeCloseTo(v0, 0);
  });
});
