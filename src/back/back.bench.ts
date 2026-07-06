import { bench, describe } from 'vitest';
import { flex as _flex } from '../flex';
import { cubic as _cubic } from '../power';
import { back as _back, solveBackStrength as _solveBackStrength } from '.';

const SAMPLES = 1000;
const ts = Array.from({ length: SAMPLES }, (_, i) => i / (SAMPLES - 1));

// Extract imported refs to avoid ESM live binding overhead
const solveBackStrength = _solveBackStrength;
const back = _back;
const cubic = _cubic;
const flex = _flex;

// ── Setup cost ─────────────────────────────────────────────────────────────

describe('solveBackStrength — setup cost', () => {
  bench('solveBackStrength(0.1)', () => {
    solveBackStrength(0.1);
  });
  bench('solveBackStrength(0.5)', () => {
    solveBackStrength(0.5);
  });
});

// ── Back vs cubic (power baseline) ────────────────────────────────────────

describe('back vs cubic — evaluation', () => {
  const backFamily = back({ overshoot: 0.1 });
  const backIn = backFamily.in;
  const backOut = backFamily.out;
  const backInOut = backFamily.inOut;
  const backOutIn = backFamily.outIn;

  const cubicIn = cubic.in;
  const cubicOut = cubic.out;
  const cubicInOut = cubic.inOut;
  const cubicOutIn = cubic.outIn;

  bench('back({overshoot:0.1}).in', () => {
    for (const t of ts) backIn(t);
  });
  bench('cubic.in (baseline)', () => {
    for (const t of ts) cubicIn(t);
  });

  bench('back({overshoot:0.1}).out', () => {
    for (const t of ts) backOut(t);
  });
  bench('cubic.out (baseline)', () => {
    for (const t of ts) cubicOut(t);
  });

  bench('back({overshoot:0.1}).inOut', () => {
    for (const t of ts) backInOut(t);
  });
  bench('cubic.inOut (baseline)', () => {
    for (const t of ts) cubicInOut(t);
  });

  bench('back({overshoot:0.1}).outIn', () => {
    for (const t of ts) backOutIn(t);
  });
  bench('cubic.outIn (baseline)', () => {
    for (const t of ts) cubicOutIn(t);
  });
});

// ── Cross-family: flex vs back at n=3 ─────────────────────────────────────

describe('flex({exponent:3}) vs back — same overshoot', () => {
  const backFamily = back({ overshoot: 0.1 });
  const flexFamily = flex({ power: 3, overshoot: 0.1 });

  const backIn = backFamily.in;
  const backOut = backFamily.out;
  const backInOut = backFamily.inOut;
  const backOutIn = backFamily.outIn;

  const flexIn = flexFamily.in;
  const flexOut = flexFamily.out;
  const flexInOut = flexFamily.inOut;
  const flexOutIn = flexFamily.outIn;

  bench('back.in (hand-inlined cubic)', () => {
    for (const t of ts) backIn(t);
  });
  bench('flex.in (Math.pow lerp)', () => {
    for (const t of ts) flexIn(t);
  });

  bench('back.out (hand-inlined)', () => {
    for (const t of ts) backOut(t);
  });
  bench('flex.out (wrapper + Math.pow)', () => {
    for (const t of ts) flexOut(t);
  });

  bench('back.inOut (hand-inlined)', () => {
    for (const t of ts) backInOut(t);
  });
  bench('flex.inOut (wrapper + Math.pow)', () => {
    for (const t of ts) flexInOut(t);
  });

  bench('back.outIn (hand-inlined)', () => {
    for (const t of ts) backOutIn(t);
  });
  bench('flex.outIn (wrapper + Math.pow)', () => {
    for (const t of ts) flexOutIn(t);
  });
});
