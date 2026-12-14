import { useMemo, useState, type CSSProperties } from "react";
import { Link, NavLink } from "react-router";
import { layeredLayout, smoothPath } from "~/lib/layout";
import { usePanZoom } from "~/lib/usePanZoom";
import { allBlocks, blockLabel, notePath, plainText, type Note } from "~/marginalia";

const fontSize = 14;
const nodeHeight = 30;
const padding = 12;
const stripe = 4;
const margin = 16;

// Rough text width without measuring: full-width characters take 1em, others about 0.6em.
const textWidth = (text: string) =>
  [...text].reduce((sum, char) => sum + (/[　-鿿＀-￯]/.test(char) ? 1 : 0.6), 0) * fontSize;

/** `external` nodes are context around the ones the graph is about. */
type GraphNode = { id: string; label: string; to: string; tooltip?: string; kind?: string; external?: boolean };

/**
 * Each edge points rightwards, from what is needed to what needs it.
 * `immersive` graphs fill a page of their own: the wheel zooms them and
 * touch never scrolls the page. Embedded ones zoom with a pinch or
 * Ctrl/⌘ and the wheel, so the page still scrolls past them.
 */
function Graph({ nodes, edges, current, label, immersive = false }: {
  nodes: GraphNode[];
  edges: { from: string; to: string }[];
  current?: string;
  label: string;
  immersive?: boolean;
}) {
  const extra = (node: GraphNode) => (node.kind ? stripe : 0);
  const shape = JSON.stringify([nodes.map((node) => [node.id, node.label, node.kind]), edges]);
  const layout = useMemo(() => layeredLayout(
    nodes.map((node) => ({ id: node.id, width: textWidth(node.label) + padding * 2 + extra(node) })),
    edges,
    { nodeHeight, layerGap: 72, nodeGap: 10, direction: "right" },
  ), [shape]);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const [hovered, setHovered] = useState<string>();
  const content = { x: -margin, y: -margin, width: layout.width + margin * 2, height: layout.height + margin * 2 };
  // Start at the first prerequisites, the top of the first column.
  const first = layout.nodes.filter(({ layer }) => layer === 0);
  const start = { y: Math.min(...first.map(({ y }) => y)) - nodeHeight / 2 - margin };
  const { ref, view, zoomIn, zoomOut, showAll, reset } = usePanZoom(content, immersive, start);

  return <div className={`graph${immersive ? " is-immersive" : ""}`}
    style={{ "--graph-height": `${content.height}px` } as CSSProperties}>
    <svg ref={ref}
      viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
      role="img"
      aria-label={label}
      data-hovering={hovered !== undefined || undefined}
    >
      <defs>
        <marker id="arrow" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L8 4L0 8z" className="graph-arrow" />
        </marker>
        <marker id="arrow-active" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L8 4L0 8z" className="graph-arrow is-active" />
        </marker>
      </defs>
      {layout.edges.map(({ from, to, points }) => {
        const active = hovered === from || hovered === to;
        return <path key={`${from}→${to}`} className={`graph-edge${active ? " is-active" : ""}`}
          markerEnd={active ? "url(#arrow-active)" : "url(#arrow)"} d={smoothPath(points)} />;
      })}
      {layout.nodes.map(({ id, x, y, width }) => {
        const node = byId.get(id)!;
        const left = x - width / 2;
        return <Link key={id} to={node.to}
          onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(id)}
          onPointerLeave={() => setHovered(undefined)}
          onFocus={() => setHovered(id)}
          onBlur={() => setHovered(undefined)}
          className={`graph-node${node.kind ? ` kind-${node.kind}` : ""}${node.external ? " is-external" : ""}${id === current ? " is-current" : ""}${id === hovered ? " is-active" : ""}`}>
          {node.tooltip && <title>{node.tooltip}</title>}
          <rect className="graph-box" x={left} y={y - nodeHeight / 2} width={width} height={nodeHeight} />
          {node.kind && <rect className="graph-stripe" x={left} y={y - nodeHeight / 2} width={stripe} height={nodeHeight} />}
          <text x={x + extra(node) / 2} y={y} textAnchor="middle" dominantBaseline="central" fontSize={fontSize}>{node.label}</text>
        </Link>;
      })}
    </svg>
    <div className="graph-controls" role="group" aria-label="表示">
      <button type="button" onClick={zoomIn} aria-label="拡大" title="拡大">+</button>
      <button type="button" onClick={zoomOut} aria-label="縮小" title="縮小">−</button>
      <button type="button" onClick={showAll} title="全体を表示">全体</button>
      <button type="button" onClick={reset} title="最初の表示に戻す">リセット</button>
    </div>
  </div>;
}

/** Switches between the graph of notes and the graph of blocks. */
export function GraphTabs() {
  return <nav className="graph-tabs" aria-label="グラフの種類">
    <NavLink to="/graph" end>ノート</NavLink>
    <NavLink to="/graph/blocks">定理・定義</NavLink>
  </nav>;
}

/** Prerequisites point rightwards to the notes that need them. */
export function DependencyGraph({ notes, current }: { notes: Note[]; current?: string }) {
  const slugs = new Set(notes.map(({ slug }) => slug));
  const edges = notes.flatMap((note) =>
    note.requires.filter((slug) => slugs.has(slug)).map((from) => ({ from, to: note.slug })));
  return <Graph
    nodes={notes.map(({ slug, title }) => ({ id: slug, label: plainText(title), to: notePath(slug) }))}
    edges={edges}
    current={current}
    immersive
    label="ノートの依存関係"
  />;
}

const blockKey = (slug: string, id: string) => `${slug}#${id}`;
const blockEdges = allBlocks.flatMap(({ note, block }) =>
  (block.uses ?? []).map((used) => ({ from: blockKey(used.slug, used.id), to: blockKey(note.slug, block.id!) })));

/**
 * Blocks point rightwards to the blocks that use them; blocks that use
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
      label: plainText(block.title ?? (here ? blockLabel(block) : `${blockLabel(block)}（${note.title}）`)),
      tooltip: here ? undefined : plainText(note.title),
      to: notePath(note.slug, block.id),
      kind: block.kind.toLowerCase(),
      external: around !== undefined && !here,
    };
  });
  if (nodes.length === 0) {
    return around === undefined ? <p className="note-meta">まだ他を使っている定理や定義がありません。</p> : null;
  }
  return <Graph nodes={nodes} edges={edges} immersive={around === undefined} label={around === undefined ? "定理と定義の依存関係" : "このノートの定理と定義の依存関係"} />;
}
