import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usagesOf } from "~/wiki";
import { CurrentNote } from "./Block";
import { UsageLinks } from "./Usages";

/** A defined term; clicking it lists where it is referenced, as W3C specifications do. */
export function Dfn({ id, children }: { id?: string; children?: ReactNode }) {
  const slug = useContext(CurrentNote);
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => !anchor.current?.contains(event.target as Node) && setOpen(false);
    const key = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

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
