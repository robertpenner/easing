/**
 * Type-only tests for softsignClamp.
 */

import type {
  Factor,
  NormalizedVelocity,
  SignedNormalized,
} from '@penner/smart-primitive';
import { expectTypeOf, test } from 'vitest';
import { softsignClamp } from './softsignClamp';

// =============================================================================
// Return type preserves input brand intersected with SignedNormalized
// =============================================================================

test('returns SignedNormalized when given a plain number', () => {
  const result = softsignClamp(2);
  expectTypeOf(result).toExtend<SignedNormalized>();
});

test('preserves NormalizedVelocity brand in return type', () => {
  const v: NormalizedVelocity = 2;
  const result = softsignClamp(v);
  expectTypeOf(result).toEqualTypeOf<NormalizedVelocity & SignedNormalized>();
});

test('return type extends SignedNormalized regardless of input brand', () => {
  const v: NormalizedVelocity = 2;
  const result = softsignClamp(v);
  expectTypeOf(result).toExtend<SignedNormalized>();
});

test('return type extends input brand', () => {
  const v: NormalizedVelocity = 2;
  const result = softsignClamp(v);
  expectTypeOf(result).toExtend<NormalizedVelocity>();
});

test('k parameter accepts Factor type', () => {
  const k: Factor = 0.2;
  const result = softsignClamp(1, k);
  expectTypeOf(result).toExtend<SignedNormalized>();
});

test('return type is assignable to number', () => {
  const result = softsignClamp(2);
  expectTypeOf(result).toExtend<number>();
});
