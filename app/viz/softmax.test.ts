import assert from "node:assert/strict";
import { test } from "node:test";
import { softMax, softMaxCurve } from "./softmax.ts";

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);

test("soft max matches the worked example in the note", () => {
  close(softMax([1, 2], 1), Math.log(Math.E + Math.E ** 2));
  close(softMax([1, 2], 0.5), 0.5 * Math.log(Math.E ** 2 + Math.E ** 4));
  assert.equal(softMax([1, 2], 0), 2);
});

test("equal values add w log m", () => {
  close(softMax([0, 0, 0], 0.7), 0.7 * Math.log(3));
});

test("it lies between the maximum and the maximum plus w log m", () => {
  for (const w of [0.01, 0.3, 2]) {
    const value = softMax([-1, 0.4, 3], w);
    assert.ok(value >= 3 && value <= 3 + w * Math.log(3));
  }
});

test("small w does not overflow, and minus infinity is allowed", () => {
  close(softMax([1000, 999], 0.001), 1000);
  assert.equal(softMax([-Infinity, 2], 1), 2);
});

test("the curve samples both ends", () => {
  const curve = softMaxCurve(0, 1, -2, 2, 4);
  assert.equal(curve.length, 5);
  assert.equal(curve[0][0], -2);
  assert.equal(curve[4][0], 2);
});

test("bad input is an error", () => {
  assert.throws(() => softMax([], 1), /at least one value/);
  assert.throws(() => softMax([1], -1), /w must be/);
  assert.throws(() => softMaxCurve(0, 1, 2, 1, 10), /from < to/);
});
