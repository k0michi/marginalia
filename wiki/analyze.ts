import GithubSlugger from "github-slugger";
import type { Root } from "mdast";
import type { MdxJsxAttribute, MdxJsxFlowElement, MdxJsxTextElement } from "mdast-util-mdx-jsx";
import type {} from "mdast-util-to-hast";
import { toString } from "mdast-util-to-string";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { parse as parseYaml } from "yaml";
import type { Problem } from "./errors.ts";
import { blockKinds, isBlockKind, type Block, type Heading } from "./model.ts";
import { scan, type CitationItem, type WikiLinkSyntax } from "./syntax.ts";

/** Markdown extensions used both for indexing and for compiling notes. */
export const markdownPlugins = [remarkFrontmatter, remarkGfm, remarkMath];

const parser = unified().use(remarkParse).use(remarkMdx).use(markdownPlugins);

export const parseNote = (source: string): Root => parser.parse(source);

type Located<T> = T & { line?: number };

export type Analysis = {
  frontmatter: unknown;
  headings: Heading[];
  blocks: Block[];
  links: Located<WikiLinkSyntax>[];
  citations: Located<CitationItem>[];
  problems: Problem[];
};

const blockId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Collects what the index needs from a parsed note. Heading ids and block
 * numbers are also written into the tree so compiled output matches the index.
 */
export function analyze(tree: Root, file: string): Analysis {
  const analysis: Analysis = { frontmatter: {}, headings: [], blocks: [], links: [], citations: [], problems: [] };
  const report = (message: string, line?: number) => analysis.problems.push({ file, line, message });
  const slugger = new GithubSlugger();
  const defined = new Set<string>();
  const used: { name: string; line?: number }[] = [];
  let counter = 0;

  visit(tree, (node) => {
    const line = node.position?.start.line;
    switch (node.type) {
      case "yaml":
        try {
          analysis.frontmatter = parseYaml(node.value) ?? {};
        } catch (error) {
          report(`Invalid frontmatter: ${(error as Error).message}`, line);
        }
        break;
      case "heading": {
        const text = toString(node);
        const id = slugger.slug(text);
        node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id } };
        analysis.headings.push({ id, depth: node.depth, text, line });
        break;
      }
      case "mdxjsEsm":
        for (const statement of node.data?.estree?.body ?? []) {
          if (statement.type === "ImportDeclaration") {
            for (const specifier of statement.specifiers) defined.add(specifier.local.name);
          }
          if (statement.type === "ExportNamedDeclaration" && statement.declaration?.type === "VariableDeclaration") {
            for (const { id } of statement.declaration.declarations) if (id.type === "Identifier") defined.add(id.name);
          }
        }
        break;
      case "mdxJsxFlowElement":
      case "mdxJsxTextElement": {
        if (!node.name || !/^[A-Z]/.test(node.name)) break;
        if (!isBlockKind(node.name)) {
          used.push({ name: node.name, line });
          break;
        }
        const block = readBlock(node, node.name, report);
        if (blockKinds[block.kind].numbered) {
          block.number = ++counter;
          node.attributes.push({ type: "mdxJsxAttribute", name: "number", value: String(block.number) });
        }
        analysis.blocks.push(block);
        break;
      }
      case "text":
        try {
          for (const segment of scan(node.value)) {
            if (segment.type === "link") analysis.links.push({ ...segment, line });
            if (segment.type === "cite") analysis.citations.push(...segment.items.map((item) => ({ ...item, line })));
          }
        } catch (error) {
          report((error as Error).message, line);
        }
        break;
    }
  });

  // Imports are hoisted in MDX, so names are checked only after the whole note is read.
  for (const { name, line } of used) if (!defined.has(name)) report(`Unknown component <${name}>`, line);

  const anchors = [...analysis.headings.map(({ id }) => id), ...analysis.blocks.flatMap(({ id }) => id ?? [])];
  for (const anchor of new Set(anchors.filter((id, index) => anchors.indexOf(id) !== index))) {
    report(`Duplicate anchor #${anchor}`);
  }
  return analysis;
}

function readBlock(
  node: MdxJsxFlowElement | MdxJsxTextElement,
  kind: Block["kind"],
  report: (message: string, line?: number) => void,
): Block {
  const line = node.position?.start.line;
  const block: Block = { kind, line };
  for (const attribute of node.attributes) {
    if (attribute.type !== "mdxJsxAttribute" || typeof attribute.value !== "string") {
      report(`<${kind}> attributes must be plain strings`, line);
      continue;
    }
    const { name, value } = attribute as MdxJsxAttribute & { value: string };
    if (name === "id") {
      if (!blockId.test(value)) report(`Block id "${value}" must be lowercase kebab-case`, line);
      block.id = value;
    } else if (name === "title") {
      block.title = value;
    } else {
      report(`Unknown attribute "${name}" on <${kind}>`, line);
    }
  }
  return block;
}
