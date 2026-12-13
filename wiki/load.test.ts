import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { WikiError } from "./errors.ts";
import { loadWiki } from "./load.ts";

async function fixture(files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), "wiki-"));
  await mkdir(path.join(root, "content", "notes"), { recursive: true });
  for (const [name, source] of Object.entries(files)) await writeFile(path.join(root, "content", name), source);
  return root;
}

const note = (frontmatter: string, body = "") => `---\n${frontmatter}\n---\n\n${body}\n`;

async function problems(files: Record<string, string>) {
  try {
    await loadWiki(await fixture(files));
  } catch (error) {
    if (error instanceof WikiError) return error.problems.map(({ message }) => message);
    throw error;
  }
  return [];
}

test("builds an index with numbering, links and citations", async () => {
  const root = await fixture({
    "bibliography.yaml": "smith: { author: A. Smith, title: Numbers, year: 2000 }\n",
    "notes/base.mdx": note("title: 基礎\naliases: [土台]", [
      "## 準備",
      '<Definition id="d" title="点">\n\nx\n\n</Definition>',
      "<Proof>\n\ny\n\n</Proof>",
      '<Theorem id="t">\n\nz [@smith, p. 3]\n\n</Theorem>',
    ].join("\n\n")),
    "notes/top.mdx": note("title: 上\nrequires: [土台]", "[[基礎#t]] と [[base]] と [[#top-anchor]]\n\n## Top anchor"),
  });
  const wiki = await loadWiki(root);
  const base = wiki.notes.get("base")!;
  assert.deepEqual(base.blocks.map(({ kind, number }) => [kind, number]),
    [["Definition", 1], ["Proof", undefined], ["Theorem", 2]]);
  assert.deepEqual(base.headings, [{ id: "準備", depth: 2, text: "準備", line: 6 }]);
  assert.deepEqual(base.blocks.map(({ line }) => line), [8, 14, 20]);
  assert.deepEqual(base.citations, ["smith"]);
  const top = wiki.notes.get("top")!;
  assert.deepEqual(top.requires, ["base"]);
  assert.deepEqual(top.links, ["base"]);
  assert.equal(wiki.resolve("ＢＡＳＥ"), "base");
});

test("reports every problem", async () => {
  const found = await problems({
    "notes/a.mdx": note("title: A\nrequires: [b]\ncolour: red",
      "[[missing]] [[b#nope]] [@nobody] <Widget />\n\n<Theorem id=\"Bad Id\">\n\nx\n\n</Theorem>"),
    "notes/b.mdx": note("title: B\naliases: [A]\nrequires: [a]"),
  });
  for (const expected of [
    'Unknown frontmatter field "colour"',
    'Unknown note "missing"',
    "No anchor #nope in b",
    'Unknown citation key "nobody"',
    "Unknown component <Widget>",
    'Block id "Bad Id" must be lowercase kebab-case',
    'Name "a" is also used by a',
  ]) assert.ok(found.includes(expected), `missing: ${expected}\n${found.join("\n")}`);
  assert.ok(found.some((message) => message.startsWith("Prerequisite cycle")));
});

test("MDX syntax errors are reported with their line", async () => {
  const [found] = await problems({ "notes/a.mdx": note("title: A", "x <Theorem> y") });
  assert.match(found, /closing tag/);
});

test("imported components are allowed", async () => {
  assert.deepEqual(await problems({
    "notes/a.mdx": note("title: A", 'import { Demo } from "~/demos/Demo";\n\n<Demo />'),
  }), []);
});
