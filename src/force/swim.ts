/**
 * Swimming easing — rhythmic pulsed propulsion through viscous fluid.
 *
 * Models a creature (fish, frog, jellyfish) that kicks in bursts
 * then glides on momentum through viscous fluid:
 *
 *   ẍ + γẋ = F(t)   where F(t) alternates between 1 (kick) and 0 (glide)
 *
 * The kick/glide pattern divides [0, 1] into equal cycles. Within each
 * cycle, force is applied for a fraction (the "effort") then turned off.
 *
 * Since the force is purely time-dependent (not position-dependent),
 * its absolute magnitude cancels in the final normalization. Only the
 * shape of the on/off pattern and the drag coefficient affect the
 * resulting easing curve.
 */

import type { EasingFn } from '../types';
import { viscous } from './viscous';

/**
 * Configuration for swimming easing — rhythmic pulsed propulsion.
 */
export interface SwimConfig {
  /**
   * Number of kick/stroke cycles within the easing duration.
   *
   * Each cycle consists of a kick phase (force on) followed by a
   * glide phase (force off, coasting on momentum).
   *   - 1: single kick then long glide (frog leap)
   *   - 2.5: partial final cycle (kick starts but is cut short)
   *   - 3: rhythmic swimming (fish cruising)
   *   - 5+: rapid pulsing (jellyfish)
   *
   * Non-integer values are valid — the final cycle will be partial.
   *
   * @default 3
   */
  strokes?: number;

  /**
   * Duty cycle — the fraction of each cycle spent actively kicking.
   *
   * Controls the kick-to-glide ratio within each stroke:
   *   - 0.2: short burst, long glide (efficient cruising)
   *   - 0.5: equal kick and glide
   *   - 0.8: long sustained kick, brief glide (sprint)
   *
   * @default 0.4
   */
  effort?: number;

  /**
   * Damping coefficient γ. Controls water viscosity.
   *
   * Determines how quickly the object decelerates during glide phases:
   *   - 2:  low drag — long coasting, strokes blend together smoothly
   *   - 6:  moderate drag — visible kick/glide rhythm
   *   - 20: high drag — sharp scalloping, speed drops fast between kicks
   *
   * @default 6
   */
  drag?: number;
}

/**
 * Create a swimming easing function — pulsed force through viscous fluid.
 *
 * Models a creature that kicks in rhythmic bursts then glides on momentum.
 * During each kick phase, a constant force accelerates the object. During
 * each glide phase, no force is applied and viscous drag decelerates it.
 * The inertia (second-order dynamics) lets the object coast between kicks,
 * creating the characteristic surge-and-glide rhythm of swimming.
 *
 * Built on top of `viscous()` using the strategy pattern: the pulsed
 * on/off force is passed as a custom `forceFn`.
 *
 * The curve shape depends only on strokes, effort, and drag — force
 * magnitude cancels in normalization since the force is time-dependent
 * (scaling force scales position proportionally, and normalization
 * divides it back out).
 *
 * @example
 * ```ts
 * // Default: 3 strokes, moderate effort and drag
 * const ease = swim();
 *
 * // Frog leap: one powerful kick, long glide
 * const frog = swim({ strokes: 1, effort: 0.3, drag: 4 });
 *
 * // Jellyfish: many rapid pulses through thick water
 * const jelly = swim({ strokes: 6, effort: 0.2, drag: 15 });
 * ```
 *
 * @returns An easing function f: [0, 1] → [0, 1]
 */
export function swim({
  strokes = 3,
  effort = 0.4,
  drag = 6,
}: SwimConfig = {}): EasingFn {
  const cyclePeriod = 1 / strokes;
  const kickDuration = cyclePeriod * effort;

  // Time-dependent pulsed force: on during kick phase, off during glide.
  // Force magnitude is 1 (arbitrary — cancels in normalization).
  return viscous({
    forceFn: ({ time }) => {
      const phaseWithinCycle = time % cyclePeriod;
      return phaseWithinCycle < kickDuration ? 1 : 0;
    },
    gamma: drag,
  });
}
