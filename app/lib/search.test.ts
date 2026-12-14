import assert from "node:assert/strict";
import { test } from "node:test";
import type { Note } from "../../marginalia/model.ts";
import { search, searchItems } from "./search.ts";

const note = (slug: string, title: string, extra: Partial<Note> = {}): Note => ({
  slug, title, aliases: [], tags: [], requires: [], headings: [], blocks: [], links: [], citations: [], citationCounts: {}, terms: [], wanted: [], uses: [], ...extra,
});

const items = searchItems([
  note("gcd", "最大公約数", { aliases: ["gcd"], blocks: [{ kind: "Theorem", id: "bezout", number: 2, title: "Bézout" }] }),
  note("radical", "互いに素と radical", { blocks: [{ kind: "Definition", number: 1 }] }),
]);

test("blocks without an id are not listed", () => {
  assert.deepEqual(items.map(({ key }) => key), ["gcd", "gcd#bezout", "radical"]);
});

test("finds blocks by title and notes by alias", () => {
  assert.deepEqual(search(items, "bezout").map(({ to }) => to), ["/notes/gcd#bezout"]);
  assert.deepEqual(search(items, "GCD").map(({ key }) => key), ["gcd", "gcd#bezout"]);
  assert.deepEqual(search(items, "定理 bézout").map(({ title }) => title), ["定理 2（Bézout）"]);
});
