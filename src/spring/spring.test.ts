import { describe, expect, it } from 'vitest';
import {
  spring,
  springAmplitudeToOvershoot,
  springAmplitudeToV0,
  springOvershootToAmplitude,
  springV0ToAmplitude,
} from './spring';
import { DEFAULT_OVERSHOOT } from './springConstants';

const VARIANTS = ['in', 'out', 'inOut', 'outIn'] as const;

describe('spring (bidirectional oscillation)', () => {
  describe('defaults and fallback order', () => {
    it('spring.out default equals spring({ overshoot: DEFAULT_OVERSHOOT }) — not amplitude 0.25', () => {
      const defaultFn = spring.out;
      const overshootFn = spring({
        overshoot: DEFAULT_OVERSHOOT,
        bounces: 4,
        decay: 0.95,
      }).out;
      for (let i = 0; i <= 100; i++) {
        expect(defaultFn(i / 100)).toBeCloseTo(overshootFn(i / 100), 10);
      }
    });

    it('spring({}) equals spring.out (zero-arg call uses same defaults)', () => {
      const emptyFn = spring({} as Parameters<typeof spring>[0]).out;
      for (let i = 0; i <= 100; i++) {
        expect(emptyFn(i / 100)).toBeCloseTo(spring.out(i / 100), 10);
      }
    });

    it('overshoot branch takes priority over the default', () => {
      const fn = spring({ overshoot: 0.5, bounces: 2, decay: 0.5 }).out;
      const expected = spring({ overshoot: 0.5, bounces: 2, decay: 0.5 }).out;
      let max = 0;
      for (let i = 0; i <= 5000; i++) max = Math.max(max, fn(i / 5000));
      expect(max).toBeCloseTo(1.5, 2);
      for (let i = 0; i <= 100; i++) {
        expect(fn(i / 100)).toBeCloseTo(expected(i / 100), 10);
      }
    });

    it('amplitude branch is used when amplitude is explicitly supplied', () => {
      const withAmp = spring({ amplitude: 0.4, bounces: 2, decay: 0.5 }).out;
      const withOvr = spring({ overshoot: 0.4, bounces: 2, decay: 0.5 }).out;
      // They should differ because amplitude ≠ overshoot/M
      let differs = false;
      for (let i = 1; i < 100; i++) {
        if (Math.abs(withAmp(i / 100) - withOvr(i / 100)) > 1e-6) {
          differs = true;
          break;
        }
      }
      expect(differs).toBe(true);
    });

    it('v0 branch takes priority over amplitude and overshoot', () => {
      const withV0 = spring({ v0: 5, bounces: 2, decay: 0.5 }).out;
      const amp = springV0ToAmplitude(5, 2);
      const withAmp = spring({ amplitude: amp, bounces: 2, decay: 0.5 }).out;
      for (let i = 0; i <= 100; i++) {
        expect(withV0(i / 100)).toBeCloseTo(withAmp(i / 100), 10);
      }
    });
  });

  describe('boundary values', () => {
    for (const v of VARIANTS) {
      it(`spring.${v}: f(0) = 0, f(1) = 1 exactly`, () => {
        expect(spring[v](0)).toBe(0);
        expect(spring[v](1)).toBe(1);
      });
    }
  });

  it('spring.out overshoots above 1', () => {
    let found = false;
    for (let i = 1; i < 100; i++) {
      if (spring.out(i / 100) > 1) {
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
  });

  it('overshoots above 1 with various configurations', () => {
    const configs = [
      { bounces: 1, decay: 0.5 },
      { bounces: 2, decay: 0.3 },
      { bounces: 4, decay: 0.9 },
      { v0: 5, bounces: 2 },
    ];
    for (const config of configs) {
      const fn = spring(config).out;
      let found = false;
      for (let i = 1; i < 200; i++) {
        if (fn(i / 200) > 1) {
          found = true;
          break;
        }
      }
      expect(
        found,
        `expected overshoot with config ${JSON.stringify(config)}`,
      ).toBe(true);
    }
  });

  it('cruise phase is monotonically increasing (default config)', () => {
    let prev = 0;
    for (let i = 1; i <= 100; i++) {
      const t = i / 500;
      const val = spring.out(t);
      if (val >= 1) break;
      expect(val).toBeGreaterThan(prev);
      prev = val;
    }
  });

  it('spring.out also dips below 1 (both-direction oscillation)', () => {
    const fn = spring({ bounces: 2, decay: 0.5 }).out;
    // After the first overshoot, the curve should dip below 1
    let foundBelow = false;
    // Check the second half of the curve for a value < 1 (not just at t=0)
    for (let i = 30; i < 100; i++) {
      if (fn(i / 100) < 0.99) {
        foundBelow = true;
        break;
      }
    }
    expect(foundBelow).toBe(true);
  });

  it('more bounces produce more oscillation crossings', () => {
    const fn2 = spring({ bounces: 2 }).out;
    const fn4 = spring({ bounces: 4 }).out;

    // Count zero-crossings of (f(t) - 1)
    let crossings2 = 0;
    let crossings4 = 0;
    for (let i = 1; i < 200; i++) {
      const t0 = (i - 1) / 200;
      const t1 = i / 200;
      if ((fn2(t0) - 1) * (fn2(t1) - 1) < 0) crossings2++;
      if ((fn4(t0) - 1) * (fn4(t1) - 1) < 0) crossings4++;
    }
    expect(crossings4).toBeGreaterThan(crossings2);
  });

  it('higher decay produces smaller late oscillations', () => {
    const lowDecay = spring({ bounces: 3, decay: 0.3 }).out;
    const highDecay = spring({ bounces: 3, decay: 0.95 }).out;

    // Late oscillation amplitude should be smaller with high decay
    let maxDevLow = 0;
    let maxDevHigh = 0;
    for (let i = 70; i < 100; i++) {
      maxDevLow = Math.max(maxDevLow, Math.abs(lowDecay(i / 100) - 1));
      maxDevHigh = Math.max(maxDevHigh, Math.abs(highDecay(i / 100) - 1));
    }
    expect(maxDevHigh).toBeLessThan(maxDevLow);
  });

  describe('v0 parameter', () => {
    it('initial slope approximates v0', () => {
      const v0 = 5;
      const fn = spring({ v0, bounces: 2, decay: 0.5 }).out;
      const dt = 1e-6;
      const slope = fn(dt) / dt;
      expect(slope).toBeCloseTo(v0, 0);
    });

    it('cruise phase is strictly increasing', () => {
      const fn = spring({ v0: 5, bounces: 2, decay: 0.5 }).out;
      let prev = 0;
      for (let i = 1; i <= 50; i++) {
        const t = i / 500; // very early samples in the cruise phase
        const val = fn(t);
        if (val >= 1) break; // past cruise phase
        expect(val).toBeGreaterThan(prev);
        prev = val;
      }
    });

    it('v0 = 1 degenerates to near-linear (no oscillation)', () => {
      const fn = spring({ v0: 1, bounces: 2, decay: 0.5 }).out;
      for (let i = 0; i <= 20; i++) {
        expect(fn(i / 20)).toBeCloseTo(i / 20, 1);
      }
    });

    it('higher v0 produces larger overshoot', () => {
      const fnLow = spring({ v0: 2, bounces: 2, decay: 0.5 }).out;
      const fnHigh = spring({ v0: 8, bounces: 2, decay: 0.5 }).out;
      let maxLow = 0;
      let maxHigh = 0;
      for (let i = 0; i <= 200; i++) {
        maxLow = Math.max(maxLow, fnLow(i / 200));
        maxHigh = Math.max(maxHigh, fnHigh(i / 200));
      }
      expect(maxHigh).toBeGreaterThan(maxLow);
    });
  });

  describe('amplitude parameter', () => {
    it('amplitude = 0 produces a linear curve', () => {
      const fn = spring({ amplitude: 0, bounces: 2, decay: 0.5 }).out;
      for (let i = 0; i <= 20; i++) {
        expect(fn(i / 20)).toBeCloseTo(i / 20, 2);
      }
    });

    it('amplitude = 1 produces full oscillation (no cruise phase)', () => {
      const fn = spring({ amplitude: 1, bounces: 2, decay: 0.5 }).out;
      // At t close to 0, should already be oscillating (no cruise phase)
      // The sine-based oscillation starts right at t=0
      const earlyVal = fn(0.01);
      // With amplitude=1, cruise phase is zero-length, so it's directly in oscillation
      // f(0.01) = 1 + 1·retention^u·sin(ω·u) where u is small
      expect(earlyVal).toBeGreaterThan(0);
    });

    it('higher amplitude produces larger oscillation', () => {
      const fnLow = spring({ amplitude: 0.2, bounces: 2, decay: 0.5 }).out;
      const fnHigh = spring({ amplitude: 0.8, bounces: 2, decay: 0.5 }).out;
      // Check peak overshoot above 1 (not deviation from 1 during cruise phase)
      let peakLow = 1;
      let peakHigh = 1;
      for (let i = 0; i <= 200; i++) {
        peakLow = Math.max(peakLow, fnLow(i / 200));
        peakHigh = Math.max(peakHigh, fnHigh(i / 200));
      }
      expect(peakHigh).toBeGreaterThan(peakLow);
    });
  });

  describe('v0/amplitude equivalence', () => {
    it('equivalent v0 and amplitude produce identical curves', () => {
      const bounces = 2;
      const decay = 0.5;
      const v0 = 5;
      const amplitude = springV0ToAmplitude(v0, bounces);

      const fnV0 = spring({ v0, bounces, decay }).out;
      const fnAmp = spring({ amplitude, bounces, decay }).out;

      for (let i = 0; i <= 100; i++) {
        expect(fnV0(i / 100)).toBeCloseTo(fnAmp(i / 100), 10);
      }
    });

    it('round-trip: v0 → amplitude → v0', () => {
      const bounces = 3;
      const _decay = 0.7;
      const v0 = 8;
      const amplitude = springV0ToAmplitude(v0, bounces);
      const v0Back = springAmplitudeToV0(amplitude, bounces);
      expect(v0Back).toBeCloseTo(v0, 6);
    });
  });

  describe('callable API', () => {
    it('spring.out matches spring({}).out', () => {
      const custom = spring({}).out;
      for (let i = 0; i <= 20; i++) {
        expect(spring.out(i / 20)).toBeCloseTo(custom(i / 20), 10);
      }
    });

    it('spring(config) returns a StandardEasingFamily with all four variants', () => {
      const family = spring({ bounces: 2, decay: 0.5 });
      for (const v of VARIANTS) {
        expect(family[v](0)).toBe(0);
        expect(family[v](1)).toBe(1);
      }
    });

    it('spring({ bounces: 3 }) produces different curve than default', () => {
      const custom = spring({ bounces: 3 }).out;
      let differs = false;
      for (let i = 1; i < 20; i++) {
        if (Math.abs(spring.out(i / 20) - custom(i / 20)) > 1e-6) {
          differs = true;
          break;
        }
      }
      expect(differs).toBe(true);
    });
  });

  describe('amplitude clamping', () => {
    it('amplitude=0 produces a linear curve (no oscillation)', () => {
      const fn = spring({ amplitude: 0 }).out;
      for (let i = 0; i <= 100; i++) {
        const t = i / 100;
        expect(fn(t)).toBeCloseTo(t, 10);
      }
    });

    it('amplitude=1 is clamped to MAX_AMPLITUDE; endpoints still 0 and 1', () => {
      const fn = spring({ amplitude: 1 }).out;
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
      for (let i = 0; i <= 1000; i++) {
        expect(Number.isFinite(fn(i / 1000))).toBe(true);
      }
    });
  });

  describe('overshoot parameter', () => {
    describe('springAmplitudeToOvershoot', () => {
      it('decay = 0: overshoot equals amplitude (M = 1, no decay at peak)', () => {
        expect(springAmplitudeToOvershoot(0.5, 1, 0)).toBeCloseTo(0.5, 10);
        expect(springAmplitudeToOvershoot(0.3, 4, 0)).toBeCloseTo(0.3, 10);
      });

      it('decay > 0: overshoot is less than amplitude', () => {
        expect(springAmplitudeToOvershoot(0.5, 1, 0.5)).toBeLessThan(0.5);
        expect(springAmplitudeToOvershoot(0.5, 1, 0.5)).toBeGreaterThan(0);
      });

      it('known value: bounces=1, decay=0.5, amplitude=0.5 → overshoot ≈ 0.3624', () => {
        // u* = atan2(π, ln 2) / π ≈ 0.4306; M = 0.5^u* × sin(π·u*) ≈ 0.7247
        expect(springAmplitudeToOvershoot(0.5, 1, 0.5)).toBeCloseTo(0.3624, 3);
      });

      it('higher decay produces smaller overshoot for the same amplitude', () => {
        const lo = springAmplitudeToOvershoot(0.5, 2, 0.3);
        const hi = springAmplitudeToOvershoot(0.5, 2, 0.8);
        expect(hi).toBeLessThan(lo);
      });
    });

    describe('springOvershootToAmplitude', () => {
      it('decay = 0: amplitude equals overshoot', () => {
        expect(springOvershootToAmplitude(0.3, 2, 0)).toBeCloseTo(0.3, 10);
      });

      it('decay > 0: amplitude is greater than overshoot', () => {
        expect(springOvershootToAmplitude(0.3, 2, 0.5)).toBeGreaterThan(0.3);
      });

      it('round-trip: amplitude → overshoot → amplitude', () => {
        const amplitude = 0.4;
        const overshoot = springAmplitudeToOvershoot(amplitude, 2, 0.7);
        expect(springOvershootToAmplitude(overshoot, 2, 0.7)).toBeCloseTo(
          amplitude,
          8,
        );
      });
    });

    describe('spring({ overshoot }) first-peak guarantee', () => {
      it('first peak ≈ 1 + overshoot', () => {
        const fn = spring({ overshoot: 0.3, bounces: 2, decay: 0.5 }).out;
        let max = 0;
        for (let i = 0; i <= 5000; i++) max = Math.max(max, fn(i / 5000));
        expect(max).toBeCloseTo(1.3, 2);
      });

      it('spring({ overshoot }) and spring({ amplitude: springOvershootToAmplitude(...) }) are identical', () => {
        const overshoot = 0.25;
        const bounces = 3;
        const decay = 0.6;
        const amplitude = springOvershootToAmplitude(overshoot, bounces, decay);
        const fnOvr = spring({ overshoot, bounces, decay }).out;
        const fnAmp = spring({ amplitude, bounces, decay }).out;
        for (let i = 0; i <= 100; i++) {
          expect(fnOvr(i / 100)).toBeCloseTo(fnAmp(i / 100), 10);
        }
      });

      it('f(0) = 0, f(1) = 1 with overshoot config', () => {
        const fn = spring({ overshoot: 0.2, bounces: 3, decay: 0.7 }).out;
        expect(fn(0)).toBe(0);
        expect(fn(1)).toBe(1);
      });
    });
  });
});
