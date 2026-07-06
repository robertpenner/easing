/**
 * Spring easing barrel — re-exports all spring-related modules.
 */

// Bounded springs
export type { BounceCount, SpringBoundedConfig } from './innerSpring';
export {
  innerSpring,
  innerSpringAmplitudeToV0,
  innerSpringEffectiveRate,
  innerSpringV0ToAmplitude,
} from './innerSpring';
export {
  outerSpring,
  outerSpringAmplitudeToV0,
  outerSpringEffectiveRate,
  outerSpringV0ToAmplitude,
} from './outerSpring';
// DHO spring
export type {
  SpringPhysicsConfig,
  SpringPhysicsPeakInfo,
} from './physicsSpring';
export { physicsSpring, springPhysicsFirstPeak } from './physicsSpring';
// Spring
export type { SpringConfig } from './spring';
export {
  createSpringOut,
  spring,
  springAmplitudeToV0,
  springV0ToAmplitude,
} from './spring';
// Shared helpers
export {
  amplitudeRatio,
  dampingRate,
  settlingPhaseCorrection,
} from './springHelpers';
