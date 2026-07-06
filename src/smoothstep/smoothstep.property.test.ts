/**
 * Property-based tests for the smoothstep easing family.
 *
 * Uses fast-check to fuzz over the continuity order n and verify
 * boundary invariants, symmetry, monotonicity, derivative constraints,
 * and equivalence between the factory and named exports.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { smootherstep } from './smootherstep';
import { smootheststep } from './smootheststep';
import { smoothstep } from './smoothstep';
import { smoothstepN } from './smoothstepN';

// ── Arbitraries ──────────────────────────────────────────────────────────────

const tArb = fc.double({ min: 0, max: 1, noNaN: true });
const nArb = fc.integer({ min: 1, max: 8 });

const PROPERTY_TEST_TIMEOUT = 15_000;

// ── Named exports: boundary invariants ───────────────────────────────────────

describe(
  'smoothstep family property-based: boundary invariants',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    const named = [
      { name: 'smoothstep', fn: smoothstep },
      { name: 'smootherstep', fn: smootherstep },
      { name: 'smootheststep', fn: smootheststep },
    ] as const;

    for (const { name, fn } of named) {
      it(`${name}: f(0)=0, f(1)=1, f(0.5)=0.5`, () => {
        expect(fn(0)).toBe(0);
        expect(fn(1)).toBe(1);
        expect(fn(0.5)).toBe(0.5);
      });
    }
  },
);

// ── smoothstepN: endpoints hold for all n ────────────────────────────────────

describe(
  'smoothstepN property-based: boundary invariants',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('f(0)=0 and f(1)=1 for all n', () => {
      fc.assert(
        fc.property(nArb, n => {
          const fn = smoothstepN(n);
          expect(fn(0)).toBeCloseTo(0, 12);
          expect(fn(1)).toBeCloseTo(1, 12);
        }),
        { numRuns: 200 },
      );
    });

    it('midpoint: f(0.5)=0.5 for all n', () => {
      fc.assert(
        fc.property(nArb, n => {
          const fn = smoothstepN(n);
          expect(fn(0.5)).toBeCloseTo(0.5, 10);
        }),
        { numRuns: 200 },
      );
    });
  },
);

// ── Symmetry: f(t) + f(1-t) = 1 ─────────────────────────────────────────────

describe(
  'smoothstepN property-based: symmetry',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('f(t) + f(1-t) = 1 for all n and t', () => {
      fc.assert(
        fc.property(nArb, tArb, (n, t) => {
          const fn = smoothstepN(n);
          expect(fn(t) + fn(1 - t)).toBeCloseTo(1, 9);
        }),
        { numRuns: 500 },
      );
    });
  },
);

// ── Monotonicity ─────────────────────────────────────────────────────────────

describe(
  'smoothstepN property-based: monotonicity',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('is monotonically increasing on [0, 1] for all n', () => {
      fc.assert(
        fc.property(nArb, n => {
          const fn = smoothstepN(n);
          let prev = fn(0);
          let minDelta = Infinity;
          for (let i = 1; i <= 200; i++) {
            const current = fn(i / 200);
            const delta = current - prev;
            if (delta < minDelta) minDelta = delta;
            prev = current;
          }
          // High-degree polynomials accumulate floating-point noise
          expect(minDelta).toBeGreaterThanOrEqual(-1e-9);
        }),
        { numRuns: 200 },
      );
    });
  },
);

// ── Output range [0, 1] ─────────────────────────────────────────────────────

describe(
  'smoothstepN property-based: output range',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('values stay in [0, 1] for all n and t', () => {
      fc.assert(
        fc.property(nArb, tArb, (n, t) => {
          const val = smoothstepN(n)(t);
          // High-degree polynomials accumulate floating-point noise
          expect(val).toBeGreaterThanOrEqual(-1e-9);
          expect(val).toBeLessThanOrEqual(1 + 1e-9);
        }),
        { numRuns: 500 },
      );
    });
  },
);

// ── Zero derivatives at endpoints ────────────────────────────────────────────

describe(
  'smoothstepN property-based: zero derivatives at endpoints',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('1st derivative is zero at t=0 and t=1 for all n ≥ 1', () => {
      const h = 1e-6;
      fc.assert(
        fc.property(nArb, n => {
          const fn = smoothstepN(n);
          const d0 = (fn(h) - fn(0)) / h;
          const d1 = (fn(1) - fn(1 - h)) / h;
          // Tolerance scales with degree — high n polynomials have larger
          // intermediate coefficients and accumulate more fp noise
          expect(Math.abs(d0)).toBeLessThan(1e-3);
          expect(Math.abs(d1)).toBeLessThan(1e-3);
        }),
        { numRuns: 200 },
      );
    });
  },
);

// ── Factory equivalence with named exports ───────────────────────────────────

describe(
  'smoothstepN property-based: factory equivalence',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    const equivalences = [
      { n: 1, name: 'smoothstep', fn: smoothstep },
      { n: 2, name: 'smootherstep', fn: smootherstep },
      { n: 3, name: 'smootheststep', fn: smootheststep },
    ] as const;

    for (const { n, name, fn } of equivalences) {
      it(`smoothstepN(${n}) matches ${name} for all t`, () => {
        fc.assert(
          fc.property(tArb, t => {
            expect(smoothstepN(n)(t)).toBeCloseTo(fn(t), 12);
          }),
          { numRuns: 500 },
        );
      });
    }
  },
);

// ── Higher n ⇒ flatter at endpoints ──────────────────────────────────────────

describe(
  'smoothstepN property-based: higher n is flatter at endpoints',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('smoothstepN(n+1) is closer to 0 near t=0 than smoothstepN(n)', () => {
      const t = 0.1;
      fc.assert(
        fc.property(fc.integer({ min: 1, max: 7 }), n => {
          const valN = smoothstepN(n)(t);
          const valN1 = smoothstepN(n + 1)(t);
          // Higher continuity → flatter → closer to 0 at small t
          expect(valN1).toBeLessThanOrEqual(valN + 1e-12);
        }),
        { numRuns: 200 },
      );
    });
  },
);

// ── Finite output ────────────────────────────────────────────────────────────

describe(
  'smoothstepN property-based: finite output',
  {
    timeout: PROPERTY_TEST_TIMEOUT,
  },
  () => {
    it('returns finite values for all n and t', () => {
      fc.assert(
        fc.property(nArb, tArb, (n, t) => {
          expect(Number.isFinite(smoothstepN(n)(t))).toBe(true);
        }),
        { numRuns: 500 },
      );
    });
  },
);
