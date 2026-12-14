import { createContext, useContext, type ReactNode } from "react";
import { blockLabel, blockUsages, getNote, linkText, referencesFrom, type BlockRef } from "~/marginalia";
import { MarkButton } from "./MarkButton";
import { TargetLinks, UsageLinks } from "./Usages";
import type { BlockKind } from "../../marginalia/model.ts";
import { MathText } from "./MathText";
import { leanTokens } from "~/lib/leanSource";

/** The slug of the note being rendered, for blocks to find themselves in the index. */
export const CurrentNote = createContext<string | undefined>(undefined);

type BlockProps = { id?: string; title?: string; number?: string; children?: ReactNode };

function Block({ kind, id, title, number, children }: BlockProps & { kind: BlockKind }) {
  const slug = useContext(CurrentNote);
  // Only ids written in the note are permanent, so only those blocks can be marked.
  const markable = slug !== undefined && id !== undefined
    && getNote(slug)?.blocks.some((block) => block.id === id && block.number !== undefined && !block.generated);
  return <section id={id} className={`block block-${kind.toLowerCase()}`}>
    <p className="block-head">
      <span className="block-label">{blockLabel({ kind, number: number ? Number(number) : undefined })}</span>
      {title && <span className="block-title"><MathText text={title} /></span>}
      {markable && <MarkButton id={id} />}
    </p>
    {children}
    {slug !== undefined && id !== undefined && <BlockUses self={{ slug, id }} />}
  </section>;
}

/** Lean code from a note, with its comments set apart. */
export function LeanCode({ source }: { source: string }) {
  return <pre className="lean-code"><code>{leanTokens(source).map(({ type, text }, index) =>
    type === "comment" ? <span key={index} className="lean-comment">{text}</span> : text)}</code></pre>;
}

/**
 * What the block (with its proof) refers to, and where the block and each
 * term it defines are referenced; both closed until opened.
 */
function BlockUses({ self }: { self: BlockRef }) {
  const uses = referencesFrom(self);
  const groups = blockUsages(self);
  const total = groups.reduce((sum, { usages }) => sum + usages.length, 0);
  if (uses.length === 0 && total === 0) return null;
  // Group by target only when something other than the block itself is referenced.
  const grouped = groups.length > 1 || groups[0]?.target.id !== self.id;
  return <div className="block-uses">
    {uses.length > 0 && <details>
      <summary>使う<span className="count">{uses.length}</span></summary>
      <p><TargetLinks from={self.slug} refs={uses} /></p>
    </details>}
    {total > 0 && <details>
      <summary>使われる<span className="count">{total}</span></summary>
      {grouped
        ? <dl>{groups.map(({ target, usages }) => <div key={target.id}>
          <dt><MathText text={linkText(getNote(self.slug)!, getNote(self.slug)!, target.id)} /></dt>
          <dd><UsageLinks from={self.slug} usages={usages} /></dd>
        </div>)}</dl>
        : <p><UsageLinks from={self.slug} usages={groups[0].usages} /></p>}
    </details>}
  </div>;
}

const block = (kind: BlockKind) => (props: BlockProps) => <Block kind={kind} {...props} />;

export const blocks = {
  Definition: block("Definition"),
  Theorem: block("Theorem"),
  Proposition: block("Proposition"),
  Lemma: block("Lemma"),
  Corollary: block("Corollary"),
  Conjecture: block("Conjecture"),
  Example: block("Example"),
  Remark: block("Remark"),
  Proof: block("Proof"),
} satisfies Record<BlockKind, unknown>;
