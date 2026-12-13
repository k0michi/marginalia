import { createContext, useContext, type ReactNode } from "react";
import { Link } from "react-router";
import { blockLabel, getNote, linkText, notePath, usersOf, type BlockRef } from "~/wiki";
import type { BlockKind } from "../../wiki/model.ts";

/** The slug of the note being rendered, for blocks to find themselves in the index. */
export const CurrentNote = createContext<string | undefined>(undefined);

type BlockProps = { id?: string; title?: string; number?: string; children?: ReactNode };

function Block({ kind, id, title, number, children }: BlockProps & { kind: BlockKind }) {
  const slug = useContext(CurrentNote);
  return <section id={id} className={`block block-${kind.toLowerCase()}`}>
    <p className="block-head">
      <span className="block-label">{blockLabel({ kind, number: number ? Number(number) : undefined })}</span>
      {title && <span className="block-title">{title}</span>}
    </p>
    {children}
    {slug !== undefined && id !== undefined && <BlockUses self={{ slug, id }} />}
  </section>;
}

/** Where the block is used; what it uses is already linked from its text. */
function BlockUses({ self }: { self: BlockRef }) {
  const usedBy = usersOf(self);
  if (usedBy.length === 0) return null;
  return <dl className="block-uses">
    <div><dt>使われる</dt><dd><BlockLinks from={self.slug} refs={usedBy} /></dd></div>
  </dl>;
}

function BlockLinks({ from, refs }: { from: string; refs: BlockRef[] }) {
  const note = getNote(from)!;
  return refs.map((ref, index) => <span key={`${ref.slug}#${ref.id}`}>
    {index > 0 && "、"}
    <Link to={notePath(ref.slug, ref.id)}>{linkText(note, getNote(ref.slug)!, ref.id)}</Link>
  </span>);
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
