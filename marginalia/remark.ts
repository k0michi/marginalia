import type { PhrasingContent, Root } from "mdast";
import type { MdxJsxTextElement } from "mdast-util-mdx-jsx";
import { SKIP, visit } from "unist-util-visit";
import type { VFile } from "vfile";
import { analyze } from "./analyze.ts";
import type { Marginalia } from "./load.ts";
import { findAnchor, linkText, notePath, splitMath } from "./model.ts";
import { scan } from "./syntax.ts";

/**
 * Compiles Marginalia syntax in a note into components:
 * `[[…]]` and `[=term=]` become `<NoteLink to>`, `[=?term=]` becomes
 * `<UndefinedTerm>` and `[@…]` becomes `<Cite items>`.
 * Headings get ids and numbered blocks get a `number` prop.
 */
export function remarkMarginalia({ getMarginalia, slugOf }: { getMarginalia: () => Marginalia; slugOf: (file: string) => string }) {
  return (tree: Root, file: VFile) => {
    const marginalia = getMarginalia();
    const note = marginalia.notes.get(slugOf(file.path));
    if (!note) file.fail(`Note is missing from the index: ${file.path}`);
    analyze(tree, file.path);
    const occurrences = new Map<string, number>();

    // Lean code is shown by <LeanCode>, which sets its comments apart.
    visit(tree, "code", (node, index, parent) => {
      if (node.lang !== "lean" || !parent || index === undefined) return;
      const flow = { type: "mdxJsxFlowElement", name: "LeanCode", attributes: [{ type: "mdxJsxAttribute", name: "source", value: node.value }], children: [] };
      parent.children.splice(index, 1, flow as unknown as typeof node);
    });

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
          const found = marginalia.resolveTerm(segment.term);
          if (!found) file.fail(`Undefined term "${segment.term}"`, node);
          return element("NoteLink", { to: notePath(found.slug, found.id), kind: "term" }, text);
        }
        const slug = segment.target ? marginalia.resolve(segment.target) : note.slug;
        const target = slug && marginalia.notes.get(slug);
        if (!target) file.fail(`Unknown note "${segment.target}"`, node);
        if (segment.anchor !== undefined && !findAnchor(target, segment.anchor)) {
          file.fail(`No anchor #${segment.anchor} in ${target.slug}`, node);
        }
        const children: PhrasingContent[] = segment.text !== undefined
          ? [{ type: "text", value: segment.text }]
          : withMath(linkText(note, target, segment.anchor));
        return element("NoteLink", { to: notePath(target.slug, segment.anchor) }, children);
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

/**
 * Default link text, which repeats titles, with their inline math as the
 * nodes remark-math makes, so that rehype-katex typesets it.
 */
function withMath(text: string): PhrasingContent[] {
  return (splitMath(text) ?? [{ type: "text", value: text }]).map(({ type, value }) => type === "text"
    ? { type: "text", value }
    : {
      type: "inlineMath",
      value,
      data: { hName: "code", hProperties: { className: ["language-math", "math-inline"] }, hChildren: [{ type: "text", value }] },
    } as unknown as PhrasingContent);
}

function element(name: string, props: Record<string, string>, children: PhrasingContent[]): MdxJsxTextElement {
  const attributes = Object.entries(props).map(([key, value]) => ({ type: "mdxJsxAttribute" as const, name: key, value }));
  return { type: "mdxJsxTextElement", name, attributes, children };
}
