/** Lists suggestions about the notes that need judgement, such as terms written without a link. */
import { MarginaliaError } from "../marginalia/errors.ts";
import { loadMarginalia } from "../marginalia/load.ts";

try {
  const { warnings } = await loadMarginalia(process.cwd());
  for (const { file, line, message } of warnings) console.log(`${file}${line ? `:${line}` : ""}: ${message}`);
  console.log(warnings.length ? `\n${warnings.length} suggestion(s). Decide each: link it, or leave it if it is only mentioned.` : "No suggestions.");
} catch (error) {
  if (!(error instanceof MarginaliaError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
