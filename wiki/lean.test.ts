import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { Problem } from "./errors.ts";
import { readLean } from "./lean.ts";

const declaration = (id: string, name: string, axioms: string[] = []) => ({ id, name, kind: "theorem", statement: `${name} : True`, axioms });

test("Lean declarations are keyed by the block they formalize", async () => {
  const file = path.join(await mkdtemp(path.join(tmpdir(), "lean-")), "wiki.json");
  await writeFile(file, JSON.stringify([
    declaration("a", "A", ["propext"]),
    declaration("missing", "B"),
    declaration("c", "C", ["sorryAx"]),
    declaration("a", "D"),
  ]));
  const problems: Problem[] = [];
  const found = readLean(file, "wiki.json", new Map([["a", {}], ["c", {}]]), problems);
  assert.deepEqual(Object.keys(found), ["a"]);
  assert.equal(found.a.name, "A");
  assert.deepEqual(problems.map(({ message }) => message), [
    'B formalizes "missing", which is not a block id',
    'C (block "c") is proved with sorry',
    'Block "a" is formalized twice: A and D',
  ]);
});

test("a missing export means no block is formalized", () => {
  const problems: Problem[] = [];
  assert.deepEqual(readLean("/nonexistent/wiki.json", "wiki.json", new Map(), problems), {});
  assert.deepEqual(problems, []);
});
