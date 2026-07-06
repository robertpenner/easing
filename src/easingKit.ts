import type { CSSEasing } from '@penner/smart-primitive';
import type { AccelerationFn, EasingFn, JerkFn, VelocityFn } from './types';
import {
  createAccelerationFn,
  createJerkFn,
  createVelocityFn,
  easingFnToCssLinear,
} from './utils';
import { lazyGetter } from './utils/lazyGetter';

/** Recipe for recreating this easing: which factory produced it and with what args. */
export type EasingKitMeta = {
  factory: string;
  factoryArgs: unknown[];
};

/** Options for creating an EasingKit. */
export interface EasingKitOptions {
  /** The easing function to wrap. */
  easingFn: EasingFn;
  /** Optional analytical velocity function — overrides the default numerical derivative. */
  velocityFn?: VelocityFn;
  /** Optional analytical acceleration function — overrides the default numerical second derivative. */
  accelerationFn?: AccelerationFn;
  /** Optional analytical jerk function — overrides the default numerical third derivative. */
  jerkFn?: JerkFn;
  /** Metadata recording which factory produced this easing. */
  meta?: EasingKitMeta;
}

/**
 * A callable easing function with convenience features attached:
 * CSS string, velocity function/string, and introspection metadata.
 * Stringifies to its CSS easing value via `toString()`.
 *
 * @example
 * ```ts
 * const kit = easingKit({ easingFn: t => Math.sqrt(t), meta: { factory: 'sqrt', factoryArgs: [] } });
 * kit(0.25);          // call directly — 0.5
 * kit.easing;         // CSS linear(...) string
 * kit.velocityFn(0.5); // derivative at t=0.5
 * const { easingFn, easing } = kit; // destructuring works
 * ```
 */
export type EasingKit = EasingFn & {
  /** Self-reference for destructuring: `const { easingFn } = kit` */
  readonly easingFn: EasingKit;

  /** CSS `linear(...)` easing string — lazy, cached */
  readonly easing: CSSEasing;

  /** Analytical calculation where available for specific curves, with generic numerical fallback */
  readonly velocityFn: VelocityFn;

  /** Analytical or numerical second derivative of the easing function — lazy, cached */
  readonly accelerationFn: AccelerationFn;

  /** Analytical or numerical third derivative of the easing function — lazy, cached */
  readonly jerkFn: JerkFn;

  /** CSS `linear(...)` string of the velocity curve — lazy, cached */
  readonly velocity: CSSEasing;

  readonly meta: EasingKitMeta;

  /** Stringifies this object to CSS easing `linear(...)` for convenience in style contexts */
  readonly toString: () => CSSEasing;
};

/**
 * Create an EasingKit: a callable easing function with lazy `easing`, `velocityFn`,
 * `velocity`, and `toString` attached as properties.
 */
export function easingKit(options: EasingKitOptions): EasingKit {
  const {
    easingFn,
    velocityFn: customVelocityFn,
    accelerationFn: customAccelerationFn,
    jerkFn: customJerkFn,
    meta = { factory: '', factoryArgs: [] },
  } = options;

  const kit = ((t: number) => easingFn(t)) as unknown as EasingKit;

  lazyGetter(kit, 'easing', () => easingFnToCssLinear({ easingFn }));

  if (customVelocityFn) {
    Object.defineProperty(kit, 'velocityFn', {
      value: customVelocityFn,
      enumerable: true,
    });
  } else {
    lazyGetter(kit, 'velocityFn', () => createVelocityFn(easingFn));
  }

  if (customAccelerationFn) {
    Object.defineProperty(kit, 'accelerationFn', {
      value: customAccelerationFn,
      enumerable: true,
    });
  } else {
    lazyGetter(kit, 'accelerationFn', () => createAccelerationFn(easingFn));
  }

  if (customJerkFn) {
    Object.defineProperty(kit, 'jerkFn', {
      value: customJerkFn,
      enumerable: true,
    });
  } else {
    lazyGetter(kit, 'jerkFn', () => createJerkFn(easingFn));
  }

  lazyGetter(kit, 'velocity', () =>
    easingFnToCssLinear({ easingFn: kit.velocityFn }),
  );

  Object.defineProperties(kit, {
    easingFn: { value: kit, enumerable: true },
    meta: { value: meta, enumerable: true },
    toString: { value: () => kit.easing },
  });

  return kit;
}
