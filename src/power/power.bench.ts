import { bench, describe } from 'vitest';
import { cubic, power, quadratic } from '.';

const SAMPLES = 1000;
const ts = Array.from({ length: SAMPLES }, (_, i) => i / (SAMPLES - 1));

// #100: t*t vs Math.pow(t, power) inside power()
describe('power() Math.pow vs manual multiply (power=2)', () => {
  const pow2 = power({ power: 2 });
  const ttt = {
    in: (t: number) => t * t,
    out: (t: number) => 1 - (1 - t) * (1 - t),
    inOut: (t: number) => (t <= 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
    outIn: (t: number) => {
      const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
      return t <= 0.5 ? 0.5 * (1 - u * u) : 0.5 + 0.5 * u * u;
    },
  };

  bench('power({power:2}).in — Math.pow', () => {
    for (const t of ts) pow2.in(t);
  });
  bench('manual t*t — in', () => {
    for (const t of ts) ttt.in(t);
  });

  bench('power({power:2}).out — Math.pow', () => {
    for (const t of ts) pow2.out(t);
  });
  bench('manual t*t — out', () => {
    for (const t of ts) ttt.out(t);
  });

  bench('power({power:2}).inOut — Math.pow', () => {
    for (const t of ts) pow2.inOut(t);
  });
  bench('manual t*t — inOut', () => {
    for (const t of ts) ttt.inOut(t);
  });

  bench('power({power:2}).outIn — Math.pow', () => {
    for (const t of ts) pow2.outIn(t);
  });
  bench('manual t*t — outIn', () => {
    for (const t of ts) ttt.outIn(t);
  });
});

describe('power() Math.pow vs manual multiply (power=3)', () => {
  const pow3 = power({ power: 3 });
  const ttt = {
    in: (t: number) => t * t * t,
    out: (t: number) => 1 - (1 - t) * (1 - t) * (1 - t),
    inOut: (t: number) =>
      t <= 0.5 ? 4 * t * t * t : 1 - 4 * (1 - t) * (1 - t) * (1 - t),
    outIn: (t: number) => {
      const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
      return t <= 0.5 ? 0.5 * (1 - u * u * u) : 0.5 + 0.5 * u * u * u;
    },
  };

  bench('power({power:3}).in — Math.pow', () => {
    for (const t of ts) pow3.in(t);
  });
  bench('manual t*t*t — in', () => {
    for (const t of ts) ttt.in(t);
  });

  bench('power({power:3}).out — Math.pow', () => {
    for (const t of ts) pow3.out(t);
  });
  bench('manual t*t*t — out', () => {
    for (const t of ts) ttt.out(t);
  });

  bench('power({power:3}).inOut — Math.pow', () => {
    for (const t of ts) pow3.inOut(t);
  });
  bench('manual t*t*t — inOut', () => {
    for (const t of ts) ttt.inOut(t);
  });

  bench('power({power:3}).outIn — Math.pow', () => {
    for (const t of ts) pow3.outIn(t);
  });
  bench('manual t*t*t — outIn', () => {
    for (const t of ts) ttt.outIn(t);
  });
});

// #101: Analytic quadratic/cubic vs power() fallback
// NOTE: Extract local refs to avoid ESM live binding overhead skewing results.
describe('quadratic vs power({power:2})', () => {
  const pow2 = power({ power: 2 });
  const quadIn = quadratic.in;
  const quadOut = quadratic.out;
  const quadInOut = quadratic.inOut;
  const quadOutIn = quadratic.outIn;

  bench('quadratic.in', () => {
    for (const t of ts) quadIn(t);
  });
  bench('power({power:2}).in', () => {
    for (const t of ts) pow2.in(t);
  });

  bench('quadratic.out', () => {
    for (const t of ts) quadOut(t);
  });
  bench('power({power:2}).out', () => {
    for (const t of ts) pow2.out(t);
  });

  bench('quadratic.inOut', () => {
    for (const t of ts) quadInOut(t);
  });
  bench('power({power:2}).inOut', () => {
    for (const t of ts) pow2.inOut(t);
  });

  bench('quadratic.outIn', () => {
    for (const t of ts) quadOutIn(t);
  });
  bench('power({power:2}).outIn', () => {
    for (const t of ts) pow2.outIn(t);
  });
});

describe('cubic vs power({power:3})', () => {
  const pow3 = power({ power: 3 });
  const cubIn = cubic.in;
  const cubOut = cubic.out;
  const cubInOut = cubic.inOut;
  const cubOutIn = cubic.outIn;

  bench('cubic.in', () => {
    for (const t of ts) cubIn(t);
  });
  bench('power({power:3}).in', () => {
    for (const t of ts) pow3.in(t);
  });

  bench('cubic.out', () => {
    for (const t of ts) cubOut(t);
  });
  bench('power({power:3}).out', () => {
    for (const t of ts) pow3.out(t);
  });

  bench('cubic.inOut', () => {
    for (const t of ts) cubInOut(t);
  });
  bench('power({power:3}).inOut', () => {
    for (const t of ts) pow3.inOut(t);
  });

  bench('cubic.outIn', () => {
    for (const t of ts) cubOutIn(t);
  });
  bench('power({power:3}).outIn', () => {
    for (const t of ts) pow3.outIn(t);
  });
});

// #102: Multiplication chains vs Math.pow in analytic implementations
// NOTE: Extract local refs to avoid ESM live binding overhead skewing results.
describe('quadratic: multiplication chains vs Math.pow', () => {
  const quadIn = quadratic.in;
  const quadOut = quadratic.out;
  const quadInOut = quadratic.inOut;
  const quadOutIn = quadratic.outIn;
  const mathPow = {
    in: (t: number) => Math.pow(t, 2),
    out: (t: number) => 1 - Math.pow(1 - t, 2),
    inOut: (t: number) =>
      t <= 0.5
        ? 0.5 * Math.pow(2 * t, 2)
        : 0.5 + 0.5 * (1 - Math.pow(2 * (1 - t), 2)),
    outIn: (t: number) => {
      const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
      return t <= 0.5 ? 0.5 * (1 - Math.pow(u, 2)) : 0.5 + 0.5 * Math.pow(u, 2);
    },
  };

  bench('quadratic.in — t*t', () => {
    for (const t of ts) quadIn(t);
  });
  bench('quadratic.in — Math.pow(t,2)', () => {
    for (const t of ts) mathPow.in(t);
  });

  bench('quadratic.out — (1-t)*(1-t)', () => {
    for (const t of ts) quadOut(t);
  });
  bench('quadratic.out — Math.pow(1-t,2)', () => {
    for (const t of ts) mathPow.out(t);
  });

  bench('quadratic.inOut — t*t', () => {
    for (const t of ts) quadInOut(t);
  });
  bench('quadratic.inOut — Math.pow', () => {
    for (const t of ts) mathPow.inOut(t);
  });

  bench('quadratic.outIn — t*t', () => {
    for (const t of ts) quadOutIn(t);
  });
  bench('quadratic.outIn — Math.pow', () => {
    for (const t of ts) mathPow.outIn(t);
  });
});

describe('cubic: multiplication chains vs Math.pow', () => {
  const cubIn = cubic.in;
  const cubOut = cubic.out;
  const cubInOut = cubic.inOut;
  const cubOutIn = cubic.outIn;
  const mathPow = {
    in: (t: number) => Math.pow(t, 3),
    out: (t: number) => 1 - Math.pow(1 - t, 3),
    inOut: (t: number) =>
      t <= 0.5
        ? 0.5 * Math.pow(2 * t, 3)
        : 0.5 + 0.5 * (1 - Math.pow(2 * (1 - t), 3)),
    outIn: (t: number) => {
      const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
      return t <= 0.5 ? 0.5 * (1 - Math.pow(u, 3)) : 0.5 + 0.5 * Math.pow(u, 3);
    },
  };

  bench('cubic.in — t*t*t', () => {
    for (const t of ts) cubIn(t);
  });
  bench('cubic.in — Math.pow(t,3)', () => {
    for (const t of ts) mathPow.in(t);
  });

  bench('cubic.out — (1-t)^3 chain', () => {
    for (const t of ts) cubOut(t);
  });
  bench('cubic.out — Math.pow(1-t,3)', () => {
    for (const t of ts) mathPow.out(t);
  });

  bench('cubic.inOut — t*t*t', () => {
    for (const t of ts) cubInOut(t);
  });
  bench('cubic.inOut — Math.pow', () => {
    for (const t of ts) mathPow.inOut(t);
  });

  bench('cubic.outIn — t*t*t', () => {
    for (const t of ts) cubOutIn(t);
  });
  bench('cubic.outIn — Math.pow', () => {
    for (const t of ts) mathPow.outIn(t);
  });
});
