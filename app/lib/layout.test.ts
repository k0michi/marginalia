import assert from "node:assert/strict";
import { test } from "node:test";
import { layeredLayout } from "./layout.ts";

const options = { nodeHeight: 10, layerGap: 20, nodeGap: 5 };

test("prerequisites are placed above what depends on them", () => {
  const { nodes, height } = layeredLayout(
    ["a", "b", "c"].map((id) => ({ id, width: 10 })),
    [{ from: "a", to: "b" }, { from: "b", to: "c" }, { from: "a", to: "c" }],
    options,
  );
  assert.deepEqual(nodes.map(({ id, layer }) => [id, layer]), [["a", 0], ["b", 1], ["c", 2]]);
  assert.equal(height, 70);
});

test("barycentres untangle crossing edges", () => {
  const { nodes } = layeredLayout(
    ["a", "b", "x", "y"].map((id) => ({ id, width: 10 })),
    [{ from: "a", to: "y" }, { from: "b", to: "x" }],
    options,
  );
  const x = (id: string) => nodes.find((node) => node.id === id)!.x;
  assert.equal(x("a") < x("b"), x("y") < x("x"));
});
