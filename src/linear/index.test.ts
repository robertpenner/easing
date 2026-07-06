import { describe, expect, it } from 'vitest';
import { linear } from './index';

describe('linear', () => {
  it('f(0) = 0 exactly', () => {
    expect(linear(0)).toBe(0);
  });

  it('f(1) = 1 exactly', () => {
    expect(linear(1)).toBe(1);
  });

  it('is the identity function', () => {
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      expect(linear(t)).toBe(t);
    }
  });
});
