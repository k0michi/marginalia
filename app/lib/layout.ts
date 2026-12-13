/**
 * Layered layout for a directed acyclic graph: every edge points downwards,
 * nodes sit on the layer after their deepest predecessor, and the order
 * within each layer is refined by barycentres to reduce crossings.
 */

export type LayoutInput = { id: string; width: number }[];
export type Edge = { from: string; to: string };
export type Placed = { id: string; x: number; y: number; width: number; layer: number };

export type LayoutOptions = { nodeHeight: number; layerGap: number; nodeGap: number; sweeps?: number };

export function layeredLayout(nodes: LayoutInput, edges: Edge[], options: LayoutOptions) {
  const { nodeHeight, layerGap, nodeGap, sweeps = 8 } = options;
  const predecessors = new Map(nodes.map(({ id }) => [id, [] as string[]]));
  const successors = new Map(nodes.map(({ id }) => [id, [] as string[]]));
  for (const { from, to } of edges) {
    predecessors.get(to)!.push(from);
    successors.get(from)!.push(to);
  }

  const layerOf = new Map<string, number>();
  const assign = (id: string): number => {
    const known = layerOf.get(id);
    if (known !== undefined) return known;
    const layer = Math.max(-1, ...predecessors.get(id)!.map(assign)) + 1;
    layerOf.set(id, layer);
    return layer;
  };
  nodes.forEach(({ id }) => assign(id));

  const layers: string[][] = [];
  for (const { id } of nodes) (layers[layerOf.get(id)!] ??= []).push(id);

  const position = new Map<string, number>();
  const record = () => layers.forEach((layer) => layer.forEach((id, index) => position.set(id, index)));
  const reorder = (layer: string[], neighbours: Map<string, string[]>) => {
    const key = new Map(layer.map((id) => {
      const around = neighbours.get(id)!;
      const centre = around.length ? around.reduce((sum, other) => sum + position.get(other)!, 0) / around.length : position.get(id)!;
      return [id, centre];
    }));
    layer.sort((a, b) => key.get(a)! - key.get(b)!);
    layer.forEach((id, index) => position.set(id, index));
  };
  record();
  for (let sweep = 0; sweep < sweeps; sweep++) {
    for (let index = 1; index < layers.length; index++) reorder(layers[index], predecessors);
    for (let index = layers.length - 2; index >= 0; index--) reorder(layers[index], successors);
  }

  const widthOf = new Map(nodes.map(({ id, width }) => [id, width]));
  const rowWidth = (layer: string[]) => layer.reduce((sum, id) => sum + widthOf.get(id)!, 0) + nodeGap * (layer.length - 1);
  const width = Math.max(0, ...layers.map(rowWidth));
  const placed: Placed[] = layers.flatMap((layer, index) => {
    let x = (width - rowWidth(layer)) / 2;
    return layer.map((id) => {
      const node = { id, x: x + widthOf.get(id)! / 2, y: index * (nodeHeight + layerGap) + nodeHeight / 2, width: widthOf.get(id)!, layer: index };
      x += widthOf.get(id)! + nodeGap;
      return node;
    });
  });
  const height = layers.length ? layers.length * nodeHeight + (layers.length - 1) * layerGap : 0;
  return { nodes: placed, width, height };
}
