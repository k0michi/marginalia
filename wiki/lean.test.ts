import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { Problem } from "./errors.ts";
import { readLean } from "./lean.ts";
import { leanHash, leanModuleName, leanModules } from "./leanNotes.ts";

const declaration = (id: string, name: string, axioms: string[] = []) => ({ id, name, kind: "theorem", statement: `${name} : True`, uses: [], axioms });

async function exportFile(content: unknown) {
  const file = path.join(await mkdtemp(path.join(tmpdir(), "lean-")), "blocks.json");
  await writeFile(file, JSON.stringify(content));
  return file;
}

test("Lean declarations are keyed by the block they formalize", async () => {
  const file = await exportFile({ hash: "h", declarations: [
    declaration("a", "A", ["propext"]),
    declaration("missing", "B"),
    declaration("c", "C", ["sorryAx"]),
    declaration("a", "D"),
  ] });
  const problems: Problem[] = [];
  const found = readLean(file, "blocks.json", new Map([["a", {}], ["c", {}]]), problems, "h");
  assert.deepEqual(Object.keys(found), ["a"]);
  assert.deepEqual(problems.map(({ message }) => message), [
    'B formalizes "missing", which is not a block id',
    'C (block "c") is proved with sorry',
    'Block "a" is formalized twice: A and D',
  ]);
});

test("an export made from other Lean code, or none at all, is an error", async () => {
  const problems: Problem[] = [];
  readLean(await exportFile({ hash: "old", declarations: [] }), "blocks.json", new Map(), problems, "new");
  readLean("/nonexistent/blocks.json", "blocks.json", new Map(), problems, "new");
  assert.deepEqual(problems.map(({ message }) => message), [
    "The Lean code in the notes changed since Lean checked it: run npm run lean",
    "The notes contain Lean code that has not been checked: run npm run lean",
  ]);
  assert.deepEqual(readLean("/nonexistent/blocks.json", "blocks.json", new Map(), [], undefined), {});
});

test("each note with Lean code becomes a module that marks its blocks", () => {
  const problems: Problem[] = [];
  const modules = leanModules([
    { slug: "algebra/ring", file: "ring.mdx", requires: [], fences: [{ code: "def two := 2", line: 5 }] },
    { slug: "number-theory/congruence", file: "c.mdx", requires: ["algebra/ring", "plain"], fences: [
      { code: "@[marginalia]\ntheorem t : two = 2 := rfl", line: 10, block: "t-block" },
    ] },
    { slug: "plain", file: "p.mdx", requires: [], fences: [] },
  ], problems);
  assert.deepEqual(problems, []);
  assert.equal(leanModuleName("number-theory/congruence"), "Notes.NumberTheory.Congruence");
  const congruence = modules[1];
  assert.equal(congruence.path, "Notes/NumberTheory/Congruence.lean");
  assert.match(congruence.text, /^import Notes\.Algebra\.Ring$/m);
  assert.doesNotMatch(congruence.text, /Plain/);
  assert.match(congruence.text, /@\[marginalia "t-block"\]\ntheorem t/);
  const line = congruence.text.split("\n").indexOf("theorem t : two = 2 := rfl");
  assert.equal(congruence.lines[line], 11);
  assert.equal(modules.length, 2);
  assert.notEqual(leanHash(modules), leanHash(modules.slice(1)));
});

test("a block's Lean marks exactly one declaration", () => {
  const problems: Problem[] = [];
  leanModules([{ slug: "n", file: "n.mdx", requires: [], fences: [
    { code: "theorem a : True := trivial", line: 3, block: "a" },
    { code: "@[marginalia] theorem b : True := trivial", line: 8 },
  ] }], problems);
  assert.deepEqual(problems.map(({ message }) => message), [
    "@[marginalia] marks the declaration of a block; this Lean code is outside any block",
    'Mark exactly one declaration of "a" with @[marginalia]; found 0',
  ]);
});
