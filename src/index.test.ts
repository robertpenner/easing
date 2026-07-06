import { describe, expect, it } from 'vitest';
import {
  back,
  bounce,
  physicsSpring,
  power,
  quadratic,
  spring,
  springPhysicsFirstPeak,
} from './index';

describe('@penner/easing', () => {
  describe('back easing', () => {
    it('should create back easing functions', () => {
      const backOut = back({ overshoot: 0.1 }).out;

      expect(backOut(0)).toBeCloseTo(0);
      expect(backOut(1)).toBeCloseTo(1);
      expect(backOut(0.5)).toBeGreaterThan(0);
      // Note: Back easing can go beyond 1 due to overshoot effect
    });

    it('back.in endpoints: f(0)=0, f(1)=1', () => {
      const backIn = back({ overshoot: 0.15 }).in;
      expect(backIn(0)).toBeCloseTo(0);
      expect(backIn(1)).toBeCloseTo(1);
    });

    it('back.inOut endpoints: f(0)=0, f(1)=1', () => {
      const backInOut = back({ overshoot: 0.15 }).inOut;
      expect(backInOut(0)).toBeCloseTo(0);
      expect(backInOut(1)).toBeCloseTo(1);
    });

    it('should create overshoot effect', () => {
      const backOut = back({ overshoot: 0.2 }).out;

      // Should go beyond 1 at some point
      let maxValue = 0;
      for (let t = 0; t <= 1; t += 0.01) {
        maxValue = Math.max(maxValue, backOut(t));
      }
      expect(maxValue).toBeGreaterThan(1);
    });
  });

  describe('bounce easing', () => {
    it('should create bounce easing functions', () => {
      const bounceOut = bounce({ bounces: 3, decay: 0.9 }).out;

      expect(bounceOut(0)).toBeCloseTo(0);
      expect(bounceOut(1)).toBeCloseTo(1);
      expect(bounceOut(0.5)).toBeGreaterThan(0);
      expect(bounceOut(0.5)).toBeLessThan(1);
    });

    it('should produce bounces that settle at 1', () => {
      const bounceOut = bounce({ bounces: 4, decay: 0.95 }).out;

      // Near the end the value should be very close to 1
      expect(bounceOut(0.99)).toBeCloseTo(1, 1);
    });

    it('should handle zero decay (equal-height bounces)', () => {
      const bounceOut = bounce({ bounces: 3, decay: 0 }).out;

      expect(bounceOut(0)).toBeCloseTo(0);
      expect(bounceOut(1)).toBeCloseTo(1);
    });

    it('should handle full decay (no visible bouncing)', () => {
      const bounceOut = bounce({ bounces: 3, decay: 1 }).out;

      expect(bounceOut(0)).toBeCloseTo(0);
      expect(bounceOut(1)).toBeCloseTo(1);
    });
  });

  describe('physicsSpring easing', () => {
    it('should create spring easing functions', () => {
      const springOut = physicsSpring({ bounces: 4, decay: 0.95 }).out;

      expect(springOut(0)).toBe(0);
      expect(springOut(1)).toBe(1);
    });

    it('should overshoot past 1 for ease-out', () => {
      const springOut = physicsSpring({ bounces: 4, decay: 0.9 }).out;

      // Spring ease-out should overshoot past 1
      let maxValue = 0;
      for (let t = 0; t <= 1; t += 0.01) {
        maxValue = Math.max(maxValue, springOut(t));
      }
      expect(maxValue).toBeGreaterThan(1);
    });

    it('should produce more oscillations with higher bounces', () => {
      const fewBounces = physicsSpring({ bounces: 2, decay: 0.5 }).out;
      const manyBounces = physicsSpring({ bounces: 8, decay: 0.5 }).out;

      // Both should start and end correctly
      expect(fewBounces(0)).toBe(0);
      expect(fewBounces(1)).toBe(1);
      expect(manyBounces(0)).toBe(0);
      expect(manyBounces(1)).toBe(1);

      // More bounces should have faster oscillations (different mid-values)
      expect(fewBounces(0.5)).not.toBeCloseTo(manyBounces(0.5), 1);
    });

    // The DHO formula doesn't reach exactly 1 at t=1 (it's asymptotic), and
    // extrapolates incorrectly outside [0, 1]. Endpoint clamping ensures the
    // easing contract: f(0) = 0, f(1) = 1, and no surprises outside the domain.
    describe('endpoint clamping', () => {
      const configs = [
        { label: 'underdamped', config: { bounces: 4, decay: 0.95 } },
        { label: 'critically damped', config: { bounces: 0 } },
        { label: 'low decay', config: { bounces: 2, decay: 0.5 } },
      ];

      it.each(configs)(
        '$label: f(1) = exactly 1 (formula alone undershoots)',
        ({ config }) => {
          const fn = physicsSpring(config).out;
          expect(fn(1)).toBe(1);
        },
      );

      it.each(configs)('$label: f(0) = exactly 0', ({ config }) => {
        const fn = physicsSpring(config).out;
        expect(fn(0)).toBe(0);
      });

      it.each(configs)(
        '$label: out-of-range inputs are clamped to endpoints',
        ({ config }) => {
          const fn = physicsSpring(config).out;
          expect(fn(-0.1)).toBe(0);
          expect(fn(-1)).toBe(0);
          expect(fn(1.1)).toBe(1);
          expect(fn(2)).toBe(1);
        },
      );
    });

    it('should have all three variants', () => {
      const springInFn = physicsSpring.in;
      const springOutFn = physicsSpring.out;
      const springInOutFn = physicsSpring.inOut;

      // All should map 0→0 and 1→1
      expect(springInFn(0)).toBe(0);
      expect(springInFn(1)).toBe(1);
      expect(springOutFn(0)).toBe(0);
      expect(springOutFn(1)).toBe(1);
      expect(springInOutFn(0)).toBe(0);
      expect(springInOutFn(1)).toBe(1);
    });
  });

  describe('spring (free) easing', () => {
    it('should create free spring easing with default config', () => {
      expect(spring.out(0)).toBe(0);
      expect(spring.out(1)).toBe(1);
    });

    it('should overshoot above 1 (both-direction oscillation)', () => {
      let found = false;
      for (let i = 1; i < 100; i++) {
        if (spring.out(i / 100) > 1) {
          found = true;
          break;
        }
      }
      expect(found).toBe(true);
    });

    it('should accept v0 config', () => {
      const fn = spring({ v0: 5, bounces: 2, decay: 0.5 }).out;
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
    });
  });

  describe('standard easings', () => {
    it('should create quad easing', () => {
      expect(quadratic.out(0)).toBe(0);
      expect(quadratic.out(1)).toBe(1);
      expect(quadratic.out(0.5)).toBeCloseTo(0.75, 2);
    });

    it('should create all variants', () => {
      expect(typeof quadratic.in).toBe('function');
      expect(typeof quadratic.out).toBe('function');
      expect(typeof quadratic.inOut).toBe('function');
    });
  });

  describe('power easings', () => {
    it('should create power functions with any exponent', () => {
      const square = power({ power: 2 }).in;
      const cube = power({ power: 3 }).in;
      const sqrt = power({ power: 0.5 }).in;

      expect(square(0.5)).toBeCloseTo(0.25, 5);
      expect(cube(0.5)).toBeCloseTo(0.125, 5);
      expect(sqrt(0.5)).toBeCloseTo(Math.sqrt(0.5), 5);
    });

    it('should handle boundary values', () => {
      const powerFn = power({ power: 2 }).in;
      expect(powerFn(0)).toBe(0);
      expect(powerFn(1)).toBe(1);
    });

    it('should not clamp out-of-range inputs', () => {
      const powerFn = power({ power: 2 }).in;
      expect(powerFn(-0.1)).not.toBe(0);
      expect(powerFn(1.1)).not.toBe(1);
    });
  });

  describe('springPhysicsFirstPeak', () => {
    it('returns overshoot for default config', () => {
      const { overshoot } = springPhysicsFirstPeak();
      expect(overshoot).toBeGreaterThan(0);
    });
  });
});
