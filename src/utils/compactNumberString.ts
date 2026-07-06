/** Format a numeric string compactly: strip trailing zeros after decimal, remove leading zero for |v| < 1 */
export function compactNumberString(s: string): string {
  // Strip trailing zeros after decimal point (e.g. "0.000" → "0", "1.000" → "1", ".5000" → ".5")
  if (s.includes('.')) {
    s = s.replace(/\.?0+$/, '');
  }
  // Remove leading zero for values with absolute value < 1 (e.g. "0.5" → ".5", "-0.3" → "-.3")
  if (s.startsWith('0.')) return s.slice(1);
  if (s.startsWith('-0.')) return '-' + s.slice(2);
  return s;
}
