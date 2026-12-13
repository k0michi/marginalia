import assert from "node:assert/strict";
import { test } from "node:test";
import { fitView, panView, resizeView, scaleOf, toContent, zoomView } from "./viewport.ts";

const size = { width: 200, height: 100 };
const limits = { min: 0.5, max: 4 };

test("content that fits is centred at the largest scale allowed", () => {
  const view = fitView({ x: 0, y: 0, width: 100, height: 100 }, size, { min: 0.1, max: 1 });
  assert.deepEqual(view, { x: -50, y: 0, width: 200, height: 100 });
});

test("content that does not fit starts at its edge or at the start given", () => {
  const content = { x: 0, y: 0, width: 1000, height: 1000 };
  assert.deepEqual(fitView(content, size, { min: 1, max: 1 }), { x: 0, y: 0, width: 200, height: 100 });
  assert.equal(fitView(content, size, { min: 1, max: 1 }, { y: 300 }).y, 300);
  assert.equal(fitView(content, size, { min: 1, max: 1 }, { y: 950 }).y, 900);
});

test("zooming keeps the anchor in place on screen", () => {
  const view = { x: 0, y: 0, width: 200, height: 100 };
  const anchor = { x: 50, y: 20 };
  const zoomed = zoomView(view, 2, anchor, size, limits);
  assert.equal(scaleOf(zoomed, size), 2);
  const onScreen = (v: typeof view) => ({ x: (anchor.x - v.x) * scaleOf(v, size), y: (anchor.y - v.y) * scaleOf(v, size) });
  assert.deepEqual(onScreen(zoomed), onScreen(view));
});

test("zooming stops at the limits", () => {
  const view = { x: 0, y: 0, width: 200, height: 100 };
  assert.equal(scaleOf(zoomView(view, 100, { x: 0, y: 0 }, size, limits), size), 4);
  assert.equal(scaleOf(zoomView(view, 0.01, { x: 0, y: 0 }, size, limits), size), 0.5);
});

test("panning moves by screen pixels", () => {
  const view = { x: 0, y: 0, width: 100, height: 50 };
  assert.deepEqual(panView(view, 20, -10, size), { x: -10, y: 5, width: 100, height: 50 });
  assert.deepEqual(toContent(view, size, { x: 20, y: 10 }), { x: 10, y: 5 });
});

test("resizing keeps the scale and the centre", () => {
  const view = resizeView({ x: 0, y: 0, width: 100, height: 50 }, size, { width: 400, height: 100 });
  assert.deepEqual(view, { x: -50, y: 0, width: 200, height: 50 });
});
