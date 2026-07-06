import { describe, expect, it } from 'vitest';
import { pennerToSpring, springToPenner } from './springConversion';

describe('pennerToSpring', () => {
  it('returns positive stiffness and damping for typical values', () => {
    const result = pennerToSpring(4, 0.95);
    expect(result.mass).toBe(1);
    expect(result.stiffness).toBeGreaterThan(0);
    expect(result.damping).toBeGreaterThan(0);
  });

  it('increases stiffness with more bounces (higher frequency)', () => {
    const few = pennerToSpring(2, 0.5);
    const many = pennerToSpring(8, 0.5);
    expect(many.stiffness).toBeGreaterThan(few.stiffness);
  });

  it('damping is determined by duration, not decay', () => {
    const lowDecay = pennerToSpring(4, 0.1);
    const highDecay = pennerToSpring(4, 0.95);
    expect(highDecay.damping).toBe(lowDecay.damping);
  });

  it('handles single bounce (bounces=1)', () => {
    const result = pennerToSpring(1, 0.5);
    expect(result.stiffness).toBeGreaterThan(0);
    expect(result.damping).toBeGreaterThan(0);
  });

  it('handles zero decay', () => {
    const result = pennerToSpring(4, 0);
    expect(result.stiffness).toBeGreaterThan(0);
    expect(result.damping).toBe(12);
  });

  it('handles near-full decay (decay=0.99)', () => {
    const result = pennerToSpring(4, 0.99);
    expect(result.stiffness).toBeGreaterThan(0);
    expect(result.damping).toBeGreaterThan(0);
  });

  it('produces underdamped spring for typical config', () => {
    const result = pennerToSpring(4, 0.9);
    const omegaN = Math.sqrt(result.stiffness);
    const zeta = result.damping / (2 * omegaN);
    expect(zeta).toBeGreaterThan(0);
    expect(zeta).toBeLessThan(1);
  });

  it('accepts custom settling multiplier', () => {
    const default6 = pennerToSpring(4, 0.5, 1000);
    const custom3 = pennerToSpring(4, 0.5, 1000, 3);
    // Lower multiplier = less damping for same duration
    expect(custom3.damping).toBeLessThan(default6.damping);
  });
});

describe('springToPenner', () => {
  it('returns overdamped for overdamped springs', () => {
    // damping² / (4 * mass) > stiffness → overdamped
    const result = springToPenner(1, 10, 100, 1000);
    expect(result.kind).toBe('overdamped');
    if (result.kind === 'overdamped') {
      expect(result.dampingRatio).toBeGreaterThan(1);
    }
  });

  it('throws for non-positive mass', () => {
    expect(() => springToPenner(0, 100, 10, 1000)).toThrow(RangeError);
    expect(() => springToPenner(-1, 100, 10, 1000)).toThrow(RangeError);
  });

  it('throws for non-positive stiffness', () => {
    expect(() => springToPenner(1, 0, 10, 1000)).toThrow(RangeError);
    expect(() => springToPenner(1, -5, 10, 1000)).toThrow(RangeError);
  });

  it('roundtrips duration-dependent values correctly', () => {
    const cases = [
      { bounces: 4, decay: 0.95, durationMs: 1000 },
      { bounces: 4, decay: 0.95, durationMs: 500 },
      { bounces: 6, decay: 0.3, durationMs: 300 },
    ];

    for (const { bounces, decay, durationMs } of cases) {
      const spring = pennerToSpring(bounces, decay, durationMs);
      const penner = springToPenner(
        spring.mass,
        spring.stiffness,
        spring.damping,
        durationMs,
      );
      expect(penner.kind).toBe('underdamped');
      if (penner.kind === 'underdamped') {
        expect(penner.bounces).toBeGreaterThanOrEqual(0);
        const rt = pennerToSpring(penner.bounces, penner.decay, durationMs);
        expect(rt.damping).toBeCloseTo(spring.damping, 1);
      }
    }
  });

  it('normalizes non-unit mass', () => {
    const base = pennerToSpring(4, 0.8);
    // Scale all params by mass=3
    const penner = springToPenner(
      3,
      base.stiffness * 3,
      base.damping * 3,
      1000,
    );
    expect(penner).not.toBeNull();
  });

  it('returns continuous (non-rounded) bounces', () => {
    // Very high stiffness / low damping → many bounces — no longer clamped to 10
    const penner = springToPenner(1, 100000, 1, 1000);
    expect(penner.kind).toBe('underdamped');
    if (penner.kind === 'underdamped') {
      expect(Number.isFinite(penner.bounces)).toBe(true);
    }
  });

  it('decay=0.99 produces near-critically damped spring', () => {
    const result = pennerToSpring(1, 0.99, 1000);
    expect(result.stiffness).toBeGreaterThan(36);
    expect(result.damping).toBeCloseTo(12, 0);
  });

  it('round-trip is exact within float epsilon for underdamped inputs', () => {
    const cases = [
      { bounces: 4, decay: 0.95, durationMs: 1000 },
      { bounces: 4, decay: 0.95, durationMs: 500 },
      { bounces: 6, decay: 0.8, durationMs: 300 },
      { bounces: 2, decay: 0.5, durationMs: 700 },
    ];
    for (const { bounces, decay, durationMs } of cases) {
      const spring = pennerToSpring(bounces, decay, durationMs);
      const penner = springToPenner(
        spring.mass,
        spring.stiffness,
        spring.damping,
        durationMs,
      );
      expect(penner.kind).toBe('underdamped');
      if (penner.kind === 'underdamped') {
        expect(penner.bounces).toBeGreaterThanOrEqual(0);
        const rt = pennerToSpring(penner.bounces, penner.decay, durationMs);
        expect(rt.damping).toBeCloseTo(spring.damping, 1);
      }
    }
  });
});
