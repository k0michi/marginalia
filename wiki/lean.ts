import { existsSync, readFileSync } from "node:fs";
import type { Problem } from "./errors.ts";
import type { LeanDeclaration } from "./model.ts";

/** What `npm run lean` writes after Lean has checked the notes' Lean code. */
export type LeanExport = { hash: string; declarations: (LeanDeclaration & { id: string })[] };

/**
 * Reads the declarations Lean checked, keyed by the block each formalizes.
 * `hash` is the fingerprint of the Lean in the notes now; the export must have
 * been made from exactly that, or the notes changed since Lean last ran.
 * Every id must name a block, and no proof may rest on `sorryAx`.
 */
export function readLean(file: string, name: string, blocks: Map<string, unknown>, problems: Problem[], hash: string | undefined) {
  const found: Record<string, LeanDeclaration> = {};
  if (hash === undefined) return found;
  if (!existsSync(file)) {
    problems.push({ file: name, message: "The notes contain Lean code that has not been checked: run npm run lean" });
    return found;
  }
  let exported: LeanExport;
  try {
    exported = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    problems.push({ file: name, message: `Cannot read the Lean export: ${(error as Error).message}` });
    return found;
  }
  if (exported.hash !== hash) {
    problems.push({ file: name, message: "The Lean code in the notes changed since Lean checked it: run npm run lean" });
    return found;
  }
  for (const { id, ...declaration } of exported.declarations) {
    if (!blocks.has(id)) problems.push({ file: name, message: `${declaration.name} formalizes "${id}", which is not a block id` });
    else if (Object.hasOwn(found, id)) problems.push({ file: name, message: `Block "${id}" is formalized twice: ${found[id].name} and ${declaration.name}` });
    else if (declaration.axioms.includes("sorryAx")) problems.push({ file: name, message: `${declaration.name} (block "${id}") is proved with sorry` });
    else found[id] = declaration;
  }
  return found;
}
