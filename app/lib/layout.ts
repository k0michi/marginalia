/**
 * Layered layout for a directed acyclic graph, computed by dagre: every edge
 * points downwards, ranks are chosen to keep edges short, the order within
 * each rank keeps crossings low, and long edges are routed between nodes
 * instead of through them.
 */
import dagre, { type EdgeLabel, type GraphLabel, type NodeLabel } from "@dagrejs/dagre";

export type LayoutInput = { id: string; width: number }[];
export type Edge = { from: string; to: string };
export type Point = { x: number; y: number };
export type Placed = { id: string; x: number; y: number; width: number; layer: number };
export type Routed = Edge & { points: Point[] };

/** `down` puts prerequisites above what needs them; `right` puts them to the left, which suits many long labels. */
export type LayoutOptions = { nodeHeight: number; layerGap: number; nodeGap: number; direction?: "down" | "right" };

export function layeredLayout(nodes: LayoutInput, edges: Edge[], options: LayoutOptions) {
  const { nodeHeight, layerGap, nodeGap, direction = "down" } = options;
  const graph = new dagre.graphlib.Graph<GraphLabel, NodeLabel, EdgeLabel>();
  graph.setGraph({ rankdir: direction === "down" ? "TB" : "LR", ranksep: layerGap, nodesep: nodeGap, edgesep: nodeGap / 2, marginx: 0, marginy: 0 });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const { id, width } of nodes) graph.setNode(id, { width, height: nodeHeight });
  for (const { from, to } of edges) graph.setEdge(from, to);
  dagre.layout(graph);

  const rank = (id: string) => (direction === "down" ? graph.node(id).y! : graph.node(id).x!);
  const ranks = [...new Set(nodes.map(({ id }) => rank(id)))].sort((a, b) => a - b);
  const placed: Placed[] = nodes.map(({ id, width }) => {
    const { x, y } = graph.node(id);
    return { id, x: x!, y: y!, width, layer: ranks.indexOf(rank(id)) };
  });
  const routed: Routed[] = edges.map(({ from, to }) => ({
    from, to, points: (graph.edge(from, to).points ?? []).map(({ x, y }) => ({ x, y })),
  }));
  const { width = 0, height = 0 } = graph.graph();
  return { nodes: placed, edges: routed, width: nodes.length ? width : 0, height: nodes.length ? height : 0 };
}

/** A smooth path through the points: straight to the first midpoint, then quadratic curves between midpoints. */
export function smoothPath(points: Point[]) {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  if (rest.length === 0) return `M${first.x} ${first.y}`;
  let d = `M${first.x} ${first.y}`;
  for (let index = 1; index < points.length - 1; index++) {
    const point = points[index];
    const next = points[index + 1];
    const end = index === points.length - 2 ? next : { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 };
    d += `Q${point.x} ${point.y} ${end.x} ${end.y}`;
  }
  if (points.length === 2) d += `L${rest[0].x} ${rest[0].y}`;
  return d;
}
