/**
 * Viscous drag force — resists motion proportionally to velocity.
 *
 * Models the drag experienced by an object moving through fluid:
 *
 *   F_drag = −γ·v
 *
 * The force always opposes the direction of motion. Higher gamma
 * values model thicker fluid (more resistance).
 */

import type { ForceFn } from './integrate';

/**
 * Create a viscous drag force function.
 *
 * @param gamma - Damping coefficient γ. The drag force is −γ·velocity.
 *   - 5:   light fluid (water-like)
 *   - 24:  moderate viscosity
 *   - 100: very thick fluid (honey-like)
 * @returns A ForceFn that applies F = −γ·v
 */
export function viscousDrag(gamma: number): ForceFn {
  return ({ velocity }) => -gamma * velocity;
}
