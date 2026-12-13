/** Pure helpers for drawing tensors with three indices. */

export type Shape3 = [number, number, number];

export type Entry = {
  /** 1-based indices, in the order of the axes. */
  index: Shape3;
  value: number;
  /** Where the entry sits: as in a matrix the first axis runs down and the second right; the third runs away from the viewer. */
  position: [number, number, number];
};

const maxSide = 6;

/**
 * Pairs each value with its indices. Values are listed in lexicographic order of
 * the indices, as in the notes: the last index changes fastest.
 * Throws on a shape or a number of values that does not fit, so a broken figure
 * fails the prerender instead of drawing something wrong.
 */
export function tensorEntries(shape: Shape3, values: number[]): Entry[] {
  if (shape.length !== 3 || shape.some((side) => !Number.isInteger(side) || side < 1 || side > maxSide)) {
    throw new Error(`TensorCube: shape must be three whole numbers from 1 to ${maxSide}, got [${shape.join(", ")}]`);
  }
  const [n1, n2, n3] = shape;
  if (values.length !== n1 * n2 * n3) {
    throw new Error(`TensorCube: shape ${n1}×${n2}×${n3} needs ${n1 * n2 * n3} values, got ${values.length}`);
  }
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error("TensorCube: every value must be a finite number");
  }
  const centre = (side: number) => (side - 1) / 2;
  const entries: Entry[] = [];
  for (let i = 0; i < n1; i++) {
    for (let j = 0; j < n2; j++) {
      for (let k = 0; k < n3; k++) {
        entries.push({
          index: [i + 1, j + 1, k + 1],
          value: values[(i * n2 + j) * n3 + k],
          position: [j - centre(n2), centre(n1) - i, centre(n3) - k],
        });
      }
    }
  }
  return entries;
}

/** A value as the notes write it: integers plainly, others with at most three decimals. */
export function formatValue(value: number) {
  if (Number.isInteger(value)) return value < 0 ? `−${-value}` : String(value);
  const text = String(Math.round(value * 1000) / 1000);
  return text.startsWith("-") ? `−${text.slice(1)}` : text;
}
