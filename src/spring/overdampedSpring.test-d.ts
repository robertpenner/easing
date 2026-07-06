/**
 * Type-only tests for OverdampedConfig (overdamping + v0 fields, brand widening).
 */
import type { NormalizedProgress } from '@penner/smart-primitive';
import { expectTypeOf, test } from 'vitest';
import type { StandardEasingFamily } from '../types';
import type { OverdampedConfig } from './overdampedSpring';
import { overdampedSpring } from './overdampedSpring';

test('empty config is assignable to OverdampedConfig', () => {
  const config: OverdampedConfig = {};
  expectTypeOf(config).toExtend<OverdampedConfig>();
});

test('overdamping accepts a plain number literal', () => {
  const config: OverdampedConfig = { overdamping: 0.5 };
  expectTypeOf(config).toExtend<OverdampedConfig>();
});

test('overdamping accepts a NormalizedProgress-branded value', () => {
  const branded: NormalizedProgress = 0.5;
  const config: OverdampedConfig = { overdamping: branded };
  expectTypeOf(config).toExtend<OverdampedConfig>();
});

test('v0 accepts arbitrary numbers (positive, zero, negative)', () => {
  const a: OverdampedConfig = { v0: 0 };
  const b: OverdampedConfig = { v0: 5 };
  const c: OverdampedConfig = { v0: -3 };
  expectTypeOf(a).toExtend<OverdampedConfig>();
  expectTypeOf(b).toExtend<OverdampedConfig>();
  expectTypeOf(c).toExtend<OverdampedConfig>();
});

test('overdamping and v0 may be combined', () => {
  const config: OverdampedConfig = { overdamping: 0.4, v0: 2 };
  expectTypeOf(config).toExtend<OverdampedConfig>();
});

test('overdampedSpring(config) returns StandardEasingFamily', () => {
  const family = overdampedSpring({ overdamping: 0.4 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('overdampedSpring.out is callable as EasingFn', () => {
  expectTypeOf(overdampedSpring.out).toBeFunction();
});
