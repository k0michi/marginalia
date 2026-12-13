import index from "virtual:wiki";
import type { Note } from "../wiki/model.ts";

export { blockLabel, notePath, type Note, type Reference } from "../wiki/model.ts";

export const byTitle = (a: Note, b: Note) => a.title.localeCompare(b.title, "ja");

export const notes = [...index.notes].sort(byTitle);
export const bibliography = index.bibliography;

const bySlug = new Map(notes.map((note) => [note.slug, note]));
export const getNote = (slug: string) => bySlug.get(slug);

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
