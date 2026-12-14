import { existsSync, readFileSync } from "node:fs";
import type { Problem } from "./errors.ts";
import type { LeanDeclaration } from "./model.ts";

type Exported = LeanDeclaration & { id: string };

/**
 * Reads the declarations that `lake build` in `lean/` exported, keyed by the
 * block id each one formalizes. Every id must name a block, and no proof may
 * rest on `sorryAx`. A missing file means the Lean project was not built.
 */
export function readLean(file: string, name: string, blocks: Map<string, unknown>, problems: Problem[]) {
  const found: Record<string, LeanDeclaration> = {};
  if (!existsSync(file)) return found;
  let entries: Exported[];
  try {
    entries = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    problems.push({ file: name, message: `Cannot read the Lean export: ${(error as Error).message}` });
    return found;
  }
  for (const { id, ...declaration } of entries) {
    if (!blocks.has(id)) problems.push({ file: name, message: `${declaration.name} formalizes "${id}", which is not a block id` });
    else if (Object.hasOwn(found, id)) problems.push({ file: name, message: `Block "${id}" is formalized twice: ${found[id].name} and ${declaration.name}` });
    else if (declaration.axioms.includes("sorryAx")) problems.push({ file: name, message: `${declaration.name} (block "${id}") is proved with sorry` });
    else found[id] = declaration;
  }
  return found;
}
