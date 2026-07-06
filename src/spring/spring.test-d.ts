/**
 * Type tests for the spring overloaded call signatures and BounceCount brand.
 *
 * Mutual exclusion of v0 / amplitude / overshoot is enforced by the SpringFamily
 * overloads, not by SpringConfig itself. Tests therefore check the call site
 * (spring(config)) rather than assignability to SpringConfig.
 */
import type { NormalizedProgress } from '@penner/smart-primitive';
import { expectTypeOf, test } from 'vitest';
import type { StandardEasingFamily } from '../types';
import type { BounceCount } from './innerSpring';
import type { SpringBaseConfig, SpringFamily } from './spring';
import { spring } from './spring';

// =============================================================================
// BounceCount brand tests
// =============================================================================

test('plain number is assignable to BounceCount (SmartPrimitive allows unbranded assignment)', () => {
  const b: BounceCount = 3;
  expectTypeOf(b).toExtend<number>();
});

test('BounceCount is assignable to bounces field in SpringConfigBase', () => {
  const bounces: BounceCount = 2;
  const config: SpringBaseConfig = { bounces };
  expectTypeOf(config).toExtend<SpringBaseConfig>();
});

// =============================================================================
// spring() call-site: positive cases
// =============================================================================

test('spring({ v0 }) returns StandardEasingFamily', () => {
  const family = spring({ v0: 3 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('spring({ amplitude }) returns StandardEasingFamily', () => {
  const family = spring({ amplitude: 0.5 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('spring({ overshoot }) returns StandardEasingFamily', () => {
  const family = spring({ overshoot: 0.3 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('spring() with no args returns StandardEasingFamily', () => {
  const family = spring();
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('spring.out is callable as an easing function', () => {
  expectTypeOf(spring.out).toBeFunction();
});

test('spring is typed as SpringFamily', () => {
  expectTypeOf(spring).toExtend<SpringFamily>();
});

// =============================================================================
// spring() call-site: mutual exclusion (enforced by overload ? never params)
// =============================================================================

test('spring({ v0, amplitude }) is a compile error', () => {
  // @ts-expect-error — v0 and amplitude are mutually exclusive
  spring({ v0: 5, amplitude: 0.3 });
});

test('spring({ v0, overshoot }) is a compile error', () => {
  // @ts-expect-error — v0 and overshoot are mutually exclusive
  spring({ v0: 5, overshoot: 0.3 });
});

test('spring({ amplitude, overshoot }) is a compile error', () => {
  // @ts-expect-error — amplitude and overshoot are mutually exclusive
  spring({ amplitude: 0.4, overshoot: 0.3 });
});

test('spring({ v0, amplitude, overshoot }) is a compile error', () => {
  // @ts-expect-error — all three together are mutually exclusive
  spring({ v0: 5, amplitude: 0.4, overshoot: 0.3 });
});

// =============================================================================
// decay branding tests (NormalizedProgress)
// =============================================================================

test('decay accepts a plain number literal', () => {
  const family = spring({ decay: 0.5 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('decay accepts a NormalizedProgress-branded value', () => {
  const branded: NormalizedProgress = 0.5;
  const family = spring({ decay: branded });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});
