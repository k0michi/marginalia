import index from "virtual:wiki";
import type { Block, BlockRef, Note } from "../wiki/model.ts";

export { blockLabel, linkText, notePath, type Block, type BlockRef, type Note, type Reference } from "../wiki/model.ts";

export const byTitle = (a: Note, b: Note) => a.title.localeCompare(b.title, "ja");

export const notes = [...index.notes].sort(byTitle);
export const bibliography = index.bibliography;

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
const byKey = new Map(allBlocks.map((entry) => [blockKey({ slug: entry.note.slug, id: entry.block.id! }), entry]));
export const getBlock = (ref: BlockRef): { note: Note; block: Block } | undefined => byKey.get(blockKey(ref));

const users = Map.groupBy(
  allBlocks.flatMap(({ note, block }) => (block.uses ?? []).map((used) => ({ used, user: { slug: note.slug, id: block.id! } }))),
  ({ used }) => blockKey(used),
);
/** Blocks that use this one, in reading order of their notes. */
export const usersOf = (ref: BlockRef): BlockRef[] => (users.get(blockKey(ref)) ?? []).map(({ user }) => user);
