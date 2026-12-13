import assert from "node:assert/strict";
import { test } from "node:test";
import { gradeOf, groupMarks, type Mark } from "./marks.ts";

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
