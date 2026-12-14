/** Data model shared by the build-time index and the client. */

export const blockKinds = {
  Definition: { label: "定義", numbered: true },
  Theorem: { label: "定理", numbered: true },
  Proposition: { label: "命題", numbered: true },
  Lemma: { label: "補題", numbered: true },
  Corollary: { label: "系", numbered: true },
  Conjecture: { label: "予想", numbered: true },
  Example: { label: "例", numbered: true },
  Remark: { label: "注意", numbered: true },
  Proof: { label: "証明", numbered: false },
} as const;

export type BlockKind = keyof typeof blockKinds;

export const isBlockKind = (name: string): name is BlockKind => Object.hasOwn(blockKinds, name);

/** A block, term or heading in a note, as a link target. */
export type BlockRef = { slug: string; id: string };

/**
 * A link or term reference to a block or a term. `from` is the id of the
 * numbered block it is part of (a proof counts as part of its statement);
 * outside blocks, `section` is the heading it comes after.
 */
export type Use = { to: BlockRef; from?: string; section?: string };

/**
 * `line` is where the item starts in the note, so headings and blocks can be listed in order.
 * Every numbered block has an id; `generated` marks one made from its kind
 * and number, which changes as blocks are added and so cannot be linked to.
 * `uses` are the blocks it and its proof link to or take terms from (the
 * note's `uses` counted per block), and those its Lean code uses. `of` is the block a proof proves, if named.
 */
export type Block = {
  kind: BlockKind;
  id?: string;
  generated?: true;
  number?: number;
  title?: string;
  of?: string;
  /** For a proof, the id of the block it proves, named by `of` or right before it. */
  proves?: string;
  line?: number;
  uses?: BlockRef[];
};

/** Blocks worth listing in outlines and search: those with an id or a title of their own. */
export const isNamed = (block: Block) => block.id !== undefined && (!block.generated || block.title !== undefined);
export type Heading = { id: string; depth: number; text: string; line?: number };
/**
 * A term defined with <dfn>; `names` are every form it can be referenced by.
 * `block` is the id of the block that defines it, if any.
 */
export type Term = { id: string; text: string; names: string[]; line?: number; block?: string };

export type Reference = {
  author: string;
  title: string;
  year: number;
  venue?: string;
  url?: string;
  doi?: string;
  arxiv?: string;
};

export type NoteMeta = {
  title: string;
  aliases: string[];
  tags: string[];
  /** Slugs of notes that should be understood first. */
  requires: string[];
  /** Bibliography key of the paper this note reads, if it is a paper note. */
  paper?: string;
};

export type Note = NoteMeta & {
  /** Path-like: `number-theory/radical` lives under `number-theory`. */
  slug: string;
  parent?: string;
  headings: Heading[];
  blocks: Block[];
  /** Slugs of other notes this note links to. */
  links: string[];
  /** Bibliography keys in citation order. */
  citations: string[];
  /** How often the text cites each key; a key cited only as the note's paper is missing. */
  citationCounts: Record<string, number>;
  terms: Term[];
  /** Terms referenced with [=?term=] because nothing defines them yet. */
  wanted: string[];
  /** Every reference to a block or a term, in reading order, repeated as often as it is written. */
  uses: Use[];
};

/** Inline math typeset at build time: KaTeX markup, and plain text for places without markup. */
export type Typeset = { html: string; plain: string };

/** A Lean declaration that formalizes a block, as `lean/` exports it. */
export type LeanDeclaration = {
  name: string;
  kind: string;
  statement: string;
  /** The blocks whose declarations its statement or proof mentions, through helpers in the notes. */
  uses: string[];
  axioms: string[];
};

export type MarginaliaIndex = {
  notes: Note[];
  /** Every inline math in a note or block title, by its TeX. */
  math: Record<string, Typeset>;
  bibliography: Record<string, Reference>;
  /** Block ids that were renamed or retired, so stored progress can follow them. */
  ids: { renamed: Record<string, string>; retired: string[] };
};

/**
 * Splits a title into text and the TeX of its inline math, written `$…$`.
 * Undefined when a `$` is not closed.
 */
export type MathSegment = { type: "text" | "math"; value: string };

export function splitMath(text: string): MathSegment[] | undefined {
  const parts = text.split("$");
  if (parts.length % 2 === 0) return undefined;
  return parts.flatMap((value, index): MathSegment[] => {
    if (index % 2 === 1) return [{ type: "math", value }];
    return value ? [{ type: "text", value }] : [];
  });
}

/** The anchor of the `occurrence`-th citation of `key` in a note, counted from 1 in reading order. */
export const citationAnchor = (key: string, occurrence: number) => `cite-${key}-${occurrence}`;

export const notePath = (slug: string, anchor?: string) =>
  `/notes/${slug}${anchor ? `#${anchor}` : ""}`;

export function blockLabel(block: Block) {
  const { label } = blockKinds[block.kind];
  return block.number === undefined ? label : `${label} ${block.number}`;
}

export function findAnchor(note: Note, anchor: string) {
  const block = note.blocks.find((entry) => entry.id === anchor);
  if (block) return { type: "block" as const, block };
  const heading = note.headings.find((entry) => entry.id === anchor);
  if (heading) return { type: "heading" as const, heading };
  const term = note.terms.find((entry) => entry.id === anchor);
  if (term) return { type: "term" as const, term };
  return undefined;
}

/** Default text for a link from one note to another note or to an anchor in it. */
export function linkText(from: Note, to: Note, anchor?: string) {
  const found = anchor === undefined ? undefined : findAnchor(to, anchor);
  if (!found) return to.title;
  const local = from.slug === to.slug;
  if (found.type === "heading") return local ? found.heading.text : `${to.title} § ${found.heading.text}`;
  if (found.type === "term") return found.term.text;
  const label = blockLabel(found.block);
  return local ? label : `${label}（${found.block.title ?? to.title}）`;
}

/** The id an old id ends up as after every rename, or undefined for a cycle. */
export function follow(ledger: { renamed: Record<string, string> }, id: string): string | undefined {
  const seen = new Set<string>();
  while (Object.hasOwn(ledger.renamed, id)) {
    if (seen.has(id)) return undefined;
    seen.add(id);
    id = ledger.renamed[id];
  }
  return id;
}
