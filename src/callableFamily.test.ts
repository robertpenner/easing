import { describe, expect, it } from 'vitest';
import {
  makeCallableFamilyFromIn,
  standardFamilyFromIn,
  standardFamilyFromOut,
} from './callableFamily';
import type { EasingFn } from './types';
import {
  mirrorEasingFnToLeft,
  mirrorEasingFnToRight,
  reverseEasingFn,
} from './utils';

/** A non-symmetric probe curve so each transform is distinguishable. */
const probe: EasingFn = u => u * u;

const SAMPLES = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];

describe('standardFamilyFromOut', () => {
  it('keeps `out` as the source and derives the other three by transform', () => {
    const family = standardFamilyFromOut(probe);
    const expectedIn = reverseEasingFn(probe);
    const expectedInOut = mirrorEasingFnToLeft(probe);
    const expectedOutIn = mirrorEasingFnToRight(probe);
    for (const u of SAMPLES) {
      expect(family.out(u)).toBe(probe(u));
      expect(family.in(u)).toBeCloseTo(expectedIn(u), 12);
      expect(family.inOut(u)).toBeCloseTo(expectedInOut(u), 12);
      expect(family.outIn(u)).toBeCloseTo(expectedOutIn(u), 12);
    }
  });
});

describe('standardFamilyFromIn', () => {
  it('keeps `in` as the source and derives the other three by transform', () => {
    const family = standardFamilyFromIn(probe);
    const expectedOut = reverseEasingFn(probe);
    const expectedInOut = mirrorEasingFnToRight(probe);
    const expectedOutIn = mirrorEasingFnToLeft(probe);
    for (const u of SAMPLES) {
      expect(family.in(u)).toBe(probe(u));
      expect(family.out(u)).toBeCloseTo(expectedOut(u), 12);
      expect(family.inOut(u)).toBeCloseTo(expectedInOut(u), 12);
      expect(family.outIn(u)).toBeCloseTo(expectedOutIn(u), 12);
    }
  });
});

describe('makeCallableFamilyFromIn', () => {
  it('exposes defaults as properties and is callable for custom config', () => {
    const family = makeCallableFamilyFromIn(
      (power: number) => (u => u ** power) as EasingFn,
      2,
    );
    // Defaults (power = 2) exposed as properties.
    expect(family.in(0.5)).toBeCloseTo(0.25, 12);
    // Callable with custom config (power = 3) returns a fresh family.
    expect(family(3).in(0.5)).toBeCloseTo(0.125, 12);
  });
});
