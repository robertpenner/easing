import type { CSSEasing } from '@penner/smart-primitive';

/**
 * Reverse a CSS easing string, applying the same transformation as `reverseEasingFn`,
 * which flips the curve horizontally and vertically, and reverses the stop order.
 * This is equivalent to rotating the easing curve 180° about the center point (0.5, 0.5).
 * The difference is that this function operates on CSS strings instead of JavaScript easing functions.
 *
 * Supports: named keywords (`linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`),
 * `cubic-bezier()`, and `linear()`.
 *
 * For `steps()` and `step-start`/`step-end` support, use `reverseEasingCSS`.
 * For unrecognized input, this function returns 'linear'.
 *
 * @example
 * ```ts
 * reverseEasingCSSWithoutSteps('ease-in')                       // → 'ease-out'
 * reverseEasingCSSWithoutSteps('ease-out')                      // → 'ease-in'
 * reverseEasingCSSWithoutSteps('ease-in-out')                   // → 'ease-in-out' (symmetrical)
 * reverseEasingCSSWithoutSteps('cubic-bezier(0.42, 0, 1, 1)')   // → 'cubic-bezier(0, 0, 0.58, 1)'
 * reverseEasingCSSWithoutSteps('linear(0, 0.75 25%, 1)')        // → 'linear(0, 0.25 75%, 1)'
 * reverseEasingCSSWithoutSteps('ease-unknown')                  // → 'linear'
 * ```
 */
export function reverseEasingCSSWithoutSteps(easing: CSSEasing): CSSEasing {
  const KEYWORD_MAP: Record<string, CSSEasing | 1> = {
    // 1 = symmetrical: reversing produces the same curve, so return as-is
    linear: 1,
    'ease-in-out': 1,
    'ease-in': 'ease-out',
    'ease-out': 'ease-in',
    // CSS `ease` is  cubic-bezier(0.25, 0.1, 0.25, 1.0)
    // so this is its reverse after flipping horizontally and vertically
    ease: 'cubic-bezier(0.75, 0, 0.75, 0.9)',
  };

  // Lowercasing a CSSEasing produces another CSSEasing (CSS easing tokens are
  // case-insensitive but their canonical form is lowercase).
  const str = easing.trim().toLowerCase() as CSSEasing;

  // Named keywords (1 = symmetrical, return as-is)
  const keyword = KEYWORD_MAP[str];
  // If it's a recognized keyword, return the mapped value (or the original if symmetrical)
  if (keyword) return keyword === 1 ? str : keyword;

  // cubic-bezier(x1, y1, x2, y2) → cubic-bezier(1-x2, 1-y2, 1-x1, 1-y1)
  // Rotating the control points 180° about (0.5, 0.5) swaps the two handles
  // and reflects each through the center.
  if (str.startsWith('cubic-bezier(')) {
    // Extract the 4 numbers inside 'cubic-bezier(...)'
    const [x1, y1, x2, y2] = str.slice(13, -1).split(',');
    // Reflect each control point through the center and swap their order
    return `cubic-bezier(${1 - +x2}, ${1 - +y2}, ${1 - +x1}, ${1 - +y1})` as CSSEasing;
  }

  // CSS linear() syntax: linear(v0, v1 p1%, v2 p2a% p2b%, ...)
  //   - Each comma-separated stop has an output value (0–1)
  //   - Followed by 0, 1, or 2 optional percentage positions along the timeline
  //   - 1 position:  stop is pinned at that point on the timeline
  //   - 2 positions: stop holds its value from pos1% to pos2% (a "hold" segment)
  //
  // Reversal maps t → 1-f(1-t), which requires three transforms:
  //   1. Flip each output value:    v  → 1-v
  //   2. Flip each position:        p% → (100-p)%
  //   3. On 2-position stops, swap the two positions so the hold runs in the
  //      correct direction: [p1, p2] → [100-p2, 100-p1]  (achieved by .reverse())
  //   4. Reverse the overall stop order so the curve runs right-to-left
  //
  // Example: linear(0, 0.75 25%, 1)
  //   stops:    [0], [0.75, 25%], [1]
  //   flipped:  [1], [0.25, 75%], [0]
  //   reversed: [0], [0.25, 75%], [1]   → linear(0, 0.25 75%, 1)
  if (str.startsWith('linear(')) {
    const reversed = str
      .slice(7, -1) // extract inside 'linear(...)'
      .split(',') // split into progress stops
      .map(stopStr => {
        // Each progress stop string is: "value [pos1%] [pos2%]"
        //   e.g. "0.75", "0.75 25%", "0.5 10% 30%"
        // match(/[-\d.]+/g) extracts all numbers, stripping % and whitespace.
        // valueStr        = output value string,            e.g. "0.75"
        // timePercentStrs = optional time percent strings,  e.g. ["25"] or ["10", "30"]
        const [valueStr = '', ...timePercentStrs] =
          stopStr.match(/[-\d.]+/g) ?? [];
        return [
          1 - +valueStr, // flip output value
          timePercentStrs.map(s => 100 - +s).reverse(), // flip time percentages and reverse order
        ] satisfies [number, number[]];
      })
      .reverse(); // reverse progress stop order

    return `linear(${reversed
      .map(([value, timePercents]) =>
        // Serialize: "value pos1% pos2%"; no trailing space when positions is empty
        [value, ...timePercents.map(tp => `${tp}%`)].join(' '),
      )
      .join(', ')})`;
  }

  // At this point, the input string didn't match any supported patterns, and we can't reverse it.
  // So fail gracefully by defaulting to linear easing without throwing an error.
  return 'linear';
}
