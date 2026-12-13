import { blockLabel, notePath, type Note } from "../../wiki/model.ts";

export type SearchItem = {
  key: string;
  to: string;
  title: string;
  /** Where the item lives, shown under its title. */
  context?: string;
  kind: "note" | "block" | "term";
  haystack: string;
};

export const normalize = (text: string) => text.normalize("NFKC").toLowerCase();

/** Notes, and every block that can be linked to, as palette entries. */
export function searchItems(notes: Note[]): SearchItem[] {
  return notes.flatMap((note) => [
    {
      key: note.slug,
      to: notePath(note.slug),
      title: note.title,
      context: note.aliases.join("、") || undefined,
      kind: "note" as const,
      haystack: normalize([note.title, note.slug, ...note.aliases, ...note.tags].join(" ")),
    },
    ...note.terms.map((term) => ({
      key: `${note.slug}#${term.id}`,
      to: notePath(note.slug, term.id),
      title: term.text,
      context: `用語 · ${note.title}`,
      kind: "term" as const,
      haystack: normalize([...term.names, note.title].join(" ")),
    })),
    ...note.blocks.filter((block) => block.id).map((block) => {
      const label = blockLabel(block);
      const title = block.title ? `${label}（${block.title}）` : label;
      return {
        key: `${note.slug}#${block.id}`,
        to: notePath(note.slug, block.id),
        title,
        context: note.title,
        kind: "block" as const,
        haystack: normalize([label, block.title ?? "", block.id!, note.title, ...note.aliases].join(" ")),
      };
    }),
  ]);
}

/** Items containing every word of the query; titles that start with it come first. */
export function search(items: SearchItem[], query: string, limit = 30) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return items.filter((item) => item.kind === "note").slice(0, limit);
  const score = (item: SearchItem) =>
    (normalize(item.title).startsWith(words[0]) ? 0 : 3) + { note: 0, term: 1, block: 2 }[item.kind];
  return items
    .filter((item) => words.every((word) => item.haystack.includes(word)))
    .sort((a, b) => score(a) - score(b))
    .slice(0, limit);
}
