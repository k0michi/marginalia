/** Pure helpers for plotting the soft max soft_w(a) = w log Σ exp(a_j / w). */

/**
 * soft_w of the given values; w = 0 is the plain maximum. Computed as
 * max + w log Σ exp((a_j − max) / w) so that small w does not overflow.
 */
export function softMax(values: number[], w: number): number {
  if (values.length === 0) throw new Error("softMax: needs at least one value");
  if (!(w >= 0) || !Number.isFinite(w)) throw new Error(`softMax: w must be a finite number ≥ 0, got ${w}`);
  const top = Math.max(...values);
  if (w === 0 || top === -Infinity) return top;
  let sum = 0;
  for (const value of values) sum += Math.exp((value - top) / w);
  return top + w * Math.log(sum);
}

export type Point = [number, number];

/** Samples x ↦ soft_w(x, other) on [from, to] at `steps` + 1 evenly spaced points. */
export function softMaxCurve(other: number, w: number, from: number, to: number, steps: number): Point[] {
  if (!(to > from) || !Number.isInteger(steps) || steps < 1) {
    throw new Error(`softMaxCurve: needs from < to and a whole number of steps, got [${from}, ${to}] and ${steps}`);
  }
  const points: Point[] = [];
  for (let n = 0; n <= steps; n++) {
    const x = from + ((to - from) * n) / steps;
    points.push([x, softMax([x, other], w)]);
  }
  return points;
}
