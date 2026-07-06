import { bench, describe } from 'vitest';
import { solveBackStrength as _solveBackStrength } from '../back';
import {
  evalFlexIn as _evalFlexIn,
  solveFlexStrength as _solveFlexStrength,
  flex,
} from '.';

const SAMPLES = 1000;
const ts = Array.from({ length: SAMPLES }, (_, i) => i / (SAMPLES - 1));

// Extract imported functions to local refs to avoid ESM live binding overhead
const solveFlexStrength = _solveFlexStrength;
const solveBackStrength = _solveBackStrength;
const evalFlexIn = _evalFlexIn;

// ── Solver cost ────────────────────────────────────────────────────────────

describe('solver cost — solveFlexStrength vs solveBackStrength', () => {
  bench('solveFlexStrength(0.1, 3) — 60-iter bisection', () => {
    solveFlexStrength(0.1, 3);
  });
  bench('solveBackStrength(0.1) — closed-form', () => {
    solveBackStrength(0.1);
  });
});

// ── Hot-path: evalFlexIn vs evalPowerIn ────────────────────────────────────

describe('evalFlexIn vs evalFlexIn(strength=0) — exponent=2', () => {
  const strength = solveFlexStrength(0.1, 2);

  bench('evalFlexIn(t, 2, strength) — overshoot lerp', () => {
    for (const t of ts) evalFlexIn(t, 2, strength);
  });
  bench('evalFlexIn(t, 2, 0) — pure power', () => {
    for (const t of ts) evalFlexIn(t, 2, 0);
  });
});

describe('evalFlexIn vs evalFlexIn(strength=0) — exponent=3', () => {
  const strength = solveFlexStrength(0.1, 3);

  bench('evalFlexIn(t, 3, strength) — overshoot lerp', () => {
    for (const t of ts) evalFlexIn(t, 3, strength);
  });
  bench('evalFlexIn(t, 3, 0) — pure power', () => {
    for (const t of ts) evalFlexIn(t, 3, 0);
  });
});

describe('evalFlexIn vs evalFlexIn(strength=0) — exponent=4', () => {
  const strength = solveFlexStrength(0.1, 4);

  bench('evalFlexIn(t, 4, strength) — overshoot lerp', () => {
    for (const t of ts) evalFlexIn(t, 4, strength);
  });
  bench('evalFlexIn(t, 4, 0) — pure power', () => {
    for (const t of ts) evalFlexIn(t, 4, 0);
  });
});

// ── Direction wrapper overhead ─────────────────────────────────────────────

describe('flex direction wrapper overhead', () => {
  const strength = solveFlexStrength(0.1, 3);
  const flexFamily = flex({ power: 3, overshoot: 0.1 });

  const flexIn = flexFamily.in;
  const flexOut = flexFamily.out;
  const flexInOut = flexFamily.inOut;
  const flexOutIn = flexFamily.outIn;

  bench('direct evalFlexIn(t, 3, s)', () => {
    for (const t of ts) evalFlexIn(t, 3, strength);
  });
  bench('flex.in (closure)', () => {
    for (const t of ts) flexIn(t);
  });
  bench('flex.out (reverseEasingFn wrapper)', () => {
    for (const t of ts) flexOut(t);
  });
  bench('flex.inOut (mirrorEasingFnToRight wrapper)', () => {
    for (const t of ts) flexInOut(t);
  });
  bench('flex.outIn (mirrorEasingFnToLeft wrapper)', () => {
    for (const t of ts) flexOutIn(t);
  });
});
