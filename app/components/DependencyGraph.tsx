import { Link } from "react-router";
import { layeredLayout } from "~/lib/layout";
import { notePath, type Note } from "~/wiki";

const fontSize = 14;
const nodeHeight = 30;
const padding = 12;

// Rough text width without measuring: full-width characters take 1em, others about 0.6em.
const textWidth = (text: string) =>
  [...text].reduce((sum, char) => sum + (/[　-鿿＀-￯]/.test(char) ? 1 : 0.6), 0) * fontSize;

/** Prerequisites point downwards to the notes that need them. */
export function DependencyGraph({ notes, current }: { notes: Note[]; current?: string }) {
  const slugs = new Set(notes.map(({ slug }) => slug));
  const edges = notes.flatMap((note) =>
    note.requires.filter((slug) => slugs.has(slug)).map((from) => ({ from, to: note.slug })));
  const layout = layeredLayout(
    notes.map(({ slug, title }) => ({ id: slug, width: textWidth(title) + padding * 2 })),
    edges,
    { nodeHeight, layerGap: 48, nodeGap: 16 },
  );
  const placed = new Map(layout.nodes.map((node) => [node.id, node]));
  const titles = new Map(notes.map(({ slug, title }) => [slug, title]));
  const margin = 8;

  return <div className="graph">
    <svg
      viewBox={`${-margin} ${-margin} ${layout.width + margin * 2} ${layout.height + margin * 2}`}
      width={layout.width + margin * 2}
      role="img"
      aria-label="ノートの依存関係"
    >
      <defs>
        <marker id="arrow" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" orient="auto">
          <path d="M0 0L8 4L0 8z" className="graph-arrow" />
        </marker>
      </defs>
      {edges.map(({ from, to }) => {
        const start = placed.get(from)!;
        const end = placed.get(to)!;
        const y1 = start.y + nodeHeight / 2;
        const y2 = end.y - nodeHeight / 2;
        const middle = (y1 + y2) / 2;
        return <path key={`${from}→${to}`} className="graph-edge" markerEnd="url(#arrow)"
          d={`M${start.x} ${y1}C${start.x} ${middle} ${end.x} ${middle} ${end.x} ${y2}`} />;
      })}
      {layout.nodes.map(({ id, x, y, width }) => <Link key={id} to={notePath(id)}
        className={`graph-node${id === current ? " is-current" : ""}`}>
        <rect x={x - width / 2} y={y - nodeHeight / 2} width={width} height={nodeHeight} rx="3" />
        <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={fontSize}>{titles.get(id)}</text>
      </Link>)}
    </svg>
  </div>;
}
