/**
 * Type-only tests for overBounce, parallel to spring.test-d.ts.
 *
 * Mutual exclusion of `v0` and `overshoot` is enforced by the union shape
 * of `OverBounceConfig` (each branch pins the other key to `never`). Tests
 * therefore check assignability of object literals against the union, plus
 * the callable family return shape.
 */
import { expectTypeOf, test } from 'vitest';
import type { EasingFn, StandardEasingFamily } from '../types';
import type {
  OverBounceBaseConfig,
  OverBounceConfig,
  OverBounceOvershootConfig,
  OverBounceV0Config,
} from './overBounce';
import { createOverBounceOut, overBounce } from './overBounce';

// =============================================================================
// Config branch assignability
// =============================================================================

test('overshoot-only config is assignable to OverBounceConfig', () => {
  const config: OverBounceConfig = { overshoot: 0.3 };
  expectTypeOf(config).toExtend<OverBounceConfig>();
});

test('v0-only config is assignable to OverBounceConfig', () => {
  const config: OverBounceConfig = { v0: 3 };
  expectTypeOf(config).toExtend<OverBounceConfig>();
});

test('base-only config (no v0, no overshoot) is assignable to OverBounceConfig', () => {
  const config: OverBounceConfig = { bounces: 4, decay: 0.5 };
  expectTypeOf(config).toExtend<OverBounceConfig>();
});

test('empty config is assignable to OverBounceConfig', () => {
  const config: OverBounceConfig = {};
  expectTypeOf(config).toExtend<OverBounceConfig>();
});

test('overshoot config combined with base shape is assignable', () => {
  const config: OverBounceOvershootConfig = {
    overshoot: 0.4,
    bounces: 5,
    decay: 0.7,
  };
  expectTypeOf(config).toExtend<OverBounceConfig>();
});

test('v0 config combined with base shape is assignable', () => {
  const config: OverBounceV0Config = { v0: 4, bounces: 2, decay: 0.5 };
  expectTypeOf(config).toExtend<OverBounceConfig>();
});

// =============================================================================
// Mutual exclusion of v0 and overshoot
// =============================================================================

test('v0 and overshoot together are rejected by OverBounceConfig', () => {
  expectTypeOf<{
    v0: number;
    overshoot: number;
  }>().not.toExtend<OverBounceConfig>();
});

test('overBounce({ v0, overshoot }) is a compile error', () => {
  // @ts-expect-error — v0 and overshoot are mutually exclusive
  overBounce({ v0: 5, overshoot: 0.3 });
});

test('createOverBounceOut({ v0, overshoot }) is a compile error', () => {
  // @ts-expect-error — v0 and overshoot are mutually exclusive
  createOverBounceOut({ v0: 5, overshoot: 0.3 });
});

// =============================================================================
// overBounce() call-site return shapes
// =============================================================================

test('overBounce({ overshoot }) returns StandardEasingFamily', () => {
  const family = overBounce({ overshoot: 0.3 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('overBounce({ v0 }) returns StandardEasingFamily', () => {
  const family = overBounce({ v0: 3 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('overBounce({ bounces, decay }) returns StandardEasingFamily', () => {
  const family = overBounce({ bounces: 4, decay: 0.5 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('overBounce() with no args returns StandardEasingFamily', () => {
  const family = overBounce({});
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

// =============================================================================
// Static variants on the family object
// =============================================================================

test('overBounce.out is callable as an easing function', () => {
  expectTypeOf(overBounce.out).toBeFunction();
});

test('overBounce.in / .inOut / .outIn are easing functions', () => {
  expectTypeOf(overBounce.in).toBeFunction();
  expectTypeOf(overBounce.inOut).toBeFunction();
  expectTypeOf(overBounce.outIn).toBeFunction();
});

// =============================================================================
// createOverBounceOut return type
// =============================================================================

test('createOverBounceOut returns EasingFn', () => {
  const fn = createOverBounceOut({ overshoot: 0.3 });
  expectTypeOf(fn).toExtend<EasingFn>();
});

test('createOverBounceOut accepts no args', () => {
  const fn = createOverBounceOut();
  expectTypeOf(fn).toExtend<EasingFn>();
});

// =============================================================================
// OverBounceBaseConfig field types
// =============================================================================

test('bounces accepts a plain number', () => {
  const config: OverBounceBaseConfig = { bounces: 3 };
  expectTypeOf(config).toExtend<OverBounceBaseConfig>();
});

test('decay accepts a plain number', () => {
  const config: OverBounceBaseConfig = { decay: 0.6 };
  expectTypeOf(config).toExtend<OverBounceBaseConfig>();
});
