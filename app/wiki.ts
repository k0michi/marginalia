import index from "virtual:wiki";
import { splitMath, type BlockRef, type Note } from "../wiki/model.ts";

export { blockLabel, citationAnchor, isNamed, linkText, notePath, type Block, type BlockRef, type Use, type Note, type Reference } from "../wiki/model.ts";

/** Math in a title, typeset at build time. A TeX missing from the index throws, so the prerender fails. */
export function typesetMath(tex: string) {
  const found = Object.hasOwn(index.math, tex) ? index.math[tex] : undefined;
  if (!found) throw new Error(`Math "${tex}" was not typeset at build time`);
  return found;
}

/** A title or link text as plain text, for the browser tab, figures and search. */
export const plainText = (text: string) =>
  (splitMath(text) ?? []).map(({ type, value }) => (type === "text" ? value : typesetMath(value).plain)).join("") || text;

export const byTitle = (a: Note, b: Note) => plainText(a.title).localeCompare(plainText(b.title), "ja");

export const notes = [...index.notes].sort(byTitle);
export const bibliography = index.bibliography;
/** The Lean declaration that formalizes a block, if any. */
export const leanOf = (id: string) => (Object.hasOwn(index.lean, id) ? index.lean[id] : undefined);
/** Renamed and retired block ids, for stored marks to follow. */
export const idLedger = index.ids;

const bySlug = new Map(notes.map((note) => [note.slug, note]));
export const getNote = (slug: string) => bySlug.get(slug);

/** Every defined term with the note that defines it, in reading order. */
export const terms = notes
  .flatMap((note) => note.terms.map((term) => ({ ...term, note })))
  .sort((a, b) => a.text.localeCompare(b.text, "ja"));

/** Terms not defined yet, with the notes waiting for them. */
export const wantedTerms = [...Map.groupBy(
  notes.flatMap((note) => note.wanted.map((term) => ({ term, note }))),
  ({ term }) => term,
)].map(([term, entries]) => ({ term, notes: entries.map(({ note }) => note) }))
  .sort((a, b) => a.term.localeCompare(b.term, "ja"));

/** Notes directly under this one, or the top-level notes without a slug. */
export const childrenOf = (slug?: string) => notes.filter((note) => note.parent === slug);

/** Parents from the top down, not including the note itself. */
export function ancestors(slug: string): Note[] {
  const chain: Note[] = [];
  for (let parent = getNote(slug)?.parent; parent; parent = getNote(parent)?.parent) chain.unshift(getNote(parent)!);
  return chain;
}

/** Notes that list this note as a prerequisite. */
export const dependents = (slug: string) => notes.filter((note) => note.requires.includes(slug));

/** Notes that link to this note in their text. */
export const backlinks = (slug: string) => notes.filter((note) => note.links.includes(slug));

/** Every prerequisite, directly or indirectly, in an order they can be read. */
export function prerequisites(slug: string): Note[] {
  const seen = new Set<string>();
  const order: Note[] = [];
  const visit = (current: string) => {
    for (const next of getNote(current)!.requires) {
      if (seen.has(next)) continue;
      seen.add(next);
      visit(next);
      order.push(getNote(next)!);
    }
  };
  visit(slug);
  return order;
}

/** Every numbered block with the note it is in. */
export const allBlocks = notes.flatMap((note) =>
  note.blocks.filter((block) => block.id && block.number !== undefined).map((block) => ({ note, block })));

const blockKey = ({ slug, id }: BlockRef) => `${slug}#${id}`;

const usesTo = Map.groupBy(
  notes.flatMap((note) => note.uses.map((use) => ({ note, use }))),
  ({ use }) => blockKey(use.to),
);

/** A place a block or term is referenced from: a block, a section or the top of a note. */
export type Usage = { slug: string; block?: string; section?: string; count: number };

/** Where a block or term is referenced, each place once with how often. */
export function usagesOf(ref: BlockRef): Usage[] {
  const places = new Map<string, Usage>();
  for (const { note, use } of usesTo.get(blockKey(ref)) ?? []) {
    const key = `${note.slug}#${use.from ?? use.section ?? ""}`;
    const place = places.get(key);
    if (place) place.count++;
    else places.set(key, { slug: note.slug, block: use.from, section: use.section, count: 1 });
  }
  return [...places.values()];
}

/** References to a block itself and to each term it defines, leaving out the unreferenced. */
export function blockUsages(ref: BlockRef) {
  const terms = getNote(ref.slug)!.terms.filter((term) => term.block === ref.id);
  return [ref.id, ...terms.map((term) => term.id)]
    .map((id) => ({ target: { slug: ref.slug, id }, usages: usagesOf({ slug: ref.slug, id }) }))
    .filter(({ usages }) => usages.length > 0);
}

/** The blocks and terms a block (with its proof) refers to, each once. */
export function referencesFrom(ref: BlockRef): BlockRef[] {
  const targets = new Map(getNote(ref.slug)!.uses.filter((use) => use.from === ref.id).map(({ to }) => [blockKey(to), to]));
  return [...targets.values()];
}
