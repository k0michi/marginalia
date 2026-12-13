/**
 * Suggestions that need judgement, so they do not fail the build: a defined
 * term that a block (with its proof) writes but never links.
 */
import type { Analysis } from "./analyze.ts";
import type { Problem } from "./errors.ts";
import { blockLabel, type Block } from "./model.ts";

export type LintTerm = { key: string; names: string[]; block?: string; slug: string };

const han = /\p{Script=Han}/u;
const latin = /[A-Za-z0-9]/;

/**
 * Where `name` occurs in `text` as a word of its own. Japanese has no spaces,
 * so a match inside a longer word of kanji (質 in 性質) or Latin letters is skipped.
 */
export function findWord(text: string, name: string) {
  for (let index = text.indexOf(name); index !== -1; index = text.indexOf(name, index + 1)) {
    const before = text[index - 1] ?? "";
    const after = text[index + name.length] ?? "";
    const joined = (edge: string, next: string) =>
      (han.test(edge) && han.test(next)) || (latin.test(edge) && latin.test(next));
    if (!joined(name[0], before) && !joined(name.at(-1)!, after)) return index;
  }
  return -1;
}

/**
 * `resolveTerm` gives the key of the term a reference points to. A term is
 * not reported in the block that defines it.
 */
export function unlinkedTerms(
  file: string,
  slug: string,
  analysis: Pick<Analysis, "blocks" | "prose" | "termRefs">,
  terms: LintTerm[],
  resolveTerm: (name: string) => string | undefined,
): Problem[] {
  const warnings: Problem[] = [];
  analysis.blocks.forEach((block: Block, owner) => {
    if (block.number === undefined) return;
    const prose = analysis.prose.filter((item) => item.owner === owner);
    const linked = new Set(analysis.termRefs.filter((ref) => ref.owner === owner && !ref.wanted).flatMap(({ term }) => resolveTerm(term) ?? []));
    for (const term of terms) {
      if (linked.has(term.key) || (term.slug === slug && term.block === block.id)) continue;
      const hit = prose.flatMap((item) => term.names.some((name) => findWord(item.text, name) !== -1) ? [item] : [])[0];
      if (!hit) continue;
      const name = term.names.find((candidate) => findWord(hit.text, candidate) !== -1)!;
      warnings.push({ file, line: hit.line, message: `「${name}」 in ${blockLabel(block)}${block.generated ? "" : ` (${block.id})`} is not linked: write [=${name}=] where its definition matters, or leave it if it is only mentioned` });
    }
  });
  return warnings;
}
