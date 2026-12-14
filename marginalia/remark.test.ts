import { compile } from "@mdx-js/mdx";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { markdownPlugins } from "./analyze.ts";
import { loadMarginalia, slugOf } from "./load.ts";
import { remarkMarginalia } from "./remark.ts";

test("Marginalia syntax compiles to components", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "marginalia-"));
  await mkdir(path.join(root, "content", "notes"), { recursive: true });
  await writeFile(path.join(root, "content", "bibliography.yaml"), "k: { author: A, title: T, year: 1 }\n");
  const base = '---\ntitle: 基礎\n---\n\n<Definition id="d" title="点">\n\n<dfn>点</dfn>\n\n</Definition>\n';
  const top = "---\ntitle: 上\n---\n\n## 節\n\n[[基礎#d]]、[[#節|ここ]]、[[基礎]] [@k, p. 2] [=点=] [=?線=]\n\n[@k]\n";
  await writeFile(path.join(root, "content", "notes", "base.mdx"), base);
  await writeFile(path.join(root, "content", "notes", "top.mdx"), top);
  const marginalia = await loadMarginalia(root);

  const output = String(await compile(
    { path: path.join(root, "content", "notes", "top.mdx"), value: top },
    { remarkPlugins: [...markdownPlugins, [remarkMarginalia, { getMarginalia: () => marginalia, slugOf: (file: string) => slugOf(path.join(root, "content", "notes"), file) }]] },
  ));
  assert.match(output, /NoteLink, \{\s*to: "\/notes\/base#d",\s*children: "定義 1（点）"/);
  assert.match(output, /to: "\/notes\/top#節",\s*children: "ここ"/);
  assert.match(output, /to: "\/notes\/base",\s*children: "基礎"/);
  assert.match(output, /items: "\[\{\\"key\\":\\"k\\",\\"locator\\":\\"p\. 2\\",\\"number\\":1,\\"occurrence\\":1\}\]"/);
  assert.match(output, /items: "\[\{\\"key\\":\\"k\\",\\"number\\":1,\\"occurrence\\":2\}\]"/);
  assert.match(output, /id: "節"/);
  assert.match(output, /to: "\/notes\/base#dfn-点",\s*kind: "term",\s*children: "点"/);
  assert.match(output, /_jsx\(UndefinedTerm, \{\s*children: "線"/);
});

test("default link text keeps the math of a title for KaTeX", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "marginalia-"));
  const notes = path.join(root, "content", "notes");
  await mkdir(notes, { recursive: true });
  await writeFile(path.join(notes, "ring.mdx"), '---\ntitle: 環\n---\n\n<Proposition id="fp" title="$\\mathbb F_p$ 上の環">\n\n命題。\n\n</Proposition>\n');
  const user = "---\ntitle: 使う\n---\n\n[[環#fp]]\n";
  await writeFile(path.join(notes, "user.mdx"), user);
  const marginalia = await loadMarginalia(root, { ledger: false });
  const output = String(await compile(
    { path: path.join(notes, "user.mdx"), value: user },
    { remarkPlugins: [...markdownPlugins, [remarkMarginalia, { getMarginalia: () => marginalia, slugOf: (file: string) => slugOf(notes, file) }]] },
  ));
  assert.match(output, /className: "language-math math-inline",\s*children: "\\\\mathbb F_p"/);
});
