import type {
  CallableEasingFamily,
  EasingFn,
  StandardEasingFamily,
} from './types';
import {
  mirrorEasingFnToLeft,
  mirrorEasingFnToRight,
  reverseEasingFn,
} from './utils';

/**
 * Assemble the four standard variants from a single `out` curve.
 *
 * The canonical derivation for "ease-out-first" families (spring, bounce,
 * physicsSpring): `in` is the 180° reverse, `inOut`/`outIn` are the two
 * midpoint mirrors. This is the one place the out→{in,inOut,outIn} mapping
 * lives, so families never re-spell the transform quartet.
 */
export function standardFamilyFromOut(out: EasingFn): StandardEasingFamily {
  return {
    in: reverseEasingFn(out),
    out,
    inOut: mirrorEasingFnToLeft(out),
    outIn: mirrorEasingFnToRight(out),
  };
}

/**
 * Assemble the four standard variants from a single `in` curve.
 *
 * The mirror image of {@link standardFamilyFromOut} for "ease-in-first"
 * families (flex): `out` is the reverse, and the two midpoint mirrors swap
 * roles relative to the out-first case (`inOut` mirrors to the right, `outIn`
 * to the left).
 */
export function standardFamilyFromIn(easeIn: EasingFn): StandardEasingFamily {
  return {
    in: easeIn,
    out: reverseEasingFn(easeIn),
    inOut: mirrorEasingFnToRight(easeIn),
    outIn: mirrorEasingFnToLeft(easeIn),
  };
}

/**
 * Build a `CallableEasingFamily` from a factory that returns a full
 * `StandardEasingFamily`. Use this when the four variants need
 * independent custom implementations (e.g. `back`, `bounce`, `flex`).
 */
export function makeCallableFamily<TConfig>(
  factory: (config: TConfig) => StandardEasingFamily,
  defaultConfig: TConfig,
): CallableEasingFamily<TConfig> {
  const defaults = factory(defaultConfig);
  const fn = (config: TConfig): StandardEasingFamily => factory(config);
  return Object.assign(fn, defaults) as CallableEasingFamily<TConfig>;
}

/**
 * Build a `CallableEasingFamily` from an `out`-only factory. The other
 * three variants are derived by reverse and mirror utilities, which is
 * the canonical pattern for the spring family. Removes the boilerplate
 * `createXxxFamily` wrappers that just call `createXxxOut` and assemble
 * `{ in, out, inOut, outIn }`.
 */
export function makeCallableFamilyFromOut<TConfig>(
  outFactory: (config: TConfig) => EasingFn,
  defaultConfig: TConfig,
): CallableEasingFamily<TConfig> {
  return makeCallableFamily(
    config => standardFamilyFromOut(outFactory(config)),
    defaultConfig,
  );
}

/**
 * Build a `CallableEasingFamily` from an `in`-only factory — the
 * mirror image of {@link makeCallableFamilyFromOut} for "ease-in-first"
 * families such as `flex`.
 */
export function makeCallableFamilyFromIn<TConfig>(
  inFactory: (config: TConfig) => EasingFn,
  defaultConfig: TConfig,
): CallableEasingFamily<TConfig> {
  return makeCallableFamily(
    config => standardFamilyFromIn(inFactory(config)),
    defaultConfig,
  );
}
