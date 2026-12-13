import assert from "node:assert/strict";
import { test } from "node:test";
import { formatValue, markedKeys, sliceByLastIndex, tensorEntries } from "./tensor.ts";

test("values are read in lexicographic order of the indices", () => {
  const entries = tensorEntries([2, 2, 2], [1, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(entries.map((entry) => entry.index.join("")), ["111", "112", "121", "122", "211", "212", "221", "222"]);
  assert.deepEqual(entries.filter((entry) => entry.value !== 0).map((entry) => entry.index), [[1, 1, 1], [2, 2, 2]]);
});

test("the first axis runs down, the second right and the third away", () => {
  const [first, ...rest] = tensorEntries([2, 3, 2], Array(12).fill(0));
  assert.deepEqual(first.position, [-1, 0.5, 0.5]);
  const last = rest.at(-1)!;
  assert.deepEqual(last.index, [2, 3, 2]);
  assert.deepEqual(last.position, [1, -0.5, -0.5]);
});

test("a wrong number of values is an error", () => {
  assert.throws(() => tensorEntries([2, 2, 2], [1, 2, 3]), /needs 8 values, got 3/);
  assert.throws(() => tensorEntries([0, 2, 2], []), /shape must be/);
  assert.throws(() => tensorEntries([1, 1, 1], [Number.NaN]), /finite/);
});

test("values are shown as the notes write them", () => {
  assert.equal(formatValue(3), "3");
  assert.equal(formatValue(-2), "−2");
  assert.equal(formatValue(0.5), "0.5");
  assert.equal(formatValue(-1 / 3), "−0.333");
});

test("marked entries are checked against the shape", () => {
  assert.deepEqual([...markedKeys([2, 2, 2], [[1, 1, 1], [2, 2, 2]])], ["1,1,1", "2,2,2"]);
  assert.throws(() => markedKeys([2, 2, 2], [[1, 3, 1]]), /outside the shape/);
  assert.throws(() => markedKeys([2, 2, 2], [[0, 1, 1]]), /outside the shape/);
});

test("a tensor with four indices splits by its last index", () => {
  const values = Array.from({ length: 16 }, (_, at) => at);
  const [first, second] = sliceByLastIndex([2, 2, 2, 2], values);
  assert.deepEqual(first, [0, 2, 4, 6, 8, 10, 12, 14]);
  assert.deepEqual(second, [1, 3, 5, 7, 9, 11, 13, 15]);
  assert.throws(() => sliceByLastIndex([2, 2, 2, 2], values.slice(1)), /needs 16 values, got 15/);
  assert.throws(() => sliceByLastIndex([2, 2, 2, 0], []), /shape must be/);
});
