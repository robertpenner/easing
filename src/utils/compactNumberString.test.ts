import { describe, expect, it } from 'vitest';
import { compactNumberString } from './compactNumberString';

describe('compactNumberString', () => {
  it('should strip trailing zeros after decimal', () => {
    expect(compactNumberString('0.000')).toBe('0');
    expect(compactNumberString('1.000')).toBe('1');
    expect(compactNumberString('0.5000')).toBe('.5');
    expect(compactNumberString('1.200')).toBe('1.2');
  });

  it('should remove leading zero for values between 0 and 1', () => {
    expect(compactNumberString('0.5')).toBe('.5');
    expect(compactNumberString('0.123')).toBe('.123');
    expect(compactNumberString('0.0625')).toBe('.0625');
  });

  it('should remove leading zero for negative values between -1 and 0', () => {
    expect(compactNumberString('-0.5')).toBe('-.5');
    expect(compactNumberString('-0.123')).toBe('-.123');
  });

  it('should leave integers unchanged', () => {
    expect(compactNumberString('0')).toBe('0');
    expect(compactNumberString('1')).toBe('1');
    expect(compactNumberString('25')).toBe('25');
    expect(compactNumberString('-3')).toBe('-3');
  });

  it('should leave values with absolute value >= 1 unchanged', () => {
    expect(compactNumberString('1.5')).toBe('1.5');
    expect(compactNumberString('-1.5')).toBe('-1.5');
    expect(compactNumberString('10.25')).toBe('10.25');
  });
});
