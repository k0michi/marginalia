import assert from "node:assert/strict";
import { test } from "node:test";
import { scan } from "./syntax.ts";

test("plain text is returned unchanged", () => {
  assert.deepEqual(scan("a [b] c"), [{ type: "text", value: "a [b] c" }]);
});

test("wiki links", () => {
  assert.deepEqual(scan("see [[radical]]."), [
    { type: "text", value: "see " },
    { type: "link", target: "radical", anchor: undefined, text: undefined },
    { type: "text", value: "." },
  ]);
  assert.deepEqual(scan("[[互いに素と radical#radical|根基]]")[0],
    { type: "link", target: "互いに素と radical", anchor: "radical", text: "根基" });
  assert.deepEqual(scan("[[#coprime]]")[0],
    { type: "link", target: "", anchor: "coprime", text: undefined });
});

test("citations", () => {
  assert.deepEqual(scan("[@vojta; @abc, 定理 3.1]"), [{
    type: "cite",
    items: [{ key: "vojta", locator: undefined }, { key: "abc", locator: "定理 3.1" }],
  }]);
});

test("malformed syntax is rejected", () => {
  assert.throws(() => scan("[[#]]"));
  assert.throws(() => scan("[[a|]]"));
  assert.throws(() => scan("[@ bad key]"));
});
