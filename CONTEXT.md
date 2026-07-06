# Easing — Context

The ubiquitous language of `@penner/easing`. Terms here are user-facing concepts that appear in the public API, JSDoc, and documentation.

## Glossary

### Spring

A family of easing functions that animate to a target value with damped oscillation or settling. The package exposes multiple spring primitives that differ in **construction philosophy** and **boundedness**, not in being arbitrary alternatives.

#### `spring`

A designer-focused spring with intuitive parameters (`bounces`, `decay`, `amplitude` or `v0`) and a **cruise phase** (constant-velocity linear segment) at the start. The cruise phase makes `spring` join smoothly with other easing functions whose tail is at constant velocity, e.g. as the tail of an `accelerate → cruise → decelerate` motion-planning triad.

The cruise phase is the defining feature, not a construction artifact. Variables like `rampSlope` / `rampEnd` in code refer to it; user-facing language always says **cruise** / **cruise phase** / **cruise speed**.

`spring` oscillates on **both sides** of the target line `y = 1`.

> Note: do not refer to this primitive as the "free spring" — it's just `spring`.

#### `physicsSpring`

A strict physical simulation of a damped harmonic oscillator (mass / stiffness / damping). Compatible with the parameterizations used by Figma and similar UI tools. Exposes the same `bounces`/`decay`/`v0` parameters as `spring` for consistency, but underneath is a pure DHO step response (no cruise phase). Use `physicsSpring` when you specifically want physically-correct DHO behavior; use `spring` when you want designer-friendly motion that joins cleanly with other easings.

`physicsSpring` oscillates on both sides of `y = 1`.

#### `outerSpring`

A bounded spring whose oscillation stays **at or above** `y = 1`. Has a cruise phase like `spring`. Useful when overshoot is desired but undershoot is not.

#### `innerSpring`

A bounded spring whose oscillation stays **at or below** `y = 1`. Has a cruise phase like `spring`. Useful when undershoot is desired but overshoot is not (e.g. progress bars, opacity fades).

#### `overdampedSpring`

A non-oscillating spring with a single normalized knob `overdamping ∈ [0, 1]`:

- `0` = critically damped (sharp arrival)
- `0.5` (default) = ζ = 2 (mild overdamping)
- `1` = linear (fully sluggish)

Internally maps via soft saturation: `ζ = 1 / (1 − overdamping)`. Endpoints delegate to the critically damped DHO step response and to `linear`, respectively, so the parameter range is complete with no thrown errors. For exact damping-ratio control or cross-tool spring-physics compatibility, use `physicsSpring({ bounces: 0, dampingRatio })` (planned).

### Bounce

**One bounce = one V-shaped excursion of the curve away from `y = 1` and back to it.**

This single geometric definition unifies the `bounces` parameter across all springs. The internal frequency math differs by primitive (half-cycle of `sin` for two-sided springs, full cycle for bounded springs) only because the geometry of the excursion differs:

- For `spring` / `physicsSpring` (two-sided): each V crosses `y = 1` at its endpoints, with the peak/trough on the opposite side from the previous V. One V = half a sine cycle.
- For `outerSpring` / `innerSpring` (one-sided): each V (or Λ) touches `y = 1` at its endpoints with a peak (or trough) on the same side every time. One V = a full sine cycle.

A user picking `bounces: 3` should always see **three visible humps in the curve**, regardless of which spring primitive they chose.

### Cruise / Cruise phase

A constant-velocity linear segment in an easing curve. Canonical project-wide vocabulary (see `docs/research/cruise-control-spec.md`, `packages/flex-analysis/research/attic/flex-cruise-bezier.md`).

The cruise phase enables clean concatenation of easing curves at a velocity plateau, supporting the **accelerate → cruise → decelerate** motion-planning triad. In `spring`, `outerSpring`, and `innerSpring`, the leading linear segment **is** a cruise phase (head-less degenerate case: zero-length acceleration → cruise → ringing/decelerating tail).

`physicsSpring` has no cruise phase, by design — it is a pure DHO step response.
