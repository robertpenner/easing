/**
 * Type-only tests for outerSpring, parallel to innerSpring.test-d.ts.
 *
 * Verifies XOR between v0 and amplitude on `SpringBoundedConfig`, and the
 * `decay` brand widening (`NormalizedProgress | number`).
 */
import type { NormalizedProgress } from '@penner/smart-primitive';
import { expectTypeOf, test } from 'vitest';
import type { StandardEasingFamily } from '../types';
import type { SpringBoundedConfig } from './innerSpring';
import { outerSpring } from './outerSpring';

test('v0-only config is assignable to SpringBoundedConfig (outerSpring)', () => {
  const config: SpringBoundedConfig = { v0: 3, bounces: 2 };
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});

test('amplitude-only config is assignable to SpringBoundedConfig (outerSpring)', () => {
  const config: SpringBoundedConfig = { amplitude: 0.5, bounces: 2 };
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});

test('empty config is assignable to SpringBoundedConfig (outerSpring)', () => {
  const config: SpringBoundedConfig = {};
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});

test('v0 and amplitude together are rejected (outerSpring)', () => {
  expectTypeOf<{
    v0: number;
    amplitude: number;
  }>().not.toExtend<SpringBoundedConfig>();
});

test('outerSpring({ v0 }) returns StandardEasingFamily', () => {
  const family = outerSpring({ v0: 3 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('outerSpring({ amplitude }) returns StandardEasingFamily', () => {
  const family = outerSpring({ amplitude: 0.5 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('outerSpring.out is callable as EasingFn', () => {
  expectTypeOf(outerSpring.out).toBeFunction();
});

test('decay accepts a plain number literal (outerSpring)', () => {
  const config: SpringBoundedConfig = { decay: 0.5 };
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});

test('decay accepts a NormalizedProgress-branded value (outerSpring)', () => {
  const branded: NormalizedProgress = 0.5;
  const config: SpringBoundedConfig = { decay: branded };
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});
