import { describe, expect, it } from 'vitest';
import { compression } from './compression';

describe('compression', () => {
  // ── Endpoints ──────────────────────────────────────────────────────

  describe('endpoints', () => {
    it('f(0) = 0 and f(1) = 1 with defaults', () => {
      const f = compression();
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });

    it.each([0.1, 0.5, 1, 2, 5])(
      'stiffness=%s: f(0) = 0, f(1) = 1',
      stiffness => {
        const f = compression({ stiffness });
        expect(f(0)).toBe(0);
        expect(f(1)).toBe(1);
      },
    );

    it('endpoints hold with gamma > 0', () => {
      const f = compression({ stiffness: 2, gamma: 10 });
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });

    it('endpoints hold with vibration', () => {
      const f = compression({ vibration: 0.05 });
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });

    it('endpoints hold with all parameters set', () => {
      const f = compression({
        stiffness: 3,
        gamma: 5,
        vibration: 0.05,
        vibrationCycles: 12,
        vibrationEnvelope: 3,
        vibrationChirp: 3,
      });
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });
  });

  // ── Range ──────────────────────────────────────────────────────────

  describe('midpoint values are in (0, 1)', () => {
    it.each([0.1, 0.5, 1, 2, 5])('stiffness=%s: 0 < f(0.5) < 1', stiffness => {
      const f = compression({ stiffness });
      const mid = f(0.5);
      expect(mid).toBeGreaterThan(0);
      expect(mid).toBeLessThan(1);
    });
  });

  // ── Monotonicity (base curve, no vibration) ────────────────────────

  describe('monotonicity (no vibration)', () => {
    it.each([0.1, 0.5, 1, 2, 5])(
      'stiffness=%s: strictly increasing on (0, 1)',
      stiffness => {
        const f = compression({ stiffness });
        let prev = 0;
        for (let i = 1; i <= 100; i++) {
          const t = i / 100;
          const val = f(t);
          expect(val).toBeGreaterThan(prev);
          prev = val;
        }
      },
    );

    it('monotonic with default gamma', () => {
      const f = compression({ stiffness: 2 });
      let prev = 0;
      for (let i = 1; i <= 100; i++) {
        const t = i / 100;
        const val = f(t);
        expect(val).toBeGreaterThan(prev);
        prev = val;
      }
    });
  });

  // ── Compression character (ease-out feel) ──────────────────────────

  describe('compression character', () => {
    it('higher stiffness produces more progress at midpoint (faster start)', () => {
      const light = compression({ stiffness: 0.5 });
      const heavy = compression({ stiffness: 3 });
      // Higher stiffness = more resistance at end = more front-loaded progress
      expect(heavy(0.5)).toBeGreaterThan(light(0.5));
    });

    it('progress in first half exceeds progress in second half', () => {
      const f = compression({ stiffness: 3 });
      const firstHalfProgress = f(0.5);
      const secondHalfProgress = f(1) - f(0.5);
      expect(firstHalfProgress).toBeGreaterThan(secondHalfProgress);
    });

    it('velocity decreases in the second half (decelerating)', () => {
      const f = compression({ stiffness: 3 });
      // Compare velocity at t=0.3 vs t=0.8 via finite differences
      const dt = 0.01;
      const velEarly = (f(0.3 + dt) - f(0.3)) / dt;
      const velLate = (f(0.8 + dt) - f(0.8)) / dt;
      expect(velLate).toBeLessThan(velEarly);
    });
  });

  // ── Stiffness ──────────────────────────────────────────────────────

  describe('stiffness', () => {
    it('different stiffness values produce distinct curves', () => {
      const s01 = compression({ stiffness: 0.1 });
      const s05 = compression({ stiffness: 0.5 });
      const s2 = compression({ stiffness: 2 });

      const t = 0.5;
      expect(s01(t)).not.toBeCloseTo(s05(t), 2);
      expect(s05(t)).not.toBeCloseTo(s2(t), 2);
    });

    it('low stiffness is closer to linear', () => {
      const f = compression({ stiffness: 0.01 });
      // With nearly no back-pressure, curve approaches linear-ish
      // (not exact due to second-order dynamics, but much closer than high stiffness)
      const deviation = Math.abs(f(0.5) - 0.5);
      const highStiffDeviation = Math.abs(
        compression({ stiffness: 3 })(0.5) - 0.5,
      );
      expect(deviation).toBeLessThan(highStiffDeviation);
    });
  });

  // ── Gamma (damping) ────────────────────────────────────────────────

  describe('gamma', () => {
    it('different gamma values produce different curves', () => {
      const noFriction = compression({ gamma: 0 });
      const heavy = compression({ gamma: 20 });

      expect(noFriction(0)).toBe(0);
      expect(noFriction(1)).toBe(1);
      expect(heavy(0)).toBe(0);
      expect(heavy(1)).toBe(1);
      expect(noFriction(0.5)).not.toBeCloseTo(heavy(0.5), 2);
    });

    it('gamma=20 and gamma omitted produce the same curve', () => {
      const omitted = compression({ stiffness: 2 });
      const explicit = compression({ stiffness: 2, gamma: 20 });
      for (let i = 0; i <= 10; i++) {
        expect(explicit(i / 10)).toBe(omitted(i / 10));
      }
    });
  });

  // ── Resistance vibration ───────────────────────────────────────────

  describe('resistance vibration', () => {
    it('vibration=0 matches base curve exactly', () => {
      const base = compression({ stiffness: 2 });
      const noVib = compression({ stiffness: 2, vibration: 0 });
      for (let i = 0; i <= 20; i++) {
        expect(noVib(i / 20)).toBe(base(i / 20));
      }
    });

    it('negative vibration is treated as no vibration', () => {
      const base = compression({ stiffness: 2 });
      const negVib = compression({ stiffness: 2, vibration: -0.05 });
      for (let i = 0; i <= 20; i++) {
        expect(negVib(i / 20)).toBe(base(i / 20));
      }
    });

    it('vibration adds deviation from the base curve', () => {
      const base = compression({ stiffness: 2 });
      const vib = compression({ stiffness: 2, vibration: 0.05 });
      let maxDiff = 0;
      for (let i = 1; i < 100; i++) {
        const t = i / 100;
        maxDiff = Math.max(maxDiff, Math.abs(vib(t) - base(t)));
      }
      expect(maxDiff).toBeGreaterThan(0.001);
    });

    it('max deviation is bounded by vibration amplitude', () => {
      const amplitude = 0.05;
      const base = compression({ stiffness: 2 });
      const vib = compression({ stiffness: 2, vibration: amplitude });
      for (let i = 1; i < 100; i++) {
        const t = i / 100;
        const diff = Math.abs(vib(t) - base(t));
        // envelope is t^2 ≤ 1, sin ≤ 1, so max deviation ≤ amplitude
        expect(diff).toBeLessThanOrEqual(amplitude + 1e-10);
      }
    });

    it('vibration is concentrated near t=1 with high envelope', () => {
      const amplitude = 0.05;
      const base = compression({ stiffness: 2 });
      const f = compression({
        stiffness: 2,
        vibration: amplitude,
        vibrationEnvelope: 4,
      });
      // Envelope is t^4 — at t=0.1 it's 0.0001, at t=0.9 it's 0.6561
      const earlyDiff = Math.abs(f(0.1) - base(0.1));
      const lateDiff = Math.abs(f(0.9) - base(0.9));
      expect(lateDiff).toBeGreaterThan(earlyDiff * 5);
    });

    it('envelope=1 distributes vibration more evenly', () => {
      const amplitude = 0.05;
      const base = compression({ stiffness: 2 });
      const f = compression({
        stiffness: 2,
        vibration: amplitude,
        vibrationEnvelope: 1,
        vibrationCycles: 10,
      });
      // With linear envelope, early vibration should be more noticeable
      let earlyMaxDiff = 0;
      for (let i = 10; i <= 30; i++) {
        const t = i / 100;
        earlyMaxDiff = Math.max(earlyMaxDiff, Math.abs(f(t) - base(t)));
      }
      expect(earlyMaxDiff).toBeGreaterThan(0.005);
    });

    it('different cycle counts produce different curves', () => {
      const few = compression({
        stiffness: 2,
        vibration: 0.05,
        vibrationCycles: 3,
      });
      const many = compression({
        stiffness: 2,
        vibration: 0.05,
        vibrationCycles: 20,
      });
      expect(few(0.8)).not.toBeCloseTo(many(0.8), 3);
    });

    it('chirp=1 gives evenly distributed oscillations', () => {
      const base = compression({ stiffness: 2 });
      const f = compression({
        stiffness: 2,
        vibration: 0.05,
        vibrationCycles: 7,
        vibrationChirp: 1,
        vibrationEnvelope: 1,
      });
      // With chirp=1, phase = 2π·7·t → evenly spaced zero crossings
      // Use many samples to avoid landing exactly on zero crossings
      let firstHalfCrossings = 0;
      let secondHalfCrossings = 0;
      const n = 501;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const prev = (i - 1) / n;
        const diff = f(t) - base(t);
        const prevDiff = f(prev) - base(prev);
        if (diff * prevDiff < 0) {
          if (t < 0.5) firstHalfCrossings++;
          else secondHalfCrossings++;
        }
      }
      // Constant frequency → crossings in both halves
      expect(firstHalfCrossings).toBeGreaterThan(0);
      expect(secondHalfCrossings).toBeGreaterThan(0);
    });

    it('high chirp concentrates oscillations near the end', () => {
      const base = compression({ stiffness: 2 });
      const f = compression({
        stiffness: 2,
        vibration: 0.05,
        vibrationCycles: 5,
        vibrationChirp: 4,
        vibrationEnvelope: 1,
      });
      // With chirp=4, phase = 2π·5·t^4 → most oscillations near t=1
      let firstHalfCrossings = 0;
      let secondHalfCrossings = 0;
      const n = 501;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const prev = (i - 1) / n;
        const diff = f(t) - base(t);
        const prevDiff = f(prev) - base(prev);
        if (diff * prevDiff < 0) {
          if (t < 0.5) firstHalfCrossings++;
          else secondHalfCrossings++;
        }
      }
      expect(secondHalfCrossings).toBeGreaterThan(firstHalfCrossings);
    });
  });

  // ── Boundary inputs ────────────────────────────────────────────────

  describe('boundary inputs', () => {
    it('clamps for t < 0', () => {
      const f = compression({ vibration: 0.05 });
      expect(f(-0.1)).toBe(0);
    });

    it('clamps for t > 1', () => {
      const f = compression({ vibration: 0.05 });
      expect(f(1.1)).toBe(1);
    });
  });
});
