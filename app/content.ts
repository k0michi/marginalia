import type { MDXContent } from "mdx/types";

// Notes are bundled eagerly so prerendered pages contain their text.
const modules = import.meta.glob<{ default: MDXContent }>("/content/notes/*.mdx", { eager: true });

export const noteContent = (slug: string) => modules[`/content/notes/${slug}.mdx`]?.default;
