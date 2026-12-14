import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { loadMarginalia } from "./load.ts";
import { splitMath } from "./model.ts";
import { mathProblems, typeset } from "./typeset.ts";

test("titles split into text and math", () => {
  assert.deepEqual(splitMath("$\\mathbb F_p$ 上の環"), [{ type: "math", value: "\\mathbb F_p" }, { type: "text", value: " 上の環" }]);
  assert.deepEqual(splitMath("環"), [{ type: "text", value: "環" }]);
  assert.equal(splitMath("$x 上"), undefined);
});

test("math becomes markup and plain text", () => {
  const { html, plain } = typeset("\\mathbb F_p", {});
  assert.match(html, /class="katex"/);
  assert.equal(plain, "𝔽ₚ");
  assert.equal(typeset("W_s(A)", {}).plain, "Wₛ(A)");
  assert.equal(typeset("p^{s-1}", {}).plain, "p^(s−1)");
  assert.equal(typeset("D_I(q)", {}).plain, "D_I(q)");
  assert.equal(typeset("\\mathbb Z/p^2", {}).plain, "ℤ/p²");
  assert.equal(typeset("\\rad(n)", { "\\rad": "\\operatorname{rad}" }).plain, "rad(n)");
});

test("broken math in a title is a problem", () => {
  assert.deepEqual(mathProblems("$x", {}, {}), ['Unclosed "$" in "$x"']);
  assert.match(mathProblems("$\\frac{1$", {}, {})[0], /^TeX error in "\$\\frac\{1\$"/);
  const found = {};
  assert.deepEqual(mathProblems("$x$ と $y$", {}, found), []);
  assert.deepEqual(Object.keys(found), ["x", "y"]);
});

test("the index typesets math in note and block titles and reports errors with their line", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "marginalia-"));
  const notes = path.join(root, "content", "notes");
  await mkdir(notes, { recursive: true });
  await writeFile(path.join(notes, "ring.mdx"), '---\ntitle: $\\mathbb Z$ の環\n---\n\n<Example title="$p=2$">\n\n例。\n\n</Example>\n');
  const marginalia = await loadMarginalia(root);
  assert.deepEqual(Object.keys(marginalia.index.math).sort(), ["\\mathbb Z", "p=2"]);

  await writeFile(path.join(notes, "ring.mdx"), '---\ntitle: 環\n---\n\n<Example title="$\\frac{$">\n\n例。\n\n</Example>\n');
  await assert.rejects(loadMarginalia(root), /content\/notes\/ring\.mdx:5: TeX error/);
});

test("a note with math in its title is named without the dollars too", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "marginalia-"));
  const notes = path.join(root, "content", "notes");
  await mkdir(notes, { recursive: true });
  await writeFile(path.join(notes, "ring.mdx"), "---\ntitle: $p$ 進の環\n---\n\n環。\n");
  const marginalia = await loadMarginalia(root);
  assert.equal(marginalia.resolve("p 進の環"), "ring");
  assert.equal(marginalia.resolve("$p$ 進の環"), "ring");
});
