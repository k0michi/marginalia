/** Lists suggestions about the notes that need judgement, such as terms written without a link. */
import { WikiError } from "../wiki/errors.ts";
import { loadWiki } from "../wiki/load.ts";

try {
  const { warnings } = await loadWiki(process.cwd());
  for (const { file, line, message } of warnings) console.log(`${file}${line ? `:${line}` : ""}: ${message}`);
  console.log(warnings.length ? `\n${warnings.length} suggestion(s). Decide each: link it, or leave it if it is only mentioned.` : "No suggestions.");
} catch (error) {
  if (!(error instanceof WikiError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
