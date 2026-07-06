import fc from 'fast-check';

/**
 * Fast-check global configuration for the easing test suite.
 *
 * FC_SEED — pin the random seed to reproduce a specific failure:
 *   FC_SEED=1234567890 npx vitest run
 *
 * The CI numRuns override (`numRuns: 50 when CI`) was removed as part of
 * #330: PBT files are now excluded from CI entirely, so the compromise is
 * no longer needed. Per-test `numRuns` settings apply unchanged.
 */
const seed = process.env.FC_SEED ? Number(process.env.FC_SEED) : undefined;

fc.configureGlobal({
  ...(seed !== undefined && { seed }),
});
