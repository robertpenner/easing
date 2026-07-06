/**
 * Type tests for SpringPhysicsConfig — verifies v0/amplitude XOR constraint,
 * BounceCount brand, and assignability.
 */
import { expectTypeOf, test } from 'vitest';
import type { StandardEasingFamily } from '../types';
import type { SpringPhysicsConfig } from './index';
import { physicsSpring } from './index';
import type { BounceCount } from './innerSpring';

test('BounceCount is assignable to SpringPhysicsConfig.bounces', () => {
  const bounces: BounceCount = 4;
  const config: SpringPhysicsConfig = { bounces, decay: 0.95 };
  expectTypeOf(config).toExtend<SpringPhysicsConfig>();
});

test('config with bounces and decay is assignable to SpringPhysicsConfig', () => {
  const config: SpringPhysicsConfig = { bounces: 4, decay: 0.95 };
  expectTypeOf(config).toExtend<SpringPhysicsConfig>();
});

test('config with v0 is assignable to SpringPhysicsConfig', () => {
  const config: SpringPhysicsConfig = { bounces: 4, decay: 0.95, v0: 5 };
  expectTypeOf(config).toExtend<SpringPhysicsConfig>();
});

test('config with amplitude is assignable to SpringPhysicsConfig', () => {
  const config: SpringPhysicsConfig = { bounces: 4, amplitude: 0.6 };
  expectTypeOf(config).toExtend<SpringPhysicsConfig>();
});

test('config with both v0 and amplitude is NOT assignable to SpringPhysicsConfig', () => {
  // @ts-expect-error — v0 and amplitude are mutually exclusive
  const config: SpringPhysicsConfig = { bounces: 4, v0: 5, amplitude: 0.6 };
  void config;
});

test('empty config is assignable to SpringPhysicsConfig', () => {
  const config: SpringPhysicsConfig = {};
  expectTypeOf(config).toExtend<SpringPhysicsConfig>();
});

test('physicsSpring({ v0 }) returns StandardEasingFamily', () => {
  const family = physicsSpring({ v0: 5 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('physicsSpring({ amplitude }) returns StandardEasingFamily', () => {
  const family = physicsSpring({ amplitude: 0.6 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('physicsSpring.out is callable as EasingFn', () => {
  expectTypeOf(physicsSpring.out).toBeFunction();
});
