/**
 * Force-based easing — second-order motion under arbitrary forces.
 *
 * The general model is Newton's second law (F = ma, with m = 1):
 *
 *   ẍ = ΣFᵢ(t, x, v)
 *
 * `force()` is the most general primitive: it accepts an array of force
 * functions that are summed at each time step. `viscous()` is a convenience
 * that adds viscous drag −γẋ as one of the forces.
 *
 * The object starts at rest (x = 0, v = 0). Forces drive it forward,
 * and the inertial term ẍ gives the system "memory" — the object builds
 * momentum, coasts, and gradually decelerates.
 *
 * After integration, the position curve x(t) is normalized so that
 * f(0) = 0 and f(1) = 1, producing a valid easing function.
 */

export type { CompressionConfig } from './compression';
// Concrete easings
export { compression } from './compression';

// Force primitives
export { force } from './force';
// Shared infrastructure
export type { ForceFn, ForceState } from './integrate';
export { integrate, NUM_SAMPLES, tableToEasing } from './integrate';
export { powerLawForce } from './powerLawForce';
export type { SwimConfig } from './swim';
export { swim } from './swim';
export type { SwimAnalyticConfig } from './swimAnalytic';
export { swimAnalytic } from './swimAnalytic';
export type { ViscousConfig } from './viscous';
export { viscous } from './viscous';
export { viscousDrag } from './viscousDrag';
export type { ViscousPowerConfig } from './viscousPower';
export { viscousPower } from './viscousPower';
