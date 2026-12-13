import type { ReactNode } from "react";
import { Scene3D, type DrawContext } from "./Scene3D";
import { formatValue, markedKeys, tensorEntries, type Shape3 } from "./tensor";

export type TensorCubeProps = {
  /** Sizes of the three axes, at most 6 each. */
  shape: Shape3;
  /** The entries in lexicographic order of the indices (the last index changes fastest). */
  values: number[];
  /** Names of the three axes, such as the points a, b, c. */
  axes?: [string, string, string];
  /** Entries to mark, by their 1-based indices, such as the ones a contraction adds up. */
  marked?: Shape3[];
  height?: number;
  caption?: ReactNode;
};

/**
 * A tensor with three indices drawn as a block of touching cells, one per entry: as in a matrix the
 * first axis runs down and the second right; the third runs away from the viewer. Non-zero entries
 * are filled, more strongly the larger they are; when some entries are marked, only those stand out.
 */
export function TensorCube({ shape, values, axes = ["1", "2", "3"], marked = [], height = 300, caption }: TensorCubeProps) {
  const entries = tensorEntries(shape, values);
  const marks = markedKeys(shape, marked);
  const isMarked = (index: Shape3) => marks.has(index.join(","));
  const largest = Math.max(...entries.map((entry) => Math.abs(entry.value)), 1);
  const [n1, n2, n3] = shape;
  const reach = Math.max(n1, n2, n3);
  const extent = 0.6 * reach + 0.9;

  const draw = ({ THREE, group, palette, label }: DrawContext) => {
    const cell = new THREE.BoxGeometry(1, 1, 1);
    const edges = new THREE.EdgesGeometry(cell);
    for (const entry of entries) {
      const at = new THREE.Vector3(...entry.position);
      if (entry.value !== 0) {
        const fill = new THREE.Mesh(cell.clone(), new THREE.MeshBasicMaterial({
          color: palette.link,
          transparent: true,
          opacity: marks.size === 0 ? 0.15 + 0.35 * Math.abs(entry.value) / largest : isMarked(entry.index) ? 0.5 : 0.04,
          depthWrite: false,
        }));
        fill.position.copy(at);
        group.add(fill);
      }
      const outline = new THREE.LineSegments(edges.clone(), new THREE.LineBasicMaterial({
        color: marks.size === 0 ? (entry.value !== 0 ? palette.link : palette.muted) : isMarked(entry.index) ? palette.link : palette.muted,
        transparent: entry.value === 0,
        opacity: entry.value === 0 ? 0.45 : 1,
      }));
      outline.position.copy(at);
      group.add(outline);
      const strength = entry.value !== 0 && (marks.size === 0 || isMarked(entry.index)) ? "viz-value viz-value-strong" : "viz-value";
      label(formatValue(entry.value), entry.position, isMarked(entry.index) ? `${strength} viz-value-marked` : strength);
    }
    cell.dispose();
    edges.dispose();

    const left = -(n2 - 1) / 2, top = (n1 - 1) / 2, front = (n3 - 1) / 2;
    for (let i = 0; i < n1; i++) label(`${axes[0]} ${i + 1}`, [left - 0.95, top - i, front], "viz-axis");
    for (let j = 0; j < n2; j++) label(`${axes[1]} ${j + 1}`, [left + j, top + 0.85, front], "viz-axis");
    for (let k = 0; k < n3; k++) label(`${axes[2]} ${k + 1}`, [-left + 0.85, -top - 0.35, front - k], "viz-axis");
  };

  const fallback = <TensorSlices shape={shape} values={values} axes={axes} isMarked={isMarked} />;
  const description = `${axes.join("・")} の添字をもつ ${n1}×${n2}×${n3} のテンソル`;

  return <Scene3D
    label={description}
    height={height}
    camera={{ position: [3, 2.4, 6], extent }}
    draw={draw}
    fallback={fallback}
    caption={caption ?? <span className="viz-hint">ドラッグで回転</span>}
  />;
}

/** The same tensor as one table per value of the third index. */
function TensorSlices({ shape, values, axes, isMarked }: Required<Pick<TensorCubeProps, "shape" | "values" | "axes">> & { isMarked: (index: Shape3) => boolean }) {
  const [n1, n2, n3] = shape;
  const entries = tensorEntries(shape, values);
  const at = (i: number, j: number, k: number) => entries[(i * n2 + j) * n3 + k].value;
  return <div className="viz-slices">
    {Array.from({ length: n3 }, (_, k) => <table key={k}>
      <caption>{axes[2]} = {k + 1}</caption>
      <tbody>
        {Array.from({ length: n1 }, (_, i) => <tr key={i}>
          {Array.from({ length: n2 }, (_, j) => <td key={j} className={isMarked([i + 1, j + 1, k + 1]) ? "viz-value-marked" : undefined}>{formatValue(at(i, j, k))}</td>)}
        </tr>)}
      </tbody>
    </table>)}
  </div>;
}
