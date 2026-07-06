/**
 * Locked counter-examples for overdampedSpring (regression #332).
 *
 * These are deterministic unit tests pinned from inputs that fast-check
 * shrank out of the sibling `overdampedSpring.property.test.ts`. They live
 * in a plain `.test.ts` file (not `.property.test.ts`) so CI continues to
 * exercise them after #330 excludes random PBT files from CI.
 *
 * See `docs/guides/locking-pbt-counter-examples.md` for the convention.
 */

import { describe, expect, it } from 'vitest';
import { overdampedSpring } from './overdampedSpring';

const DELTA = 0.02;

function maxCurveDiff(a: number, b: number): number {
  const fa = overdampedSpring({ overdamping: a }).out;
  const fb = overdampedSpring({ overdamping: b }).out;
  let max = 0;
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    max = Math.max(max, Math.abs(fa(t) - fb(t)));
  }
  return max;
}

describe('overdampedSpring — locked counter-examples (#332)', () => {
  it('upper-half sensitivity at a = 0.28 (top of narrowed property range) stays below 4×', () => {
    // Pinned worst case after the fix narrowed the random property to
    // a ∈ [0.1, 0.28]. The ratio at 0.28 sits at ~3.7 — well below 4 — and
    // the lower bound below catches any change that would silently flatten
    // the squared-exponential mapping.
    const a = 0.28;
    const loSens = maxCurveDiff(a, a + DELTA);
    const hiSens = maxCurveDiff(a + 0.5, a + 0.5 + DELTA);
    const ratio = loSens / (hiSens + 1e-10);
    expect(ratio).toBeLessThan(4);
    expect(ratio).toBeGreaterThan(3.5);
  });

  it('ratio crosses 4× near a ≈ 0.30 — documents the boundary the property excludes', () => {
    // ENCODES the reason the random property caps `a` at 0.28 and not 0.47.
    // If someone later "fixes" the mapping so the ratio at 0.30 drops below
    // 4, that's a signal the property range can be widened safely.
    const a = 0.3;
    const loSens = maxCurveDiff(a, a + DELTA);
    const hiSens = maxCurveDiff(a + 0.5, a + 0.5 + DELTA);
    const ratio = loSens / (hiSens + 1e-10);
    expect(ratio).toBeGreaterThan(3.9);
    expect(ratio).toBeLessThan(4.5);
  });
});
