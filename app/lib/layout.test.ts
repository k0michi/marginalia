import assert from "node:assert/strict";
import { test } from "node:test";
import { layeredLayout, smoothPath } from "./layout.ts";

const options = { nodeHeight: 10, layerGap: 20, nodeGap: 5 };

test("prerequisites are placed above what depends on them", () => {
  const { nodes } = layeredLayout(
    ["a", "b", "c"].map((id) => ({ id, width: 10 })),
    [{ from: "a", to: "b" }, { from: "b", to: "c" }, { from: "a", to: "c" }],
    options,
  );
  assert.deepEqual(nodes.map(({ id, layer }) => [id, layer]), [["a", 0], ["b", 1], ["c", 2]]);
  const y = (id: string) => nodes.find((node) => node.id === id)!.y;
  assert.ok(y("a") < y("b") && y("b") < y("c"));
});

test("going right puts prerequisites to the left", () => {
  const { nodes, width, height } = layeredLayout(
    [{ id: "a", width: 40 }, { id: "b", width: 60 }],
    [{ from: "a", to: "b" }],
    { ...options, direction: "right" },
  );
  const [a, b] = nodes;
  assert.ok(a.x + a.width / 2 < b.x - b.width / 2);
  assert.equal(a.y, b.y);
  assert.equal(width, 40 + 20 + 60);
  assert.equal(height, 10);
});

test("nodes in one layer do not overlap", () => {
  const { nodes } = layeredLayout(
    ["r", "x", "y", "z"].map((id) => ({ id, width: 30 })),
    ["x", "y", "z"].map((to) => ({ from: "r", to })),
    options,
  );
  const row = nodes.filter(({ layer }) => layer === 1).sort((p, q) => p.x - q.x);
  for (let index = 1; index < row.length; index++) assert.ok(row[index].x - row[index - 1].x >= 30 + 5);
});

test("crossing edges are untangled", () => {
  const { nodes } = layeredLayout(
    ["a", "b", "x", "y"].map((id) => ({ id, width: 10 })),
    [{ from: "a", to: "y" }, { from: "b", to: "x" }],
    options,
  );
  const x = (id: string) => nodes.find((node) => node.id === id)!.x;
  assert.equal(x("a") < x("b"), x("y") < x("x"));
});

test("edges are routed from node to node", () => {
  const { nodes, edges } = layeredLayout(
    ["a", "b"].map((id) => ({ id, width: 10 })),
    [{ from: "a", to: "b" }],
    options,
  );
  const [{ points }] = edges;
  assert.ok(points.length >= 2);
  assert.equal(points[0].y, nodes[0].y + 5);
  assert.equal(points.at(-1)!.y, nodes[1].y - 5);
});

test("smooth paths pass through the end points", () => {
  assert.equal(smoothPath([{ x: 0, y: 0 }, { x: 1, y: 2 }]), "M0 0L1 2");
  assert.equal(smoothPath([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 0 }]), "M0 0Q1 1 2 0");
  assert.equal(smoothPath([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 4, y: 2 }]), "M0 0Q2 0 2 1Q2 2 4 2");
});
