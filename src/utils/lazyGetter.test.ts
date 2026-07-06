import { describe, expect, it, vi } from 'vitest';
import { lazyGetter } from './lazyGetter';

describe('lazyGetter', () => {
  it('defines a getter on the target', () => {
    const obj: { value: number } = {} as never;
    lazyGetter(obj, 'value', () => 42);

    const desc = Object.getOwnPropertyDescriptor(obj, 'value');
    expect(desc?.get).toBeDefined();
  });

  it('returns the computed value on access', () => {
    const obj: { value: number } = {} as never;
    lazyGetter(obj, 'value', () => 42);

    expect(obj.value).toBe(42);
  });

  it('calls compute only once', () => {
    const compute = vi.fn(() => 42);
    const obj: { value: number } = {} as never;
    lazyGetter(obj, 'value', compute);

    void obj.value;
    void obj.value;
    void obj.value;

    expect(compute).toHaveBeenCalledTimes(1);
  });

  it('caches the result across accesses', () => {
    const obj: { value: object } = {} as never;
    lazyGetter(obj, 'value', () => ({}));

    expect(obj.value).toBe(obj.value);
  });

  it('replaces the getter with a data property after first access', () => {
    const obj: { value: number } = {} as never;
    lazyGetter(obj, 'value', () => 42);

    const descBefore = Object.getOwnPropertyDescriptor(obj, 'value');
    expect(descBefore?.get).toBeDefined();
    expect(descBefore?.value).toBeUndefined();

    const result = obj.value;

    const descAfter = Object.getOwnPropertyDescriptor(obj, 'value');
    expect(descAfter?.get).toBeUndefined();
    expect(descAfter?.value).toBe(result);
  });

  it('is configurable and enumerable', () => {
    const obj: { value: number } = {} as never;
    lazyGetter(obj, 'value', () => 42);

    const desc = Object.getOwnPropertyDescriptor(obj, 'value');
    expect(desc?.configurable).toBe(true);
    expect(desc?.enumerable).toBe(true);
  });
});
