import { createHash } from "node:crypto";
import type { Problem } from "./errors.ts";

/** A note's Lean code: its ```lean fences in order, each with the block it formalizes. */
export type NoteLean = {
  slug: string;
  file: string;
  requires: string[];
  fences: { code: string; line: number; block?: string }[];
};

/** A generated Lean module and, for each of its lines, the line of the note it came from. */
export type LeanModule = { slug: string; file: string; module: string; path: string; text: string; lines: (number | undefined)[] };

const camel = (segment: string) => segment.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join("");

/** `number-theory/congruence` is the module `Notes.NumberTheory.Congruence`. */
export const leanModuleName = (slug: string) => ["Notes", ...slug.split("/").filter(Boolean).map(camel)].join(".");

const tag = /@\[marginalia\]/g;

/**
 * Turns each note with Lean code into a Lean module under `lean/`. A block's
 * main declaration is marked `@[marginalia]`, which becomes `@[marginalia "block-id"]`;
 * every block with Lean code has exactly one. A module imports Mathlib and the
 * modules of the notes it requires.
 */
export function leanModules(notes: NoteLean[], problems: Problem[]): LeanModule[] {
  const withLean = new Set(notes.filter(({ fences }) => fences.length > 0).map(({ slug }) => slug));
  return notes.filter(({ slug }) => withLean.has(slug)).map(({ slug, file, requires, fences }) => {
    const tags = new Map<string, number>();
    for (const { code, line, block } of fences) {
      const count = code.match(tag)?.length ?? 0;
      if (block === undefined && count > 0) problems.push({ file, line, message: "@[marginalia] marks the declaration of a block; this Lean code is outside any block" });
      if (block !== undefined) tags.set(block, (tags.get(block) ?? 0) + count);
    }
    for (const [block, count] of tags) {
      if (count !== 1) {
        const line = fences.find((fence) => fence.block === block)!.line;
        problems.push({ file, line, message: `Mark exactly one declaration of "${block}" with @[marginalia]; found ${count}` });
      }
    }
    const header = [
      `-- Generated from ${file} by npm run lean. Edit the note, not this file.`,
      "import Mathlib",
      "import Marginalia.Attr",
      ...requires.filter((required) => withLean.has(required)).map((required) => `import ${leanModuleName(required)}`),
      "",
      "namespace Marginalia",
      "",
    ];
    const lines: (number | undefined)[] = header.map(() => undefined);
    const body: string[] = [];
    for (const { code, line, block } of fences) {
      const text = block === undefined ? code : code.replace(tag, `@[marginalia ${JSON.stringify(block)}]`);
      for (const [offset, codeLine] of text.split("\n").entries()) {
        body.push(codeLine);
        lines.push(line + offset);
      }
      body.push("");
      lines.push(undefined);
    }
    const module = leanModuleName(slug);
    return {
      slug, file, module,
      path: `${module.split(".").join("/")}.lean`,
      text: [...header, ...body, "end Marginalia", ""].join("\n"),
      lines,
    };
  });
}

/** A fingerprint of all generated Lean, so the build can tell whether the export checked the current notes. */
export const leanHash = (modules: LeanModule[]) =>
  createHash("sha256").update(modules.map(({ path, text }) => `${path}\n${text}`).join("\0")).digest("hex");
