import { useContext, useRef, useState, type ReactNode } from "react";
import { useDismiss } from "~/lib/useDismiss";
import { usagesOf } from "~/marginalia";
import { CurrentNote } from "./Block";
import { UsageLinks } from "./Usages";

/** A defined term; clicking it lists where it is referenced, as W3C specifications do. */
export function Dfn({ id, children }: { id?: string; children?: ReactNode }) {
  const slug = useContext(CurrentNote);
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);

  useDismiss(open, () => setOpen(false), anchor);

  if (slug === undefined || id === undefined) return <dfn id={id}>{children}</dfn>;
  const usages = usagesOf({ slug, id });
  const toggle = () => setOpen(!open);
  return <span className="dfn-anchor" ref={anchor}>
    <dfn id={id} role="button" tabIndex={0} aria-expanded={open} onClick={toggle}
      onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && (event.preventDefault(), toggle())}>
      {children}
    </dfn>
    {open && <span className="dfn-panel" role="group" aria-label="参照箇所">
      <span className="dfn-panel-head">参照箇所<span className="count">{usages.length}</span></span>
      {usages.length > 0
        ? <span className="dfn-panel-list"><UsageLinks from={slug} usages={usages} /></span>
        : <span className="dfn-panel-list">まだどこからも参照されていません。</span>}
    </span>}
  </span>;
}
