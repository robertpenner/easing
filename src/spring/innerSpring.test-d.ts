/**
 * Type-only tests for SpringBoundedConfig XOR constraint.
 *
 * Verifies that v0 and amplitude are mutually exclusive — passing both
 * should be a compile error, while each branch alone is valid.
 */
import type { NormalizedProgress } from '@penner/smart-primitive';
import { expectTypeOf, test } from 'vitest';
import type { StandardEasingFamily } from '../types';
import type { SpringBoundedConfig } from './innerSpring';
import { innerSpring } from './innerSpring';

// =============================================================================
// SpringBoundedConfig shape tests
// =============================================================================

test('v0-only config is assignable to SpringBoundedConfig', () => {
  const config: SpringBoundedConfig = { v0: 3, bounces: 2 };
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});

test('amplitude-only config is assignable to SpringBoundedConfig', () => {
  const config: SpringBoundedConfig = { amplitude: 0.5, bounces: 2 };
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});

test('empty config is assignable to SpringBoundedConfig (amplitude branch defaults)', () => {
  const config: SpringBoundedConfig = {};
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});

test('v0 and amplitude together are rejected', () => {
  expectTypeOf<{
    v0: number;
    amplitude: number;
  }>().not.toExtend<SpringBoundedConfig>();
});

// =============================================================================
// innerSpring call-site return type tests
// =============================================================================

test('innerSpring({ v0 }) returns StandardEasingFamily', () => {
  const family = innerSpring({ v0: 3 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('innerSpring({ amplitude }) returns StandardEasingFamily', () => {
  const family = innerSpring({ amplitude: 0.5 });
  expectTypeOf(family).toExtend<StandardEasingFamily>();
});

test('innerSpring.out is callable as EasingFn', () => {
  expectTypeOf(innerSpring.out).toBeFunction();
});

// =============================================================================
// decay branding tests (PercentProgress | number)
// =============================================================================

test('decay accepts a plain number literal', () => {
  const config: SpringBoundedConfig = { decay: 0.5 };
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});

test('decay accepts a NormalizedProgress-branded value', () => {
  const branded: NormalizedProgress = 0.5;
  const config: SpringBoundedConfig = { decay: branded };
  expectTypeOf(config).toExtend<SpringBoundedConfig>();
});
