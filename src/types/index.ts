import type { WithInteger, WithKind } from '@penner/smart-primitive';
import {
  NormalizedAcceleration,
  NormalizedProgress,
  NormalizedTime,
  NormalizedVelocity,
} from '@penner/smart-primitive';
/**
 * Core types for the @penner/easing package
 */

/**
 * A positive integer counting bounces (arc-like trajectories away from y = 1).
 *
 * Used across the entire spring and bounce families:
 * `spring`, `innerSpring`, `outerSpring`, `physicsSpring`, `bounce`, `overBounce`.
 */
export type BounceCount = WithInteger & WithKind<'bounce'>;

/**
 * Easing function that maps normalized time (0→1) to normalized progress (0→1)
 */
export type EasingFn = (u: NormalizedTime) => NormalizedProgress;

/**
 * Function that transforms an easing function into a new easing function
 * Used for creating variations like reverse or mirror
 */
export type EasingFnTransform = (fn: EasingFn) => EasingFn;

/**
 * Function that maps real time to a real position value — the trajectory.
 * Analogous to an f-curve in Blender or a Value Graph in After Effects.
 *
 * @template TTime - Time unit type (e.g., Seconds, Milliseconds)
 * @template TPos  - Position unit type (e.g., Pixels, Degrees)
 */
export type PositionFn<
  TTime extends number = number,
  TPos extends number = number,
> = (t: TTime) => TPos;

/**
 * Function that returns the velocity (slope/derivative) of an easing function at a given normalized time.
 */
// TODO: rename to NormalizedVelocityFn so VelocityFn is available for the more general case?
// TODO: make the time parameter generic?
export type VelocityFn = (u: NormalizedTime) => NormalizedVelocity;

/**
 * Function that returns the acceleration (second derivative) of an easing function at a given normalized time.
 */
export type AccelerationFn = (u: NormalizedTime) => NormalizedAcceleration;

/**
 * Function that returns the jerk (third derivative) of an easing function at a given normalized time.
 */
export type JerkFn = (u: NormalizedTime) => number;

/**
 * A configurable easing family where `.in/.out/.inOut/.outIn` are always EasingFns.
 * Calling the family as a function with config returns a new StandardEasingFamily.
 * Accessing properties directly uses the default config.
 */
export type CallableEasingFamily<TConfig> = StandardEasingFamily & {
  (config: TConfig): StandardEasingFamily;
};

/**
 * Standard easing types without configuration
 */
export interface StandardEasingFamily {
  /** Ease-in variant */
  in: EasingFn;

  /** Ease-out variant */
  out: EasingFn;

  /** Ease-in-out variant */
  inOut: EasingFn;

  /** Ease-out-in variant */
  outIn: EasingFn;
}
