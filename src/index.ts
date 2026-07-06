/**
 * @penner/easing - Modern TypeScript implementations of Penner easing functions
 *
 * This package provides tree-shakeable easing functions with modern APIs,
 * physics-based parameters, and comprehensive TypeScript support.
 *
 * @example
 * ```ts
 * // Tree-shakeable imports
 * import { back, bounce, physicsSpring } from '@penner/easing';
 * import { quadratic, cubic } from '@penner/easing';
 *
 * // Use with defaults
 * const progress = bounce.out(time);
 *
 * // Configure with named parameters
 * const bounceOut = bounce({ bounces: 4, decay: 0.95 }).out;
 * const backOut = back({ overshoot: 0.15 }).out;
 * const springOut = physicsSpring({ bounces: 4, decay: 0.9 }).out;
 * ```
 */

// Export easing families
export type { BackConfig } from './back';
export { back, backEaseInVelocity, solveBackStrength } from './back';
export type { BezierConfig, BezierEasingControlPoints } from './bezier';
export { bezier, bezierEasing, fitCubicBezier } from './bezier';
export type {
  BounceConfig,
  OverBounceBaseConfig,
  OverBounceConfig,
  OverBounceOvershootConfig,
  OverBounceV0Config,
} from './bounce';
export { bounce, createOverBounceOut, overBounce } from './bounce';
export { circular } from './circular';
// EasingKit: composite result type and factory for a single easing function
export {
  type EasingKit,
  type EasingKitMeta,
  type EasingKitOptions,
  easingKit,
} from './easingKit';
// Export exponential easing (canonical normalized exponential)
export {
  exponential,
  getExponentialEaseOutEndSlope,
  getExponentialEaseOutMetadata,
  getExponentialEaseOutStartSlope,
  makeExponentialEaseOut,
} from './exponential';
export type { FlexConfig, FlexResult } from './flex';
export {
  calculateFlexParams,
  evalFlexIn,
  evalFlexVelocity,
  flex,
  overshootFromX,
  solveFlexStrength,
} from './flex';
export type {
  CompressionConfig,
  ForceFn,
  ForceState,
  SwimAnalyticConfig,
  SwimConfig,
  ViscousConfig,
  ViscousPowerConfig,
} from './force';
export {
  compression,
  force,
  swim,
  swimAnalytic,
  viscous,
  viscousDrag,
  viscousPower,
} from './force';
// Export standard easings
export { linear } from './linear';
// Export power-based easings
export type { PowerConfig } from './power';
export { cubic, power, quadratic, quartic, quintic } from './power';
export { sine } from './sine';
export {
  smootherstep,
  smootheststep,
  smoothstep,
  smoothstepN,
} from './smoothstep';
export type {
  BounceCount,
  SpringConfig,
  SpringPhysicsConfig,
  SpringPhysicsPeakInfo,
} from './spring';
export {
  amplitudeRatio,
  createSpringOut,
  dampingRate,
  physicsSpring,
  settlingPhaseCorrection,
  spring,
  springPhysicsFirstPeak,
} from './spring';
export type { SpringBoundedConfig } from './spring/innerSpring';
export { innerSpring } from './spring/innerSpring';
export { outerSpring } from './spring/outerSpring';
export type { OverdampedConfig } from './spring/overdampedSpring';
export { overdampedSpring } from './spring/overdampedSpring';
export type { SpringParams, SpringToPennerResult } from './springConversion';
export { pennerToSpring, springToPenner } from './springConversion';
export type { SuperellipseConfig } from './superellipse';
export { superellipse } from './superellipse';
export type { V0Range } from './utils';
// Re-export core types
export type {
  AccelerationFn,
  EasingFn,
  EasingFnTransform,
  JerkFn,
  PositionFn,
  StandardEasingFamily,
  VelocityFn,
} from './types';
export type {
  CreateAccelerationFnOptions,
  CreateJerkFnOptions,
  CreateVelocityFnOptions,
} from './utils';
// Re-export utility functions
export {
  asinhNormalize,
  createAccelerationFn,
  createJerkFn,
  createVelocityFn,
  cssEasingToFn,
  easingFnToCssLinear,
  LN2,
  mirrorEasingFnToLeft,
  mirrorEasingFnToRight,
  mirrorVelocityFnToRight,
  progressWave,
  pruneColinearPoints,
  reverseEasingCSS,
  reverseEasingCSSWithoutSteps,
  reverseEasingFn,
  monotoneV0Range,
  monotoneV0RangeOf,
  softsignClamp,
  softsignNormalize,
  TAU,
  withV0,
  withV0Family,
  withV0FamilyFactory,
} from './utils';
