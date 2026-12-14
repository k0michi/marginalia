import assert from "node:assert/strict";
import { test } from "node:test";
import { leanTokens } from "./leanSource.ts";

test("comments are split from code", () => {
  assert.deepEqual(leanTokens("theorem t : True := by\n  -- easy\n  trivial"), [
    { type: "code", text: "theorem t : True := by\n  " },
    { type: "comment", text: "-- easy" },
    { type: "code", text: "\n  trivial" },
  ]);
});

test("block comments nest and strings are code", () => {
  assert.deepEqual(leanTokens('/-- doc /- inner -/ still -/\n@[marginalia "a--b"] def x := 1'), [
    { type: "comment", text: "/-- doc /- inner -/ still -/" },
    { type: "code", text: '\n@[marginalia "a--b"] def x := 1' },
  ]);
});
