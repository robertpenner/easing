import { bench, describe } from 'vitest';
import { cubic, power, quadratic, quartic, quintic } from '.';

const SAMPLES = 1000;
const ts = Array.from({ length: SAMPLES }, (_, i) => i / (SAMPLES - 1));

// ── Layer 1: Standalone functions (no object, no property access) ──────────

describe('standalone functions vs imported object — quadratic', () => {
  const standaloneIn = (t: number) => t * t;
  const standaloneOut = (t: number) => 1 - (1 - t) * (1 - t);
  const standaloneInOut = (t: number) =>
    t <= 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
  const standaloneOutIn = (t: number) => {
    const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
    return t <= 0.5 ? 0.5 * (1 - u * u) : 0.5 + 0.5 * u * u;
  };

  bench('standalone in — t*t', () => {
    for (const t of ts) standaloneIn(t);
  });
  bench('quadratic.in (imported)', () => {
    for (const t of ts) quadratic.in(t);
  });

  bench('standalone out', () => {
    for (const t of ts) standaloneOut(t);
  });
  bench('quadratic.out (imported)', () => {
    for (const t of ts) quadratic.out(t);
  });

  bench('standalone inOut', () => {
    for (const t of ts) standaloneInOut(t);
  });
  bench('quadratic.inOut (imported)', () => {
    for (const t of ts) quadratic.inOut(t);
  });

  bench('standalone outIn', () => {
    for (const t of ts) standaloneOutIn(t);
  });
  bench('quadratic.outIn (imported)', () => {
    for (const t of ts) quadratic.outIn(t);
  });
});

describe('standalone functions vs imported object — cubic', () => {
  const standaloneIn = (t: number) => t * t * t;
  const standaloneOut = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
  const standaloneInOut = (t: number) =>
    t <= 0.5 ? 4 * t * t * t : 1 - 4 * (1 - t) * (1 - t) * (1 - t);
  const standaloneOutIn = (t: number) => {
    const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
    return t <= 0.5 ? 0.5 * (1 - u * u * u) : 0.5 + 0.5 * u * u * u;
  };

  bench('standalone in — t*t*t', () => {
    for (const t of ts) standaloneIn(t);
  });
  bench('cubic.in (imported)', () => {
    for (const t of ts) cubic.in(t);
  });

  bench('standalone out', () => {
    for (const t of ts) standaloneOut(t);
  });
  bench('cubic.out (imported)', () => {
    for (const t of ts) cubic.out(t);
  });

  bench('standalone inOut', () => {
    for (const t of ts) standaloneInOut(t);
  });
  bench('cubic.inOut (imported)', () => {
    for (const t of ts) cubic.inOut(t);
  });

  bench('standalone outIn', () => {
    for (const t of ts) standaloneOutIn(t);
  });
  bench('cubic.outIn (imported)', () => {
    for (const t of ts) cubic.outIn(t);
  });
});

// ── Layer 2: Extracted method references (pull off object once) ────────────

describe('extracted method ref vs property access — quadratic', () => {
  const extractedIn = quadratic.in;
  const extractedOut = quadratic.out;
  const extractedInOut = quadratic.inOut;
  const extractedOutIn = quadratic.outIn;

  bench('quadratic.in (property access)', () => {
    for (const t of ts) quadratic.in(t);
  });
  bench('extractedIn = quadratic.in (local ref)', () => {
    for (const t of ts) extractedIn(t);
  });

  bench('quadratic.out (property access)', () => {
    for (const t of ts) quadratic.out(t);
  });
  bench('extractedOut = quadratic.out (local ref)', () => {
    for (const t of ts) extractedOut(t);
  });

  bench('quadratic.inOut (property access)', () => {
    for (const t of ts) quadratic.inOut(t);
  });
  bench('extractedInOut = quadratic.inOut (local ref)', () => {
    for (const t of ts) extractedInOut(t);
  });

  bench('quadratic.outIn (property access)', () => {
    for (const t of ts) quadratic.outIn(t);
  });
  bench('extractedOutIn = quadratic.outIn (local ref)', () => {
    for (const t of ts) extractedOutIn(t);
  });
});

// ── Layer 3: Extracted power() method refs vs extracted quadratic refs ──────

describe('extracted power() ref vs extracted quadratic ref', () => {
  const pow2 = power({ power: 2 });
  const powIn = pow2.in;
  const powOut = pow2.out;
  const powInOut = pow2.inOut;
  const powOutIn = pow2.outIn;

  const quadIn = quadratic.in;
  const quadOut = quadratic.out;
  const quadInOut = quadratic.inOut;
  const quadOutIn = quadratic.outIn;

  bench('powIn = power({exponent:2}).in', () => {
    for (const t of ts) powIn(t);
  });
  bench('quadIn = quadratic.in', () => {
    for (const t of ts) quadIn(t);
  });

  bench('powOut = power({exponent:2}).out', () => {
    for (const t of ts) powOut(t);
  });
  bench('quadOut = quadratic.out', () => {
    for (const t of ts) quadOut(t);
  });

  bench('powInOut = power({exponent:2}).inOut', () => {
    for (const t of ts) powInOut(t);
  });
  bench('quadInOut = quadratic.inOut', () => {
    for (const t of ts) quadInOut(t);
  });

  bench('powOutIn = power({exponent:2}).outIn', () => {
    for (const t of ts) powOutIn(t);
  });
  bench('quadOutIn = quadratic.outIn', () => {
    for (const t of ts) quadOutIn(t);
  });
});

// ── Layer 4: Local object literal vs imported object ───────────────────────

describe('local object literal vs imported quadratic', () => {
  const local: {
    in: (t: number) => number;
    out: (t: number) => number;
    inOut: (t: number) => number;
    outIn: (t: number) => number;
  } = {
    in: t => t * t,
    out: t => 1 - (1 - t) * (1 - t),
    inOut: t => (t <= 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
    outIn: t => {
      const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
      return t <= 0.5 ? 0.5 * (1 - u * u) : 0.5 + 0.5 * u * u;
    },
  };

  bench('local.in', () => {
    for (const t of ts) local.in(t);
  });
  bench('quadratic.in (imported)', () => {
    for (const t of ts) quadratic.in(t);
  });

  bench('local.out', () => {
    for (const t of ts) local.out(t);
  });
  bench('quadratic.out (imported)', () => {
    for (const t of ts) quadratic.out(t);
  });

  bench('local.inOut', () => {
    for (const t of ts) local.inOut(t);
  });
  bench('quadratic.inOut (imported)', () => {
    for (const t of ts) quadratic.inOut(t);
  });

  bench('local.outIn', () => {
    for (const t of ts) local.outIn(t);
  });
  bench('quadratic.outIn (imported)', () => {
    for (const t of ts) quadratic.outIn(t);
  });
});

// ── Layer 5: Factoring out (1 - t) into a local variable ──────────────────

describe('quadratic out: inline (1-t) vs factored u=1-t', () => {
  const inline = (t: number) => 1 - (1 - t) * (1 - t);
  const factored = (t: number) => {
    const u = 1 - t;
    return 1 - u * u;
  };
  // Algebraically equivalent: t * (2 - t)
  const expanded = (t: number) => t * (2 - t);

  bench('1 - (1-t)*(1-t)', () => {
    for (const t of ts) inline(t);
  });
  bench('u=1-t; 1-u*u', () => {
    for (const t of ts) factored(t);
  });
  bench('t*(2-t)', () => {
    for (const t of ts) expanded(t);
  });
});

describe('cubic out: inline (1-t) vs factored u=1-t', () => {
  const inline = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
  const factored = (t: number) => {
    const u = 1 - t;
    return 1 - u * u * u;
  };
  // Algebraically equivalent via Horner's method: t * (3 - t * (3 - t))
  const horner = (t: number) => t * (3 - t * (3 - t));

  bench('1 - (1-t)*(1-t)*(1-t)', () => {
    for (const t of ts) inline(t);
  });
  bench('u=1-t; 1-u*u*u', () => {
    for (const t of ts) factored(t);
  });
  bench('t*(3-t*(3-t)) [Horner]', () => {
    for (const t of ts) horner(t);
  });
});

// ── Layer 6: Analytic quartic/quintic vs power() ───────────────────────────

describe('quartic: power({exponent:4}) vs analytic t⁴', () => {
  const powIn = quartic.in;
  const powOut = quartic.out;
  const powInOut = quartic.inOut;
  const powOutIn = quartic.outIn;

  // Sequential: t*t*t*t
  const seqIn = (t: number) => t * t * t * t;
  // Squared: (t*t)*(t*t) — fewer dependent multiplies
  const sqIn = (t: number) => {
    const t2 = t * t;
    return t2 * t2;
  };
  // Horner form of 1-(1-t)⁴ = t*(4 - t*(6 - t*(4 - t)))
  const hornerOut = (t: number) => t * (4 - t * (6 - t * (4 - t)));
  const factoredOut = (t: number) => {
    const u = 1 - t;
    const u2 = u * u;
    return 1 - u2 * u2;
  };
  const analyticInOut = (t: number) => {
    if (t <= 0.5) {
      const t2 = t * t;
      return 8 * t2 * t2;
    }
    const u = 1 - t;
    const u2 = u * u;
    return 1 - 8 * u2 * u2;
  };
  const analyticOutIn = (t: number) => {
    const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
    const u2 = u * u;
    return t <= 0.5 ? 0.5 * (1 - u2 * u2) : 0.5 + 0.5 * u2 * u2;
  };

  bench('power({exponent:4}).in', () => {
    for (const t of ts) powIn(t);
  });
  bench('analytic t*t*t*t (sequential)', () => {
    for (const t of ts) seqIn(t);
  });
  bench('analytic (t*t)*(t*t) (squared)', () => {
    for (const t of ts) sqIn(t);
  });

  bench('power({exponent:4}).out', () => {
    for (const t of ts) powOut(t);
  });
  bench('analytic out — Horner t*(4-t*(6-t*(4-t)))', () => {
    for (const t of ts) hornerOut(t);
  });
  bench('analytic out — u=1-t; 1-u²*u²', () => {
    for (const t of ts) factoredOut(t);
  });

  bench('power({exponent:4}).inOut', () => {
    for (const t of ts) powInOut(t);
  });
  bench('analytic inOut — squared', () => {
    for (const t of ts) analyticInOut(t);
  });

  bench('power({exponent:4}).outIn', () => {
    for (const t of ts) powOutIn(t);
  });
  bench('analytic outIn — squared', () => {
    for (const t of ts) analyticOutIn(t);
  });
});

describe('quintic: power({exponent:5}) vs analytic t⁵', () => {
  const powIn = quintic.in;
  const powOut = quintic.out;
  const powInOut = quintic.inOut;
  const powOutIn = quintic.outIn;

  // Sequential: t*t*t*t*t
  const seqIn = (t: number) => t * t * t * t * t;
  // Squared + 1: (t*t)*(t*t)*t
  const sqIn = (t: number) => {
    const t2 = t * t;
    return t2 * t2 * t;
  };
  // Horner form of 1-(1-t)⁵ = t*(5 - t*(10 - t*(10 - t*(5 - t))))
  const hornerOut = (t: number) => t * (5 - t * (10 - t * (10 - t * (5 - t))));
  const factoredOut = (t: number) => {
    const u = 1 - t;
    const u2 = u * u;
    return 1 - u2 * u2 * u;
  };
  const analyticInOut = (t: number) => {
    if (t <= 0.5) {
      const t2 = t * t;
      return 16 * t2 * t2 * t;
    }
    const u = 1 - t;
    const u2 = u * u;
    return 1 - 16 * u2 * u2 * u;
  };
  const analyticOutIn = (t: number) => {
    const u = t <= 0.5 ? 1 - 2 * t : 2 * t - 1;
    const u2 = u * u;
    return t <= 0.5 ? 0.5 * (1 - u2 * u2 * u) : 0.5 + 0.5 * u2 * u2 * u;
  };

  bench('power({exponent:5}).in', () => {
    for (const t of ts) powIn(t);
  });
  bench('analytic t*t*t*t*t (sequential)', () => {
    for (const t of ts) seqIn(t);
  });
  bench('analytic (t*t)*(t*t)*t (squared)', () => {
    for (const t of ts) sqIn(t);
  });

  bench('power({exponent:5}).out', () => {
    for (const t of ts) powOut(t);
  });
  bench('analytic out — Horner t*(5-t*(10-t*(10-t*(5-t))))', () => {
    for (const t of ts) hornerOut(t);
  });
  bench('analytic out — u=1-t; 1-u²*u²*u', () => {
    for (const t of ts) factoredOut(t);
  });

  bench('power({exponent:5}).inOut', () => {
    for (const t of ts) powInOut(t);
  });
  bench('analytic inOut — squared', () => {
    for (const t of ts) analyticInOut(t);
  });

  bench('power({exponent:5}).outIn', () => {
    for (const t of ts) powOutIn(t);
  });
  bench('analytic outIn — squared', () => {
    for (const t of ts) analyticOutIn(t);
  });
});
