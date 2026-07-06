import { describe, expect, it } from 'vitest';
import { MAX_AMPLITUDE } from './springConstants';
import { amplitudeFromV0, v0FromAmplitude } from './springImpulse';

describe('springImpulse — shared cruise-phase v0 ↔ amplitude relation', () => {
  const rate = Math.PI; // a representative join-slope denominator

  it('maps v0 = 1 to zero amplitude (no oscillation)', () => {
    expect(amplitudeFromV0(1, rate)).toBe(0);
  });

  it('scales amplitude linearly above v0 = 1', () => {
    // A = (v0 − 1) / rate
    expect(amplitudeFromV0(1 + rate * 0.3, rate)).toBeCloseTo(0.3, 12);
  });

  it('floors v0 below 1 to zero amplitude', () => {
    expect(amplitudeFromV0(0, rate)).toBe(0);
    expect(amplitudeFromV0(-5, rate)).toBe(0);
  });

  it('caps amplitude at MAX_AMPLITUDE', () => {
    expect(amplitudeFromV0(1 + rate * 100, rate)).toBe(MAX_AMPLITUDE);
  });

  it('inverts amplitude back to v0', () => {
    expect(v0FromAmplitude(0, rate)).toBe(1);
    expect(v0FromAmplitude(0.3, rate)).toBeCloseTo(1 + rate * 0.3, 12);
  });

  it('round-trips v0 → amplitude → v0 within the unclamped band', () => {
    const v0 = 1 + rate * 0.4;
    expect(v0FromAmplitude(amplitudeFromV0(v0, rate), rate)).toBeCloseTo(
      v0,
      10,
    );
  });
});
