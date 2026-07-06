/**
 * Compression easing — pushing against increasing back-pressure.
 *
 * Models the feel of compressing air in a closed cylinder (bicycle pump,
 * syringe, pneumatic press): a constant driving force meets an opposing
 * pressure that rises as the remaining volume shrinks.
 *
 *   ẍ = F_drive − F_pressure(x) − γẋ
 *
 * where:
 *   F_drive    = 1                                    (constant push)
 *   F_pressure = 20 · stiffness · x / (wall − x + ε)   (scaled Boyle's law excess pressure)
 *   −γẋ        = viscous friction in the cylinder
 *
 * The pressure starts at zero (no compression) and grows without bound
 * as the piston approaches the wall — producing an easing that starts
 * freely, then progressively resists: the "hitting a wall" feel.
 *
 * An optional **resistance vibration** layer adds an analytic power chirp
 * on top of the integrated curve, driven by compression progress f(t):
 *
 *   g(t) = f(t) + amplitude · f(t)ⁿ · sin(2π · cycles · (−ln(1 − f(t)))^chirp)
 *
 * Amplitude grows with position f(t). Frequency is driven by −ln(1 − f),
 * which diverges as f → 1, so oscillations accelerate as the piston
 * approaches the wall — matching pressure ∝ 1/(1 − f).
 *
 * Since the driving force is constant, its absolute magnitude cancels in
 * normalization. Only `stiffness` (pressure strength) and `gamma`
 * (friction) affect the base curve shape.
 */

import type { EasingFn } from '../types';
import { force } from './force';
import type { ForceFn } from './integrate';
import { viscousDrag } from './viscousDrag';

/**
 * Configuration for compression easing.
 */
export interface CompressionConfig {
  /**
   * Back-pressure strength relative to the driving force.
   *
   * Controls how strongly the compressed medium pushes back.
   * Higher values make the easing flatten more sharply near the end:
   *   - 0.1: light resistance — mostly linear feel
   *   - 0.5: moderate compression — noticeable slowdown near end
   *   - 2:   heavy compression — progress nearly stalls near the end
   *
   * @default 0.5
   */
  stiffness?: number;

  /**
   * Damping coefficient γ. Friction in the cylinder.
   *
   * Damping is essential for compression — without it, the second-order
   * system oscillates around the equilibrium instead of settling.
   *   - 10: light friction — some overshoot possible
   *   - 20: moderate friction — smooth compression feel
   *   - 40: heavy friction — sluggish, heavily dampened
   *
   * @default 20
   */
  gamma?: number;

  /**
   * Peak amplitude of the resistance vibration.
   *
   * Controls the maximum displacement of the rattling/buzzing overlay
   * at t = 1. Set to 0 to disable vibration entirely.
   *   - 0:    no vibration
   *   - 0.02: subtle tremor
   *   - 0.05: noticeable rattle
   *   - 0.1:  aggressive buzz
   *
   * @default 0
   */
  vibration?: number;

  /**
   * Number of vibration oscillation cycles across [0, 1].
   *
   * Controls how many full sine wave cycles occur. The actual number
   * of visible oscillations is higher near t = 1 due to the frequency
   * chirp (controlled by `vibrationChirp`).
   *   - 3:  a few slow wobbles
   *   - 8:  moderate rattling
   *   - 20: rapid buzzing
   *
   * @default 8
   */
  vibrationCycles?: number;

  /**
   * Envelope exponent — controls how quickly vibration amplitude
   * builds with compression progress.
   *
   * The envelope is f(t)ⁿ, so higher values concentrate vibration
   * near maximum compression:
   *   - 1: linear ramp (vibration throughout)
   *   - 2: quadratic (mostly in the last third)
   *   - 4: quartic (almost all near the end)
   *
   * @default 2
   */
  vibrationEnvelope?: number;

  /**
   * Chirp exponent — controls how dramatically vibration frequency
   * increases near the wall.
   *
   * The phase is `cycles · (−ln(1 − f))^chirp`, where −ln(1 − f)
   * diverges as f → 1 (frequency proportional to pressure).
   * The chirp exponent amplifies or softens this divergence:
   *   - 0.5: mild frequency increase near the wall
   *   - 1:   frequency proportional to pressure (natural)
   *   - 2:   dramatic frequency acceleration near the wall
   *
   * @default 1
   */
  vibrationChirp?: number;
}

/**
 * Create a compression easing function — constant push against rising pressure.
 *
 * The object is driven by a constant force and opposed by excess pressure
 * from Boyle's law, internally scaled so that the x/(1−x) divergence
 * produces dramatic slowdown even at moderate stiffness values.
 *
 * An optional resistance vibration adds a pressure-driven chirp:
 *   g(t) = f(t) + amplitude · f(t)ⁿ · sin(2π · cycles · (−ln(1 − f(t)))^chirp)
 *
 * @example
 * ```ts
 * // Default: moderate compression, no vibration
 * const ease = compression();
 *
 * // Heavy compression with subtle rattle
 * const rattle = compression({ stiffness: 3, vibration: 0.03 });
 *
 * // Aggressive buzz concentrated at the end
 * const buzz = compression({
 *   stiffness: 5,
 *   vibration: 0.05,
 *   vibrationCycles: 15,
 *   vibrationEnvelope: 4,
 * });
 * ```
 *
 * @returns An easing function f: [0, 1] → [0, 1]
 */
export function compression({
  stiffness = 0.5,
  gamma = 20,
  vibration = 0,
  vibrationCycles = 8,
  vibrationEnvelope = 2,
  vibrationChirp = 1,
}: CompressionConfig = {}): EasingFn {
  // Wall position in raw integration space — the piston compresses
  // gas into a chamber of this length. The object approaches but
  // never reaches the wall; normalization maps the final position to 1.
  const wall = 1;
  // Small term prevents division by zero at the wall
  const softness = 0.001;

  // Internal pressure scale — maps user-facing stiffness to a force
  // magnitude large enough that x/(1−x) creates dramatic slowdown.
  const pressureScale = stiffness * 20;

  const forces: ForceFn[] = [
    // Constant driving force
    () => 1,
    // Back-pressure (Boyle's law excess): zero at x=0, diverges at x=wall.
    // P_excess = scale · x / (L − x). The x numerator ensures zero initial
    // pressure, while the high scale makes the 1/(1−x) divergence dominant.
    ({ position }) =>
      (-pressureScale * position) / (wall - position + softness),
  ];

  if (gamma > 0) {
    forces.push(viscousDrag(gamma));
  }

  const baseEasing = force(forces);

  // No vibration — return the base curve directly
  if (vibration <= 0) {
    return baseEasing;
  }

  // Resistance vibration: frequency increases with compression pressure.
  // Amplitude is driven by position f(t). Frequency is driven by
  // −ln(1 − f), which diverges as f → 1 — oscillations accelerate
  // as the piston approaches the wall, matching pressure ∝ 1/(1−f).
  //   envelope(f) = fⁿ                                    (amplitude grows with compression)
  //   phase(f)    = 2π · cycles · (−ln(1 − f))^chirp      (frequency ∝ pressure)
  //   g(t)        = f(t) + vibration · envelope(f) · sin(phase(f))
  const twoPiCycles = 2 * Math.PI * vibrationCycles;

  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;

    const base = baseEasing(t);
    const envelope = Math.pow(base, vibrationEnvelope);
    // −ln(1 − f) grows slowly near f=0 and diverges near f=1,
    // so oscillations are sparse at the start and dense at the end.
    const logPressure = -0.5 * Math.log(1 - base + 1e-10);
    const phase = twoPiCycles * Math.pow(logPressure, vibrationChirp);
    return base + vibration * envelope * Math.sin(phase);
  };
}
