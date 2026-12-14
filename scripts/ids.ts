/** Records the block ids in use that content/ids.yaml does not list yet. */
import path from "node:path";
import { MarginaliaError, type Problem } from "../marginalia/errors.ts";
import { addIds, checkLedger, emptyLedger, readLedger, writeLedger } from "../marginalia/ids.ts";
import { contentPaths, loadMarginalia } from "../marginalia/load.ts";

const root = process.cwd();
const paths = contentPaths(root);
const file = path.relative(root, paths.ids);

try {
  const marginalia = await loadMarginalia(root, { ledger: false });
  const current = new Map([...marginalia.notes.values()].flatMap((note) =>
    note.blocks.filter((block) => block.id !== undefined && !block.generated)
      .map((block) => [block.id!, { file: `content/notes/${note.slug}` }] as const)));
  const problems: Problem[] = [];
  const { ledger, added } = addIds(readLedger(paths.ids, file, problems) ?? emptyLedger(), current.keys());
  if (problems.length > 0) throw new MarginaliaError(problems);
  writeLedger(paths.ids, ledger);
  console.log(added.length ? `Added to ${file}: ${added.join(", ")}` : `${file} already lists every id in use.`);
  // What is left needs a decision: an id that left the notes is either renamed or retired.
  const left = checkLedger(ledger, current, file);
  if (left.length > 0) {
    console.error(left.map(({ message }) => `  ${message}`).join("\n"));
    process.exitCode = 1;
  }
} catch (error) {
  if (!(error instanceof MarginaliaError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
