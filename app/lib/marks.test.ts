import assert from "node:assert/strict";
import { test } from "node:test";
import { exportMarks, gradeOf, groupMarks, newMarks, orphanMarks, parseMarks, type Mark } from "./marks.ts";

test("marks are grouped by the id their block has now, oldest first", () => {
  const marks: Mark[] = [
    { id: "b", grade: 3, at: 30 },
    { id: "a", grade: 1, at: 10 },
    { id: "old", grade: 2, at: 20 },
    { id: "gone", grade: 4, at: 40 },
  ];
  const groups = groupMarks(marks, { renamed: { old: "middle", middle: "a" }, retired: ["gone"] });
  assert.deepEqual([...groups], [
    ["a", [{ id: "a", grade: 1, at: 10 }, { id: "old", grade: 2, at: 20 }]],
    ["b", [{ id: "b", grade: 3, at: 30 }]],
  ]);
  assert.equal(gradeOf(4).label, "説明できる");
});

test("only marks not already there are added", () => {
  const a: Mark = { id: "a", grade: 1, at: 1 };
  const b: Mark = { id: "a", grade: 2, at: 1 };
  assert.deepEqual(newMarks([a], [a, b, { ...b }]), [b]);
});

test("orphaned marks are those no block shows", () => {
  const marks: Mark[] = [
    { id: "here", grade: 3, at: 1 },
    { id: "old", grade: 3, at: 2 },
    { id: "gone", grade: 3, at: 3 },
    { id: "unknown", grade: 3, at: 4 },
  ];
  assert.deepEqual(orphanMarks(marks, { renamed: { old: "here" }, retired: ["gone"] }, new Set(["here"])).map(({ id }) => id), ["gone", "unknown"]);
});

test("marks survive a round trip through a file, and other files are rejected", () => {
  const marks: Mark[] = [{ id: "a", grade: 4, at: 5 }];
  assert.deepEqual(parseMarks(exportMarks(marks, 0)), marks);
  assert.throws(() => parseMarks("{"), /JSON/);
  assert.throws(() => parseMarks('{"format":"other"}'), /書き出しファイルではありません/);
  assert.throws(() => parseMarks('{"format":"marginalia-marks","version":1,"marks":[{"id":"a","grade":5,"at":1}]}'), /1 件目/);
});
