import { bench, describe } from 'vitest';
import {
  bounce as _bounce,
  createBounceOut as _createBounceOut,
  createOverBounceOut as _createOverBounceOut,
  overBounce as _overBounce,
} from '.';

const SAMPLES = 1000;
const ts = Array.from({ length: SAMPLES }, (_, i) => i / (SAMPLES - 1));

// Extract imported refs to avoid ESM live binding overhead
const bounce = _bounce;
const createBounceOut = _createBounceOut;
const createOverBounceOut = _createOverBounceOut;
const overBounce = _overBounce;

// ── Creation cost ──────────────────────────────────────────────────────────

describe('createBounceOut — creation cost by bounce count', () => {
  bench('bounces=1', () => {
    createBounceOut({ bounces: 1 });
  });
  bench('bounces=3', () => {
    createBounceOut({ bounces: 3 });
  });
  bench('bounces=5', () => {
    createBounceOut({ bounces: 5 });
  });
  bench('bounces=10', () => {
    createBounceOut({ bounces: 10 });
  });
});

// ── Series traversal scaling ───────────────────────────────────────────────

describe('bounce.out evaluation — traversal scaling by bounce count', () => {
  const bounce1 = bounce({ bounces: 1 });
  const bounce5 = bounce({ bounces: 5 });
  const bounce10 = bounce({ bounces: 10 });

  const out1 = bounce1.out;
  const out5 = bounce5.out;
  const out10 = bounce10.out;

  bench('bounce({bounces:1}).out', () => {
    for (const t of ts) out1(t);
  });
  bench('bounce({bounces:5}).out', () => {
    for (const t of ts) out5(t);
  });
  bench('bounce({bounces:10}).out', () => {
    for (const t of ts) out10(t);
  });
});

// ── Marginal cost of overBounce overshoot arc ──────────────────────────────

describe('overBounce marginal cost vs bounce — same bounces/decay', () => {
  const bounceFamily = bounce({ bounces: 3, decay: 0.6 });
  const overBounceFamily = overBounce({
    bounces: 3,
    decay: 0.6,
    overshoot: 0.3,
  });

  const bounceOut = bounceFamily.out;
  const overBounceOut = overBounceFamily.out;

  bench('bounce({bounces:3, decay:0.6}).out', () => {
    for (const t of ts) bounceOut(t);
  });
  bench('overBounce({bounces:3, decay:0.6, overshoot:0.3}).out', () => {
    for (const t of ts) overBounceOut(t);
  });
});

describe('overBounce creation cost', () => {
  bench('createBounceOut({bounces:3})', () => {
    createBounceOut({ bounces: 3 });
  });
  bench('createOverBounceOut({bounces:3, overshoot:0.3})', () => {
    createOverBounceOut({ bounces: 3, overshoot: 0.3 });
  });
});
