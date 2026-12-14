import GithubSlugger from "github-slugger";
import type { Node, Root } from "mdast";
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
import { blockKinds, isBlockKind, type Block, type Heading, type Term } from "./model.ts";
import { scan, type CitationItem, type TermSyntax, type WikiLinkSyntax } from "./syntax.ts";

/** Markdown extensions used both for indexing and for compiling notes. */
export const markdownPlugins = [remarkFrontmatter, remarkGfm, remarkMath];

const parser = unified().use(remarkParse).use(remarkMdx).use(markdownPlugins);

export const parseNote = (source: string): Root => parser.parse(source);

type Located<T> = T & { line?: number };
/**
 * `owner` is the index in `blocks` of the numbered block the item is part of,
 * if any, and `section` the id of the heading it comes after.
 */
type Owned<T> = T & { owner?: number; section?: string };

export type Analysis = {
  frontmatter: unknown;
  headings: Heading[];
  blocks: Block[];
  links: Owned<Located<WikiLinkSyntax>>[];
  citations: Located<CitationItem>[];
  terms: Owned<Term>[];
  termRefs: Owned<Located<TermSyntax>>[];
  /** Text outside links, term references and math, for checks over the wording. */
  prose: Owned<Located<{ text: string }>>[];
  /**
   * Lean code written in ```lean fences, in order. `block` is the id of the
   * block it formalizes: the block it is in, or for a proof the block proved.
   * `line` is the line of its first line of code.
   */
  lean: { code: string; line: number; block?: string }[];
  problems: Problem[];
};

const blockId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Collects what the index needs from a parsed note. Heading ids, block
 * numbers and block ids are also written into the tree so compiled output
 * matches the index.
 *
 * Links and terms inside a numbered block belong to it; those in a proof
 * belong to the numbered block before the proof, the statement it proves.
 * A numbered block without an id gets one from its kind and number, such as
 * `example-4`, so that the blocks using it can be linked back to.
 */
export function analyze(tree: Root, file: string): Analysis {
  const analysis: Analysis = { frontmatter: {}, headings: [], blocks: [], links: [], citations: [], terms: [], termRefs: [], prose: [], lean: [], problems: [] };
  const report = (message: string, line?: number) => analysis.problems.push({ file, line, message });
  const slugger = new GithubSlugger();
  const defined = new Set<string>();
  const used: { name: string; line?: number }[] = [];
  let counter = 0;
  // The block each node belongs to, set for parents before their children.
  const ownerOf = new Map<Node, number>();
  // The kind of the innermost block each node is in, proofs included.
  const kindOf = new Map<Node, Block["kind"]>();
  // The innermost block each node is in.
  const blockOf = new Map<Node, Block>();
  let statement: number | undefined;
  let section: string | undefined;

  visit(tree, (node, _index, parent) => {
    const line = node.position?.start.line;
    const owner = parent && ownerOf.get(parent);
    if (owner !== undefined) ownerOf.set(node, owner);
    const kind = parent && kindOf.get(parent);
    if (kind !== undefined) kindOf.set(node, kind);
    const inBlock = parent && blockOf.get(parent);
    if (inBlock !== undefined) blockOf.set(node, inBlock);
    switch (node.type) {
      case "code": {
        if (node.lang !== "lean") break;
        const target = inBlock?.kind === "Proof" ? inBlock.proves : inBlock?.id;
        if (inBlock && (target === undefined || (inBlock.kind !== "Proof" && inBlock.generated))) {
          report("Lean code in a block formalizes it, so the block needs an id", line);
          break;
        }
        analysis.lean.push({ code: node.value, line: (line ?? 0) + 1, block: target });
        break;
      }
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
        section = id;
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
        if (node.name === "dfn") {
          analysis.terms.push({ ...readTerm(node, slugger, report), owner });
          break;
        }
        if (!node.name || !/^[A-Z]/.test(node.name)) break;
        if (!isBlockKind(node.name)) {
          used.push({ name: node.name, line });
          break;
        }
        const block = readBlock(node, node.name, report);
        kindOf.set(node, block.kind);
        blockOf.set(node, block);
        if (needsId.has(block.kind) && block.id === undefined) report(`<${block.kind}> needs an id`, line);
        if (blockKinds[block.kind].numbered) {
          block.number = ++counter;
          node.attributes.push({ type: "mdxJsxAttribute", name: "number", value: String(block.number) });
          if (block.id === undefined) {
            block.id = `${block.kind.toLowerCase()}-${block.number}`;
            block.generated = true;
            node.attributes.push({ type: "mdxJsxAttribute", name: "id", value: block.id });
          }
          statement = analysis.blocks.length;
          ownerOf.set(node, statement);
        } else {
          const proved = provedBy(block, statement, analysis.blocks, report);
          if (proved !== undefined) {
            ownerOf.set(node, proved);
            block.proves = analysis.blocks[proved].id;
            node.attributes.push({ type: "mdxJsxAttribute", name: "proves", value: block.proves! });
          }
          // A proof in Lean is the Lean code; its explanation goes in comments, which are checked along with it.
          const children = node.children as Node[];
          const isLean = (child: Node) => child.type === "code" && (child as { lang?: string }).lang === "lean";
          if (children.some(isLean) && !children.every(isLean)) {
            report("A <Proof> with Lean code holds only Lean code: explain the steps in Lean comments", line);
          }
        }
        analysis.blocks.push(block);
        break;
      }
      case "text":
        try {
          for (const segment of scan(node.value)) {
            if (segment.type === "link") analysis.links.push({ ...segment, line, owner, section });
            if (segment.type === "cite") analysis.citations.push(...segment.items.map((item) => ({ ...item, line })));
            if (segment.type === "term") analysis.termRefs.push({ ...segment, line, owner, section });
            if (segment.type === "text") {
              analysis.prose.push({ text: segment.value, line, owner, section });
              checkProse(segment.value, kind, (message) => report(message, line));
            }
          }
        } catch (error) {
          report((error as Error).message, line);
        }
        break;
    }
  });

  // Imports are hoisted in MDX, so names are checked only after the whole note is read.
  for (const { name, line } of used) if (!defined.has(name)) report(`Unknown component <${name}>`, line);

  const anchors = [
    ...analysis.headings.map(({ id }) => id),
    ...analysis.blocks.flatMap(({ id }) => id ?? []),
    ...analysis.terms.map(({ id }) => id),
  ];
  for (const anchor of new Set(anchors.filter((id, index) => anchors.indexOf(id) !== index))) {
    report(`Duplicate anchor #${anchor}`);
  }
  return analysis;
}

/**
 * `<dfn>term</dfn>` defines a term; `lt="a|b"` adds other names to reference it by.
 * It becomes `<Dfn id>`.
 * The element gets an id (`dfn-` and the term unless given) to link to.
 */
function readTerm(
  node: MdxJsxFlowElement | MdxJsxTextElement,
  slugger: GithubSlugger,
  report: (message: string, line?: number) => void,
): Term {
  const line = node.position?.start.line;
  const text = toString(node).trim();
  let id: string | undefined;
  const names = [text];
  for (const attribute of node.attributes) {
    if (attribute.type !== "mdxJsxAttribute" || typeof attribute.value !== "string") {
      report("<dfn> attributes must be plain strings", line);
    } else if (attribute.name === "id") {
      id = attribute.value;
    } else if (attribute.name === "lt") {
      names.push(...attribute.value.split("|").map((name) => name.trim()).filter(Boolean));
    } else {
      report(`Unknown attribute "${attribute.name}" on <dfn>`, line);
    }
  }
  if (!text) report("<dfn> must contain the term it defines", line);
  id ??= `dfn-${slugger.slug(text)}`;
  node.attributes = [{ type: "mdxJsxAttribute", name: "id", value: id }];
  // Rendered by the Dfn component, which lists where the term is referenced.
  node.name = "Dfn";
  return { id, text, names, line };
}

const han = /\p{Script=Han}/u;

// 定理 2, 補題 A: a block named by its number rather than linked. A paper's
// own numbering is written 論文の定理 B.
const numberedReference = /(定義|定理|命題|補題|系|予想|例|注意)\s*([0-9]+|[A-Z])(?![A-Za-z0-9])/g;

// Wording that introduces a name or notation.
const defining = /と(書く|書き[、，,]|呼ぶ|呼び|呼ばれる|定める|定め[、，,]|定義する|定義し)/;

// Where new names may be introduced: definitions, and proofs and examples
// for notation used only there.
const mayDefine = new Set<string>(["Definition", "Proof", "Example"]);

/**
 * Checks wording that hides a dependency from the index: a block named by
 * its number instead of a link, and a definition outside a Definition.
 */
function checkProse(text: string, kind: Block["kind"] | undefined, report: (message: string) => void) {
  for (const match of text.matchAll(numberedReference)) {
    const before = text.slice(0, match.index);
    if (han.test(before.at(-1) ?? "") || before.endsWith("論文の")) continue;
    report(`「${match[0]}」 names a block by its number: link it with [[#id|${match[0]}]], or write 論文の${match[0]} for a paper's own numbering`);
  }
  const definition = defining.exec(text);
  if (definition && !(kind && mayDefine.has(kind))) {
    report(`「…${definition[0]}」 defines something outside a <Definition>: put it in one with <dfn>, or in the proof or example that uses it`);
  }
}

// Definitions and statements are what progress is kept for, so they are always named.
const needsId = new Set<string>(["Definition", "Theorem", "Proposition", "Lemma", "Corollary", "Conjecture"]);

const provable = new Set<string>(["Theorem", "Proposition", "Lemma", "Corollary"]);

/**
 * The index of the block a proof proves: the one named by `of`, which must
 * come before it, or else the statement right before it, which must be a
 * theorem, proposition, lemma or corollary.
 */
function provedBy(proof: Block, statement: number | undefined, blocks: Block[], report: (message: string, line?: number) => void) {
  if (proof.of !== undefined) {
    const index = blocks.findIndex((block) => block.id === proof.of && !block.generated && block.number !== undefined);
    if (index === -1) report(`<Proof of="${proof.of}"> must come after the block with that id`, proof.line);
    return index === -1 ? undefined : index;
  }
  if (statement === undefined || !provable.has(blocks[statement].kind)) {
    report('<Proof> must follow a theorem, proposition, lemma or corollary; otherwise name the block with of="id"', proof.line);
    return undefined;
  }
  return statement;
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
    } else if (name === "of" && kind === "Proof") {
      block.of = value;
    } else {
      report(`Unknown attribute "${name}" on <${kind}>`, line);
    }
  }
  return block;
}
