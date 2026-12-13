/** Pure helpers for drawing tensors with three indices. */

export type Shape3 = [number, number, number];
export type Shape4 = [number, number, number, number];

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

/**
 * The entries to mark, as keys such as "1,2,2". Indices are 1-based, as in the notes.
 * Throws on an index outside the shape, so a broken figure fails the prerender.
 */
export function markedKeys(shape: Shape3, marked: Shape3[]): Set<string> {
  for (const index of marked) {
    if (index.length !== 3 || index.some((value, axis) => !Number.isInteger(value) || value < 1 || value > shape[axis])) {
      throw new Error(`TensorCube: marked index [${index.join(", ")}] is outside the shape ${shape.join("×")}`);
    }
  }
  return new Set(marked.map((index) => index.join(",")));
}

/**
 * Splits a tensor with four indices into one tensor with three indices per value of the last
 * index. Values are in lexicographic order of the four indices, the last changing fastest; each
 * slice comes back in the same order of its three indices.
 */
export function sliceByLastIndex(shape: Shape4, values: number[]): number[][] {
  if (shape.length !== 4 || !Number.isInteger(shape[3]) || shape[3] < 1 || shape[3] > maxSide) {
    throw new Error(`TensorCubes: shape must be four whole numbers from 1 to ${maxSide}, got [${shape.join(", ")}]`);
  }
  const n4 = shape[3];
  const size = shape[0] * shape[1] * shape[2] * n4;
  if (values.length !== size) {
    throw new Error(`TensorCubes: shape ${shape.join("×")} needs ${size} values, got ${values.length}`);
  }
  return Array.from({ length: n4 }, (_, l) => values.filter((_, at) => at % n4 === l));
}

/** A value as the notes write it: integers plainly, others with at most three decimals. */
export function formatValue(value: number) {
  if (Number.isInteger(value)) return value < 0 ? `−${-value}` : String(value);
  const text = String(Math.round(value * 1000) / 1000);
  return text.startsWith("-") ? `−${text.slice(1)}` : text;
}
