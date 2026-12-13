import type { ReactNode } from "react";
import { blockLabel } from "~/wiki";
import type { BlockKind } from "../../wiki/model.ts";

type BlockProps = { id?: string; title?: string; number?: string; children?: ReactNode };

function Block({ kind, id, title, number, children }: BlockProps & { kind: BlockKind }) {
  return <section id={id} className={`block block-${kind.toLowerCase()}`}>
    <p className="block-head">
      <span className="block-label">{blockLabel({ kind, number: number ? Number(number) : undefined })}</span>
      {title && <span className="block-title">（{title}）</span>}
    </p>
    {children}
  </section>;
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
