import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { MarginaliaError } from "./errors.ts";
import { loadMarginalia } from "./load.ts";

async function fixture(files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), "marginalia-"));
  await mkdir(path.join(root, "content", "notes"), { recursive: true });
  for (const [name, source] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, "content", name)), { recursive: true });
    await writeFile(path.join(root, "content", name), source);
  }
  return root;
}

const note = (frontmatter: string, body = "") => `---\n${frontmatter}\n---\n\n${body}\n`;

async function problems(files: Record<string, string>) {
  try {
    await loadMarginalia(await fixture(files));
  } catch (error) {
    if (error instanceof MarginaliaError) return error.problems.map(({ message }) => message);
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
      "<Proof of=\"d\">\n\ny\n\n</Proof>",
      '<Theorem id="t">\n\nz [@smith, p. 3]\n\n</Theorem>',
      "[@smith]",
    ].join("\n\n")),
    "notes/top.mdx": note("title: 上\nrequires: [土台]", "[[基礎#t]] と [[base]] と [[#top-anchor]]\n\n## Top anchor"),
  });
  const marginalia = await loadMarginalia(root);
  const base = marginalia.notes.get("base")!;
  assert.deepEqual(base.blocks.map(({ kind, number }) => [kind, number]),
    [["Definition", 1], ["Proof", undefined], ["Theorem", 2]]);
  assert.deepEqual(base.headings, [{ id: "準備", depth: 2, text: "準備", line: 6 }]);
  assert.deepEqual(base.blocks.map(({ line }) => line), [8, 14, 20]);
  assert.deepEqual(base.citations, ["smith"]);
  assert.deepEqual(base.citationCounts, { smith: 2 });
  const top = marginalia.notes.get("top")!;
  assert.deepEqual(top.requires, ["base"]);
  assert.deepEqual(top.links, ["base"]);
  assert.equal(marginalia.resolve("ＢＡＳＥ"), "base");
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

test("folders form a hierarchy", async () => {
  const marginalia = await loadMarginalia(await fixture({
    "notes/algebra/index.mdx": note("title: 代数"),
    "notes/algebra/group.mdx": note("title: 群"),
    "notes/algebra/ring/index.mdx": note("title: 環"),
    "notes/algebra/ring/ideal.mdx": note("title: イデアル"),
    "notes/geometry/ideal.mdx": note("title: 理想点", "[[algebra/ring/ideal]] [[group]]"),
    "notes/geometry/index.mdx": note("title: 幾何"),
  }));
  assert.equal(marginalia.notes.get("algebra/ring/ideal")!.parent, "algebra/ring");
  assert.equal(marginalia.notes.get("algebra")!.parent, undefined);
  assert.equal(marginalia.resolve("group"), "algebra/group");
  assert.equal(marginalia.resolve("ideal"), undefined, "a shared last part names no note");
  assert.deepEqual(marginalia.notes.get("geometry/ideal")!.links, ["algebra/ring/ideal", "algebra/group"]);
});

test("a folder without its own note is reported", async () => {
  assert.deepEqual(await problems({ "notes/a/b.mdx": note("title: B") }),
    ["The folder needs a note of its own: content/notes/a/index.mdx"]);
  assert.deepEqual(await problems({ "notes/a.mdx": note("title: A"), "notes/a/index.mdx": note("title: A2") }),
    ["Same note as content/notes/a.mdx"]);
});

test("terms are defined once and referenced by any of their names", async () => {
  const marginalia = await loadMarginalia(await fixture({
    "notes/a.mdx": note("title: A", '<dfn lt="coprime|互いに素な">互いに素</dfn>と<dfn id="rad">radical</dfn>'),
    "notes/b.mdx": note("title: B", "[=COPRIME=]、[=互いに素な|そう=]、[=?ハッセ原理=]、[=?ハッセ原理=]"),
  }));
  assert.deepEqual(marginalia.notes.get("a")!.terms.map(({ id, names }) => [id, names]),
    [["dfn-互いに素", ["互いに素", "coprime", "互いに素な"]], ["rad", ["radical"]]]);
  assert.deepEqual(marginalia.resolveTerm("Radical"), { slug: "a", id: "rad" });
  assert.deepEqual(marginalia.notes.get("b")!.links, ["a"]);
  assert.deepEqual(marginalia.notes.get("b")!.wanted, ["ハッセ原理"]);
});

test("term problems", async () => {
  const found = await problems({
    "notes/a.mdx": note("title: A", "<dfn>群</dfn>、[=?群=]、[=環=]"),
    "notes/b.mdx": note("title: B", "<dfn>群</dfn>"),
  });
  assert.deepEqual(found.sort(), [
    '"群" is defined in a; write [=群=]',
    'Term "群" is also defined in a',
    'Undefined term "環"; write [=?環=] until it is defined',
  ]);
});

test("blocks use what they and their proofs link to or take terms from", async () => {
  const marginalia = await loadMarginalia(await fixture({
    "notes/a.mdx": note("title: A", [
      '<Definition id="coprime">\n\n<dfn>互いに素</dfn>\n\n</Definition>',
      '<Theorem id="t">\n\n[=互いに素=]なら\n\n</Theorem>',
      "<Example>\n\n[[#t]] と [[#coprime]]\n\n</Example>",
    ].join("\n\n")),
    "notes/b.mdx": note("title: B", [
      '<Lemma id="l">\n\nx\n\n</Lemma>',
      "<Proof>\n\n[[a#t]] と [[a]] と [=互いに素=]\n\n</Proof>",
      "[[a#coprime]] outside any block",
    ].join("\n\n")),
  }));
  const uses = (slug: string) => marginalia.notes.get(slug)!.blocks.map(({ id, uses }) => [id, uses ?? []]);
  assert.deepEqual(uses("a"), [
    ["coprime", []],
    ["t", [{ slug: "a", id: "coprime" }]],
    ["example-3", [{ slug: "a", id: "t" }, { slug: "a", id: "coprime" }]],
  ]);
  assert.deepEqual(uses("b"), [
    ["l", [{ slug: "a", id: "t" }, { slug: "a", id: "coprime" }]],
    [undefined, []],
  ]);
  assert.deepEqual(marginalia.resolveTerm("互いに素"), { slug: "a", id: "dfn-互いに素", block: "coprime" });
});

test("circular use is reported", async () => {
  const found = await problems({
    "notes/a.mdx": note("title: A", '<Theorem id="p">\n\n[[#q]]\n\n</Theorem>\n\n<Theorem id="q">\n\nx\n\n</Theorem>\n\n<Proof>\n\n[[#p]]\n\n</Proof>'),
  });
  assert.deepEqual(found, ["Circular use: a#p → a#q → a#p"]);
});

test("every reference to a block or term is kept with where it comes from", async () => {
  const marginalia = await loadMarginalia(await fixture({
    "notes/a.mdx": note("title: A", [
      '<Definition id="d">\n\n<dfn>素</dfn>と<dfn>素な組</dfn>。[=素=]\n\n</Definition>',
      '<Theorem id="t">\n\n[=素=]と[=素な組=]と[=素=]\n\n</Theorem>',
    ].join("\n\n")),
    "notes/b.mdx": note("title: B", "[=素=]\n\n## 節\n\n[[a#d]] と [[a#dfn-素な組]] と [[a]]"),
  }));
  assert.deepEqual(marginalia.notes.get("a")!.uses, [
    { to: { slug: "a", id: "dfn-素" }, from: "t" },
    { to: { slug: "a", id: "dfn-素な組" }, from: "t" },
    { to: { slug: "a", id: "dfn-素" }, from: "t" },
  ]);
  assert.deepEqual(marginalia.notes.get("a")!.blocks.map(({ uses }) => uses), [undefined, [{ slug: "a", id: "d" }]]);
  assert.deepEqual(marginalia.notes.get("b")!.uses, [
    { to: { slug: "a", id: "dfn-素" } },
    { to: { slug: "a", id: "d" }, section: "節" },
    { to: { slug: "a", id: "dfn-素な組" }, section: "節" },
  ]);
});

test("generated ids cannot be linked to", async () => {
  assert.deepEqual(await problems({
    "notes/a.mdx": note("title: A", "<Example>\n\nx\n\n</Example>\n\n[[#example-1]]"),
  }), ["#example-1 in a is numbered automatically and changes with the numbering; give the block an id to link to it"]);
});

test("a proof proves the statement before it or the block it names", async () => {
  const marginalia = await loadMarginalia(await fixture({
    "notes/a.mdx": note("title: A", [
      '<Theorem id="t">\n\nx\n\n</Theorem>',
      '<Definition id="d">\n\n<dfn>点</dfn>\n\n</Definition>',
      '<Example id="e">\n\ny\n\n</Example>',
      '<Proof of="t">\n\n[=点=]\n\n</Proof>',
    ].join("\n\n")),
  }));
  assert.deepEqual(marginalia.notes.get("a")!.blocks[0].uses, [{ slug: "a", id: "d" }]);

  assert.deepEqual(await problems({
    "notes/a.mdx": note("title: A", [
      "<Proof>\n\nx\n\n</Proof>",
      "<Example>\n\ny\n\n</Example>",
      "<Proof>\n\nz\n\n</Proof>",
      '<Proof of="later">\n\nw\n\n</Proof>',
      '<Theorem id="later">\n\nv\n\n</Theorem>',
      '<Proof of="example-2">\n\nu\n\n</Proof>',
    ].join("\n\n")),
  }), [
    '<Proof> must follow a theorem, proposition, lemma or corollary; otherwise name the block with of="id"',
    '<Proof> must follow a theorem, proposition, lemma or corollary; otherwise name the block with of="id"',
    '<Proof of="later"> must come after the block with that id',
    '<Proof of="example-2"> must come after the block with that id',
  ]);
});

test("statements need ids that are unique in all the notes", async () => {
  assert.deepEqual((await problems({
    "notes/a.mdx": note("title: A", '<Theorem>\n\nx\n\n</Theorem>\n\n<Lemma id="key">\n\ny\n\n</Lemma>\n\n<Example>\n\nz\n\n</Example>'),
    "notes/b.mdx": note("title: B", '<Definition id="key">\n\nw\n\n</Definition>\n\n<Example>\n\nv\n\n</Example>'),
  })).sort(), [
    "<Theorem> needs an id",
    'Block id "key" is also used in content/notes/a.mdx',
  ]);
});

test("block ids are checked against content/ids.yaml", async () => {
  const theorem = (id: string) => `<Theorem id="${id}">\n\nx\n\n</Theorem>`;
  assert.deepEqual(await problems({
    "ids.yaml": 'ids: ["old", "kept"]\nrenamed: { old: new }\n',
    "notes/a.mdx": note("title: A", `${theorem("new")}\n\n${theorem("kept")}\n\n[[#old]]`),
  }), [
    "No anchor #old in a; it was renamed to #new",
    'New block id "new": run npm run ids to record it in content/ids.yaml',
  ]);
  const marginalia = await loadMarginalia(await fixture({
    "ids.yaml": 'ids: ["old", "new"]\nrenamed: { old: new }\n',
    "notes/a.mdx": note("title: A", theorem("new")),
  }));
  assert.deepEqual(marginalia.index.ids, { renamed: { old: "new" }, retired: [] });
});

test("blocks named by number and definitions outside a Definition are errors", async () => {
  assert.deepEqual(await problems({
    "notes/a.mdx": note("title: A", [
      "<Theorem id=\"t\">", "", "定理 2 より明らか。論文の定理 B とは別。", "", "</Theorem>",
      "", "以下、この数を $q$ と書く。",
      "", "<Proof>", "", "$p=u^2$ と書くと、性質 3 つを使う。", "", "</Proof>",
    ].join("\n")),
  }), [
    "「定理 2」 names a block by its number: link it with [[#id|定理 2]], or write 論文の定理 2 for a paper's own numbering",
    "「…と書く」 defines something outside a <Definition>: put it in one with <dfn>, or in the proof or example that uses it",
  ]);
});

test("lint suggests linking a defined term a block writes without a link", async () => {
  const { warnings } = await loadMarginalia(await fixture({
    "notes/a.mdx": note("title: A", [
      "<Definition id=\"q\">", "", "<dfn>質</dfn>と<dfn>割る</dfn>を定める。", "", "</Definition>",
      "", "<Theorem id=\"uses-quality\">", "", "この組の質は大きく、2 は 4 を割る。", "", "</Theorem>",
      "", "<Proof>", "", "[=割る=]ことから。性質だけを使う。", "", "</Proof>",
      "", "<Lemma id=\"only-property\">", "", "性質が成り立つ。", "", "</Lemma>",
    ].join("\n")),
  }));
  assert.deepEqual(warnings.map(({ message }) => message.slice(0, message.indexOf(" is not"))), ["「質」 in 定理 2 (uses-quality)"]);
});
