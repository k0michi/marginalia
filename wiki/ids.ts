/**
 * Block ids are permanent: progress kept in the browser is stored under
 * them, so they must not change or disappear quietly.
 *
 * `content/ids.yaml` lists every block id ever issued. An id that leaves
 * the notes stays in the list and is recorded as renamed (to the id that
 * replaces it) or retired. The list only grows; CI checks that against the
 * previous commit.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import type { Problem } from "./errors.ts";

export type Ledger = {
  /** Every block id ever issued, in the order it was added. */
  ids: string[];
  /** Old id → the id that replaced it. */
  renamed: Record<string, string>;
  /** Ids no longer in use and never to be used again. */
  retired: string[];
};

export const emptyLedger = (): Ledger => ({ ids: [], renamed: {}, retired: [] });

export function parseLedger(source: string, file: string, problems: Problem[]): Ledger {
  const report = (message: string) => problems.push({ file, message });
  let data: unknown;
  try {
    data = parseYaml(source) ?? {};
  } catch (error) {
    report((error as Error).message);
    return emptyLedger();
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    report("Must be a mapping with ids, renamed and retired");
    return emptyLedger();
  }
  const record = data as Record<string, unknown>;
  for (const key of Object.keys(record)) if (!["ids", "renamed", "retired"].includes(key)) report(`Unknown field "${key}"`);
  const list = (key: string) => {
    const value = record[key] ?? [];
    if (Array.isArray(value) && value.every((item) => typeof item === "string")) return value as string[];
    report(`"${key}" must be a list of ids`);
    return [];
  };
  const renamed = record.renamed ?? {};
  const validRenamed = typeof renamed === "object" && renamed !== null && !Array.isArray(renamed)
    && Object.values(renamed).every((value) => typeof value === "string");
  if (!validRenamed) report('"renamed" must map old ids to new ids');
  return { ids: list("ids"), renamed: validRenamed ? renamed as Record<string, string> : {}, retired: list("retired") };
}

export function readLedger(absolute: string, file: string, problems: Problem[]): Ledger | undefined {
  return existsSync(absolute) ? parseLedger(readFileSync(absolute, "utf8"), file, problems) : undefined;
}

/** Where each block id is used now. */
export type CurrentIds = Map<string, { file: string; line?: number }>;

/** Compares the ids in the notes with the ledger. */
export function checkLedger(ledger: Ledger, current: CurrentIds, file: string): Problem[] {
  const problems: Problem[] = [];
  const report = (message: string) => problems.push({ file, message });
  const issued = new Set(ledger.ids);
  const retired = new Set(ledger.retired);

  for (const id of new Set(ledger.ids.filter((id, index) => ledger.ids.indexOf(id) !== index))) report(`"${id}" is listed twice`);
  for (const [id, where] of current) {
    if (!issued.has(id)) problems.push({ ...where, message: `New block id "${id}": run npm run ids to record it in content/ids.yaml` });
    if (Object.hasOwn(ledger.renamed, id)) problems.push({ ...where, message: `"${id}" was renamed to "${ledger.renamed[id]}" and cannot be used again` });
    if (retired.has(id)) problems.push({ ...where, message: `"${id}" is retired and cannot be used again` });
  }
  for (const id of ledger.ids) {
    if (!current.has(id) && !Object.hasOwn(ledger.renamed, id) && !retired.has(id)) {
      report(`Block id "${id}" is gone: record it under renamed (${id}: new-id) or retired`);
    }
  }
  for (const [from, to] of Object.entries(ledger.renamed)) {
    if (!issued.has(from)) report(`renamed: "${from}" was never issued`);
    if (retired.has(from)) report(`"${from}" is both renamed and retired`);
    const end = follow(ledger, from);
    if (end === undefined) report(`renamed: "${from}" leads to a cycle`);
    else if (!current.has(end) && !retired.has(end)) report(`renamed: "${from}" leads to "${end}", which is neither in use nor retired`);
  }
  for (const id of ledger.retired) if (!issued.has(id)) report(`retired: "${id}" was never issued`);
  return problems;
}

/** The id an old id ends up as after every rename, or undefined for a cycle. */
export function follow(ledger: Pick<Ledger, "renamed">, id: string): string | undefined {
  const seen = new Set<string>();
  while (Object.hasOwn(ledger.renamed, id)) {
    if (seen.has(id)) return undefined;
    seen.add(id);
    id = ledger.renamed[id];
  }
  return id;
}

/** Adds the ids in use that the ledger does not have yet. */
export function addIds(ledger: Ledger, current: Iterable<string>) {
  const issued = new Set(ledger.ids);
  const added = [...current].filter((id) => !issued.has(id)).sort();
  return { ledger: { ...ledger, ids: [...ledger.ids, ...added] }, added };
}

// Quoted so that ids such as "no" or "123" stay strings.
const quote = (id: string) => JSON.stringify(id);

export function writeLedger(absolute: string, ledger: Ledger) {
  const lines = [
    "# Every block id ever issued. Ids are permanent: progress is stored under them.",
    "# Add new ids with `npm run ids`. Never delete an entry: when an id leaves the notes,",
    "# record it under renamed (old: new) or retired. CI rejects removed entries.",
    "",
    "ids:",
    ...ledger.ids.map((id) => `  - ${quote(id)}`),
    "",
    Object.keys(ledger.renamed).length ? "renamed:" : "renamed: {}",
    ...Object.entries(ledger.renamed).map(([from, to]) => `  ${quote(from)}: ${quote(to)}`),
    "",
    ledger.retired.length ? "retired:" : "retired: []",
    ...ledger.retired.map((id) => `  - ${quote(id)}`),
    "",
  ];
  writeFileSync(absolute, lines.join("\n"));
}

/** Entries of an earlier ledger that a later one dropped or changed. */
export function droppedEntries(before: Ledger, after: Ledger): string[] {
  const ids = new Set(after.ids);
  const retired = new Set(after.retired);
  return [
    ...before.ids.filter((id) => !ids.has(id)).map((id) => `ids: "${id}" was removed`),
    ...Object.entries(before.renamed).filter(([from, to]) => after.renamed[from] !== to)
      .map(([from, to]) => `renamed: "${from}: ${to}" was removed or changed`),
    ...before.retired.filter((id) => !retired.has(id)).map((id) => `retired: "${id}" was removed`),
  ];
}
