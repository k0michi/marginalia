import type { MDXContent } from "mdx/types";

// Notes are bundled eagerly so prerendered pages contain their text.
const modules = import.meta.glob<{ default: MDXContent }>("/content/notes/**/*.mdx", { eager: true });

// Same rule as the index: `a/index.mdx` is the note `a`.
const bySlug = new Map(Object.entries(modules).map(([file, module]) => [
  file.slice("/content/notes/".length, -".mdx".length).replace(/(^|\/)index$/, ""),
  { content: module.default, file: file.slice(1) },
]));

export const noteContent = (slug: string) => bySlug.get(slug)?.content;

/** The note's file relative to the repository root, such as `content/notes/a/index.mdx`. */
export const noteFile = (slug: string) => bySlug.get(slug)?.file;
