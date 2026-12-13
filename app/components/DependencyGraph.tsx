import { Link, NavLink } from "react-router";
import { layeredLayout } from "~/lib/layout";
import { allBlocks, blockLabel, notePath, type Note } from "~/wiki";

const fontSize = 14;
const nodeHeight = 30;
const padding = 12;
const stripe = 4;

// Rough text width without measuring: full-width characters take 1em, others about 0.6em.
const textWidth = (text: string) =>
  [...text].reduce((sum, char) => sum + (/[　-鿿＀-￯]/.test(char) ? 1 : 0.6), 0) * fontSize;

/** `external` nodes are context around the ones the graph is about. */
type GraphNode = { id: string; label: string; to: string; tooltip?: string; kind?: string; external?: boolean };

/** Each edge points downwards, from what is needed to what needs it. */
function Graph({ nodes, edges, current, label }: {
  nodes: GraphNode[];
  edges: { from: string; to: string }[];
  current?: string;
  label: string;
}) {
  const extra = (node: GraphNode) => (node.kind ? stripe : 0);
  const layout = layeredLayout(
    nodes.map((node) => ({ id: node.id, width: textWidth(node.label) + padding * 2 + extra(node) })),
    edges,
    { nodeHeight, layerGap: 48, nodeGap: 16 },
  );
  const placed = new Map(layout.nodes.map((node) => [node.id, node]));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const margin = 8;

  return <div className="graph">
    <svg
      viewBox={`${-margin} ${-margin} ${layout.width + margin * 2} ${layout.height + margin * 2}`}
      width={layout.width + margin * 2}
      role="img"
      aria-label={label}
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
      {layout.nodes.map(({ id, x, y, width }) => {
        const node = byId.get(id)!;
        const left = x - width / 2;
        return <Link key={id} to={node.to}
          className={`graph-node${node.kind ? ` kind-${node.kind}` : ""}${node.external ? " is-external" : ""}${id === current ? " is-current" : ""}`}>
          {node.tooltip && <title>{node.tooltip}</title>}
          <rect className="graph-box" x={left} y={y - nodeHeight / 2} width={width} height={nodeHeight} />
          {node.kind && <rect className="graph-stripe" x={left} y={y - nodeHeight / 2} width={stripe} height={nodeHeight} />}
          <text x={x + extra(node) / 2} y={y} textAnchor="middle" dominantBaseline="central" fontSize={fontSize}>{node.label}</text>
        </Link>;
      })}
    </svg>
  </div>;
}

/** Switches between the graph of notes and the graph of blocks. */
export function GraphTabs() {
  return <nav className="graph-tabs" aria-label="グラフの種類">
    <NavLink to="/graph" end>ノート</NavLink>
    <NavLink to="/graph/blocks">定理・定義</NavLink>
  </nav>;
}

/** Prerequisites point downwards to the notes that need them. */
export function DependencyGraph({ notes, current }: { notes: Note[]; current?: string }) {
  const slugs = new Set(notes.map(({ slug }) => slug));
  const edges = notes.flatMap((note) =>
    note.requires.filter((slug) => slugs.has(slug)).map((from) => ({ from, to: note.slug })));
  return <Graph
    nodes={notes.map(({ slug, title }) => ({ id: slug, label: title, to: notePath(slug) }))}
    edges={edges}
    current={current}
    label="ノートの依存関係"
  />;
}

const blockKey = (slug: string, id: string) => `${slug}#${id}`;
const blockEdges = allBlocks.flatMap(({ note, block }) =>
  (block.uses ?? []).map((used) => ({ from: blockKey(used.slug, used.id), to: blockKey(note.slug, block.id!) })));

/**
 * Blocks point downwards to the blocks that use them; blocks that use
 * nothing and are not used are left out. `around` narrows the graph to the
 * blocks of one note and the blocks right before and after them.
 */
export function BlockGraph({ around }: { around?: string }) {
  let edges = blockEdges;
  if (around !== undefined) {
    const local = (key: string) => key.startsWith(`${around}#`);
    const near = new Set(edges.filter(({ from, to }) => local(from) || local(to)).flatMap(({ from, to }) => [from, to]));
    edges = edges.filter(({ from, to }) => near.has(from) && near.has(to));
  }
  const linked = new Set(edges.flatMap(({ from, to }) => [from, to]));
  const nodes = allBlocks.filter(({ note, block }) => linked.has(blockKey(note.slug, block.id!))).map(({ note, block }) => {
    const here = note.slug === around;
    return {
      id: blockKey(note.slug, block.id!),
      label: block.title ?? (here ? blockLabel(block) : `${blockLabel(block)}（${note.title}）`),
      to: notePath(note.slug, block.id),
      kind: block.kind.toLowerCase(),
      external: around !== undefined && !here,
    };
  });
  if (nodes.length === 0) {
    return around === undefined ? <p className="note-meta">まだ他を使っている定理や定義がありません。</p> : null;
  }
  return <Graph nodes={nodes} edges={edges} label={around === undefined ? "定理と定義の依存関係" : "このノートの定理と定義の依存関係"} />;
}
