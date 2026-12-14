import type { PhrasingContent, Root } from "mdast";
import type { MdxJsxTextElement } from "mdast-util-mdx-jsx";
import { SKIP, visit } from "unist-util-visit";
import type { VFile } from "vfile";
import { analyze } from "./analyze.ts";
import type { Wiki } from "./load.ts";
import { findAnchor, linkText, notePath } from "./model.ts";
import { scan } from "./syntax.ts";

/**
 * Compiles wiki syntax in a note into components:
 * `[[…]]` and `[=term=]` become `<WikiLink to>`, `[=?term=]` becomes
 * `<UndefinedTerm>` and `[@…]` becomes `<Cite items>`.
 * Headings get ids and numbered blocks get a `number` prop.
 */
export function remarkWiki({ getWiki, slugOf }: { getWiki: () => Wiki; slugOf: (file: string) => string }) {
  return (tree: Root, file: VFile) => {
    const wiki = getWiki();
    const note = wiki.notes.get(slugOf(file.path));
    if (!note) file.fail(`Note is missing from the index: ${file.path}`);
    analyze(tree, file.path);
    const occurrences = new Map<string, number>();

    visit(tree, "text", (node, index, parent) => {
      if (!parent || index === undefined) return;
      const segments = scan(node.value);
      if (segments.every((segment) => segment.type === "text")) return;

      const replacement: PhrasingContent[] = segments.map((segment) => {
        if (segment.type === "text") return { type: "text", value: segment.value };
        if (segment.type === "cite") {
          const items = segment.items.map(({ key, locator }) => {
            const number = note.citations.indexOf(key) + 1;
            if (number === 0) file.fail(`Unknown citation key "${key}"`, node);
            const occurrence = (occurrences.get(key) ?? 0) + 1;
            occurrences.set(key, occurrence);
            return { key, locator, number, occurrence };
          });
          return element("Cite", { items: JSON.stringify(items) }, []);
        }
        if (segment.type === "term") {
          const text: PhrasingContent[] = [{ type: "text", value: segment.text ?? segment.term }];
          if (segment.wanted) return element("UndefinedTerm", {}, text);
          const found = wiki.resolveTerm(segment.term);
          if (!found) file.fail(`Undefined term "${segment.term}"`, node);
          return element("WikiLink", { to: notePath(found.slug, found.id), kind: "term" }, text);
        }
        const slug = segment.target ? wiki.resolve(segment.target) : note.slug;
        const target = slug && wiki.notes.get(slug);
        if (!target) file.fail(`Unknown note "${segment.target}"`, node);
        if (segment.anchor !== undefined && !findAnchor(target, segment.anchor)) {
          file.fail(`No anchor #${segment.anchor} in ${target.slug}`, node);
        }
        const text = segment.text ?? linkText(note, target, segment.anchor);
        return element("WikiLink", { to: notePath(target.slug, segment.anchor) }, [{ type: "text", value: text }]);
      });
      parent.children.splice(index, 1, ...replacement);
      return [SKIP, index + replacement.length];
    });

    // The reference list links back to each citation by the counts of the index.
    for (const key of new Set([...occurrences.keys(), ...Object.keys(note.citationCounts)])) {
      if (occurrences.get(key) !== note.citationCounts[key]) {
        file.fail(`Citations of "${key}" counted ${occurrences.get(key) ?? 0} times here but ${note.citationCounts[key] ?? 0} times in the index`);
      }
    }
  };
}

function element(name: string, props: Record<string, string>, children: PhrasingContent[]): MdxJsxTextElement {
  const attributes = Object.entries(props).map(([key, value]) => ({ type: "mdxJsxAttribute" as const, name: key, value }));
  return { type: "mdxJsxTextElement", name, attributes, children };
}
