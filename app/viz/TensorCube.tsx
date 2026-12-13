import type { ReactNode } from "react";
import { Scene3D, type DrawContext } from "./Scene3D";
import { texMarkup } from "./Tex";
import { formatValue, markedKeys, sliceByLastIndex, tensorEntries, type Entry, type Shape3, type Shape4 } from "./tensor";

export type TensorCubeProps = {
  /** Sizes of the three axes, at most 6 each. */
  shape: Shape3;
  /** The entries in lexicographic order of the indices (the last index changes fastest). */
  values: number[];
  /** Names of the three axes in TeX, such as the points a, b, c. */
  axes?: [string, string, string];
  /** Entries to mark, by their 1-based indices, such as the ones a contraction adds up. */
  marked?: Shape3[];
  height?: number;
  caption?: ReactNode;
};

export type TensorCubesProps = {
  /** Sizes of the four axes, at most 6 each. */
  shape: Shape4;
  /** The entries in lexicographic order of the four indices (the last index changes fastest). */
  values: number[];
  /** Names of the four axes, written in TeX; the last one numbers the cubes. */
  axes?: [string, string, string, string];
  /** Entries to mark, by their four 1-based indices. */
  marked?: Shape4[];
  height?: number;
  caption?: ReactNode;
};

/** One cube of a figure: its entries, which of them are marked, and where it sits. */
type Block = { entries: Entry[]; isMarked: (index: Shape3) => boolean; shift: number; title?: string };

/** The label "a = 2" of an index of an axis, typeset while rendering so that a TeX error fails the prerender. */
const indexLabel = (axis: string, value: number) => texMarkup(`${axis}=${value}`);

const gap = 2.4;

/**
 * Draws blocks of touching cells, one cell per entry: as in a matrix the first axis runs down and
 * the second right; the third runs away from the viewer. Non-zero entries are filled, more strongly
 * the larger they are; when some entries are marked, only those stand out.
 */
function drawBlocks(blocks: Block[], shape: Shape3, axes: [string, string, string], anyMarked: boolean) {
  const largest = Math.max(...blocks.flatMap((block) => block.entries.map((entry) => Math.abs(entry.value))), 1);
  const [n1, n2, n3] = shape;
  const rows = Array.from({ length: n1 }, (_, i) => indexLabel(axes[0], i + 1));
  const columns = Array.from({ length: n2 }, (_, j) => indexLabel(axes[1], j + 1));
  const depths = Array.from({ length: n3 }, (_, k) => indexLabel(axes[2], k + 1));
  return ({ THREE, group, palette, label, markup }: DrawContext) => {
    const cell = new THREE.BoxGeometry(1, 1, 1);
    const edges = new THREE.EdgesGeometry(cell);
    for (const block of blocks) {
      for (const entry of block.entries) {
        const [x, y, z] = entry.position;
        const at = new THREE.Vector3(x + block.shift, y, z);
        const marked = block.isMarked(entry.index);
        if (entry.value !== 0) {
          const fill = new THREE.Mesh(cell.clone(), new THREE.MeshBasicMaterial({
            color: palette.link,
            transparent: true,
            opacity: anyMarked ? (marked ? 0.5 : 0.04) : 0.15 + 0.35 * Math.abs(entry.value) / largest,
            depthWrite: false,
          }));
          fill.position.copy(at);
          group.add(fill);
        }
        const strong = anyMarked ? marked : entry.value !== 0;
        const outline = new THREE.LineSegments(edges.clone(), new THREE.LineBasicMaterial({
          color: strong ? palette.link : palette.muted,
          transparent: !strong,
          opacity: strong ? 1 : 0.45,
        }));
        outline.position.copy(at);
        group.add(outline);
        const style = entry.value !== 0 && strong ? "viz-value viz-value-strong" : "viz-value";
        label(formatValue(entry.value), [at.x, at.y, at.z], marked ? `${style} viz-value-marked` : style);
      }
      const left = -(n2 - 1) / 2 + block.shift, top = (n1 - 1) / 2, front = (n3 - 1) / 2;
      for (let i = 0; i < n1; i++) markup(rows[i], [left - 1.05, top - i, front], "viz-axis");
      for (let j = 0; j < n2; j++) markup(columns[j], [left + j, top + 0.85, front], "viz-axis");
      for (let k = 0; k < n3; k++) markup(depths[k], [left + n2 - 0.05, -top - 0.35, front - k], "viz-axis");
      if (block.title) markup(block.title, [block.shift, -top - 1.15, front], "viz-axis viz-block-title");
    }
    cell.dispose();
    edges.dispose();
  };
}

/** A tensor with three indices drawn as a block of touching cells, one per entry. */
export function TensorCube({ shape, values, axes = ["1", "2", "3"], marked = [], height = 300, caption }: TensorCubeProps) {
  const entries = tensorEntries(shape, values);
  const marks = markedKeys(shape, marked);
  const isMarked = (index: Shape3) => marks.has(index.join(","));
  const extent = 0.6 * Math.max(...shape) + 0.9;
  const [n1, n2, n3] = shape;

  return <Scene3D
    label={`${axes.join("・")} の添字をもつ ${n1}×${n2}×${n3} のテンソル`}
    height={height}
    camera={{ position: [3, 2.4, 6], extent }}
    draw={drawBlocks([{ entries, isMarked, shift: 0 }], shape, axes, marks.size > 0)}
    fallback={<TensorTables slices={[{ values, isMarked }]} shape={shape} axes={axes} />}
    caption={caption ?? <span className="viz-hint">ドラッグで回転</span>}
  />;
}

/**
 * A tensor with four indices drawn as one cube per value of the last index, side by side in one
 * figure, so that the cubes turn together.
 */
export function TensorCubes({ shape, values, axes = ["1", "2", "3", "4"], marked = [], height = 300, caption }: TensorCubesProps) {
  const slices = sliceByLastIndex(shape, values);
  const shape3: Shape3 = [shape[0], shape[1], shape[2]];
  const axes3: [string, string, string] = [axes[0], axes[1], axes[2]];
  for (const index of marked) {
    if (index.length !== 4 || !Number.isInteger(index[3]) || index[3] < 1 || index[3] > shape[3]) {
      throw new Error(`TensorCubes: marked index [${index.join(", ")}] is outside the shape ${shape.join("×")}`);
    }
  }
  const step = shape[1] + gap;
  const blocks = slices.map((sliceValues, l) => {
    const marks = markedKeys(shape3, marked.filter((index) => index[3] === l + 1).map(([i, j, k]) => [i, j, k] as Shape3));
    return {
      entries: tensorEntries(shape3, sliceValues),
      isMarked: (index: Shape3) => marks.has(index.join(",")),
      shift: (l - (slices.length - 1) / 2) * step,
      title: indexLabel(axes[3], l + 1),
    };
  });
  const width = slices.length * shape[1] + (slices.length - 1) * gap;
  const extent = 0.6 * Math.max(...shape3) + 0.9;

  return <Scene3D
    label={`${axes.join("・")} の添字をもつ ${shape.join("×")} のテンソルを、${axes[3]} の添字ごとに並べた図`}
    height={height}
    camera={{ position: [2, 2.4, 6], extent, width: 0.55 * width + 1.4 }}
    draw={drawBlocks(blocks, shape3, axes3, marked.length > 0)}
    fallback={<TensorTables slices={blocks.map((block, l) => ({ values: slices[l], isMarked: block.isMarked, title: `${axes[3]} = ${l + 1}` }))} shape={shape3} axes={axes3} />}
    caption={caption ?? <span className="viz-hint">ドラッグで回転</span>}
  />;
}

/** The same tensor as one table per value of the third index (and of the fourth, if any). */
function TensorTables({ slices, shape, axes }: {
  slices: { values: number[]; isMarked: (index: Shape3) => boolean; title?: string }[];
  shape: Shape3;
  axes: [string, string, string];
}) {
  const [n1, n2, n3] = shape;
  return <div className="viz-slices">
    {slices.flatMap((slice, s) => {
      const entries = tensorEntries(shape, slice.values);
      const at = (i: number, j: number, k: number) => entries[(i * n2 + j) * n3 + k].value;
      return Array.from({ length: n3 }, (_, k) => <table key={`${s}-${k}`}>
        <caption>{slice.title ? `${slice.title}, ` : ""}{axes[2]} = {k + 1}</caption>
        <tbody>
          {Array.from({ length: n1 }, (_, i) => <tr key={i}>
            {Array.from({ length: n2 }, (_, j) => <td key={j} className={slice.isMarked([i + 1, j + 1, k + 1]) ? "viz-value-marked" : undefined}>{formatValue(at(i, j, k))}</td>)}
          </tr>)}
        </tbody>
      </table>);
    })}
  </div>;
}
