/**
 * Self-replacing lazy getter: replaces itself with a data property on first access.
 * @see Also cachedGetter which uses a simple closure caching.
 */
export function lazyGetter<T extends object, K extends string & keyof T>(
  target: T,
  key: K,
  compute: () => T[K],
): void {
  Object.defineProperty(target, key, {
    get() {
      const value = compute();
      Object.defineProperty(this, key, { value, enumerable: true });
      return value;
    },
    configurable: true,
    enumerable: true,
  });
}
