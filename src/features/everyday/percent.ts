// Percentage maths. Every function returns NaN for a non-finite or nonsensical
// input so the UI can show "—" instead of Infinity.

export function percentOf(percent: number, value: number): number {
  if (!Number.isFinite(percent) || !Number.isFinite(value)) return NaN;
  return (percent / 100) * value;
}

/** What percent of `whole` is `part`. */
export function percentOfWhole(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) return NaN;
  return (part / whole) * 100;
}

export function percentChange(from: number, to: number): number {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === 0) return NaN;
  return ((to - from) / Math.abs(from)) * 100;
}

/** Symmetric difference: how far apart two values are relative to their mean. */
export function percentDifference(a: number, b: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  const mean = (Math.abs(a) + Math.abs(b)) / 2;
  if (mean === 0) return NaN;
  return (Math.abs(a - b) / mean) * 100;
}
