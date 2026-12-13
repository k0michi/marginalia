import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");

test("CLAUDE.md and AGENTS.md are the same guide", () => {
  assert.ok(read("./CLAUDE.md") === read("./AGENTS.md"), "CLAUDE.md and AGENTS.md differ: make the same change in both");
});
