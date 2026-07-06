import { describe, expect, it } from 'vitest';
import { swimAnalytic } from './swimAnalytic';

describe('swimAnalytic', () => {
  // ── Endpoints ──────────────────────────────────────────────────────

  describe('endpoints', () => {
    it('f(0) = 0 and f(1) = 1 with defaults', () => {
      const f = swimAnalytic();
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });

    it('f(0) = 0 and f(1) = 1 with custom params', () => {
      const f = swimAnalytic({ strokes: 5, effort: 0.2, drag: 15 });
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });

    it('f(0) = 0 and f(1) = 1 with single stroke', () => {
      const f = swimAnalytic({ strokes: 1 });
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });
  });

  // ── Monotonicity ─────────────────────────────────────────────────

  describe('monotonicity', () => {
    it('strictly increasing with defaults', () => {
      const f = swimAnalytic();
      let prev = 0;
      for (let i = 1; i <= 100; i++) {
        const val = f(i / 100);
        expect(val).toBeGreaterThan(prev);
        prev = val;
      }
    });

    it('strictly increasing with high drag', () => {
      const f = swimAnalytic({ drag: 20 });
      let prev = 0;
      for (let i = 1; i <= 100; i++) {
        const val = f(i / 100);
        expect(val).toBeGreaterThan(prev);
        prev = val;
      }
    });

    it('strictly increasing with low drag', () => {
      const f = swimAnalytic({ drag: 2 });
      let prev = 0;
      for (let i = 1; i <= 100; i++) {
        const val = f(i / 100);
        expect(val).toBeGreaterThan(prev);
        prev = val;
      }
    });
  });

  // ── Boundary clamping ────────────────────────────────────────────

  describe('boundary inputs', () => {
    it('clamps for t ≤ 0', () => {
      const f = swimAnalytic();
      expect(f(0)).toBe(0);
      expect(f(-0.5)).toBe(0);
    });

    it('clamps for t ≥ 1', () => {
      const f = swimAnalytic();
      expect(f(1)).toBe(1);
      expect(f(1.5)).toBe(1);
    });
  });

  // ── Seamless loop property ───────────────────────────────────────

  describe('seamless loop', () => {
    it('velocity is continuous at stroke boundaries', () => {
      // The steady-state v₀ ensures velocity matches at the
      // start and end of each stroke cycle (seamless loop).
      // Verify via finite differences at cycle boundaries.
      const strokes = 3;
      const f = swimAnalytic({ strokes, effort: 0.4, drag: 6 });
      const cyclePeriod = 1 / strokes;
      const eps = 1e-6;

      for (let s = 0; s < strokes - 1; s++) {
        const tEnd = (s + 1) * cyclePeriod;
        const vBefore = (f(tEnd) - f(tEnd - eps)) / eps;
        const vAfter = (f(tEnd + eps) - f(tEnd)) / eps;
        expect(vBefore).toBeCloseTo(vAfter, 3);
      }
    });

    it('each stroke contributes equal displacement', () => {
      const strokes = 4;
      const f = swimAnalytic({ strokes, effort: 0.3, drag: 8 });
      const T = 1 / strokes;

      // Displacement per stroke should be equal (all strokes identical)
      const displacements: number[] = [];
      for (let s = 0; s < strokes; s++) {
        displacements.push(f((s + 1) * T) - f(s * T));
      }

      for (let s = 1; s < strokes; s++) {
        expect(displacements[s]).toBeCloseTo(displacements[0], 10);
      }
    });
  });

  // ── Parameter variation ──────────────────────────────────────────

  describe('parameter variation', () => {
    it('different drag values produce different curves', () => {
      const low = swimAnalytic({ drag: 2 });
      const high = swimAnalytic({ drag: 20 });
      expect(low(0.5)).not.toBeCloseTo(high(0.5), 3);
    });

    it('different effort values produce different curves', () => {
      const short = swimAnalytic({ effort: 0.2 });
      const long = swimAnalytic({ effort: 0.8 });
      expect(short(0.5)).not.toBeCloseTo(long(0.5), 3);
    });

    it('different stroke counts produce different curves', () => {
      const few = swimAnalytic({ strokes: 1 });
      const many = swimAnalytic({ strokes: 6 });
      expect(few(0.5)).not.toBeCloseTo(many(0.5), 3);
    });
  });

  // ── Fractional strokes ───────────────────────────────────────────

  describe('fractional strokes', () => {
    it('f(0) = 0 and f(1) = 1 with fractional strokes', () => {
      const f = swimAnalytic({ strokes: 2.5 });
      expect(f(0)).toBe(0);
      expect(f(1)).toBe(1);
    });

    it('strictly increasing with fractional strokes', () => {
      const f = swimAnalytic({ strokes: 2.5, effort: 0.3, drag: 8 });
      let prev = 0;
      for (let i = 1; i <= 100; i++) {
        const val = f(i / 100);
        expect(val).toBeGreaterThan(prev);
        prev = val;
      }
    });
  });
});
