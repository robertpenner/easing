/**
 * Tests for the raw m/k/c engine at its own seam (`createRawSpringPhysicsOut`),
 * split out of `physicsSpring` so the raw branch is directly testable rather
 * than reachable only through the public `physicsSpring({ stiffness, ... })`
 * config. See ADR-0002.
 */

import { describe, expect, it } from 'vitest';
import { createRawSpringPhysicsOut } from './physicsSpringRaw';

/** Sample an ease-out across [0, 1] and return its maximum value. */
function maxOf(fn: (t: number) => number): number {
  let m = 0;
  for (let i = 0; i <= 1024; i++) m = Math.max(m, fn(i / 1024));
  return m;
}

describe('physicsSpringRaw — raw m/k/c engine seam', () => {
  it('produces a step response anchored at the endpoints', () => {
    const out = createRawSpringPhysicsOut({ stiffness: 200, damping: 20 });
    expect(out(0)).toBe(0);
    expect(out(1)).toBe(1);
  });

  it('overshoots above the target when underdamped', () => {
    // ω₀ = √300 ≈ 17.3, ζ = 5/(2√300) ≈ 0.14 → underdamped
    const out = createRawSpringPhysicsOut({ stiffness: 300, damping: 5 });
    expect(maxOf(out)).toBeGreaterThan(1);
  });

  it('stays at or below the target when overdamped', () => {
    // ω₀ = 10, ζ = 40/(2·10) = 2 → overdamped, no overshoot
    const out = createRawSpringPhysicsOut({ stiffness: 100, damping: 40 });
    expect(maxOf(out)).toBeLessThanOrEqual(1 + 1e-9);
  });

  it('resolves an amplitude config to a matching first-peak overshoot', () => {
    const out = createRawSpringPhysicsOut({
      stiffness: 200,
      damping: 10,
      amplitude: 0.5,
    });
    expect(maxOf(out) - 1).toBeCloseTo(0.5, 2);
  });

  it('defaults mass to 1', () => {
    const withDefault = createRawSpringPhysicsOut({
      stiffness: 200,
      damping: 20,
    });
    const explicit = createRawSpringPhysicsOut({
      stiffness: 200,
      damping: 20,
      mass: 1,
    });
    expect(withDefault(0.4)).toBe(explicit(0.4));
  });
});
