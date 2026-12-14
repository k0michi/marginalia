/**
 * Fails when content/ids.yaml dropped or changed an entry that the given
 * commit had: the ledger only grows. Without a usable commit there is
 * nothing to compare with.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { Problem } from "../marginalia/errors.ts";
import { droppedEntries, emptyLedger, parseLedger, type Ledger } from "../marginalia/ids.ts";

const base = process.argv[2];
const file = "content/ids.yaml";

const show = (spec: string) => {
  try {
    return execFileSync("git", ["show", spec], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return undefined;
  }
};

const before = base && !/^0+$/.test(base) ? show(`${base}:${file}`) : undefined;
if (before === undefined) {
  console.log(`No ${file} at ${base || "(no commit given)"} to compare with.`);
} else {
  const problems: Problem[] = [];
  let after: Ledger;
  try {
    after = parseLedger(readFileSync(file, "utf8"), file, problems);
  } catch {
    after = emptyLedger();
    problems.push({ file, message: "was deleted" });
  }
  const dropped = [...problems.map(({ message }) => message), ...droppedEntries(parseLedger(before, file, []), after)];
  if (dropped.length > 0) {
    console.error(`${file} must only grow, but since ${base}:\n${dropped.map((line) => `  ${line}`).join("\n")}`);
    process.exitCode = 1;
  } else {
    console.log(`${file} keeps every entry it had at ${base}.`);
  }
}
