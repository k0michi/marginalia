import assert from "node:assert/strict";
import { test } from "node:test";
import { samePageHash } from "./hashLink.ts";

const here = { origin: "https://marginalia.test", pathname: "/notes/tensor/graph-tensor", search: "" };

test("a bare hash stays on the page", () => {
  assert.equal(samePageHash("#ref-christandl2019graph", here), "#ref-christandl2019graph");
});

test("a path to the current note with a hash stays on the page", () => {
  assert.equal(samePageHash("/notes/tensor/graph-tensor#graph-tensor", here), "#graph-tensor");
  assert.equal(samePageHash("/notes/tensor/graph-tensor/#graph-tensor", here), "#graph-tensor");
  assert.equal(samePageHash("https://marginalia.test/notes/tensor/graph-tensor#graph-tensor", here), "#graph-tensor");
});

test("encoded and plain paths are the same page", () => {
  const japanese = { ...here, pathname: "/notes/%E8%A1%8C%E5%88%97" };
  assert.equal(samePageHash("/notes/行列#x", japanese), "#x");
});

test("links elsewhere or without a hash leave it to the router", () => {
  assert.equal(samePageHash("/notes/tensor/shared-label#wire", here), null);
  assert.equal(samePageHash("/notes/tensor/graph-tensor", here), null);
  assert.equal(samePageHash("#", here), null);
  assert.equal(samePageHash("https://example.org/notes/tensor/graph-tensor#x", here), null);
  assert.equal(samePageHash("/notes/tensor/graph-tensor?tag=a#x", here), null);
});
