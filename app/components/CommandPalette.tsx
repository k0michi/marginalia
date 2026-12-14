import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { search, searchItems } from "~/lib/search";
import { notes, plainText } from "~/marginalia";
import { MathText } from "./MathText";

const items = searchItems(notes, plainText);

/** Jump to any note or labelled block. Opens with ⌘K / Ctrl+K or "/". */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const listId = useId();
  const results = useMemo(() => search(items, query), [query]);

  useEffect(() => {
    const element = dialog.current!;
    if (open && !element.open) {
      setQuery("");
      setActive(0);
      element.showModal();
    }
    if (!open && element.open) element.close();
  }, [open]);

  const go = (index: number) => {
    const item = results[index];
    if (!item) return;
    onClose();
    navigate(item.to);
  };

  return <dialog ref={dialog} className="palette" onClose={onClose}
    onClick={(event) => event.target === dialog.current && onClose()}>
    <input
      className="palette-input"
      placeholder="ノート・用語・定理を検索"
      aria-label="ノート・用語・定理を検索"
      role="combobox"
      aria-expanded="true"
      aria-controls={listId}
      aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
      value={query}
      autoFocus
      onChange={(event) => {
        setQuery(event.target.value);
        setActive(0);
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") setActive((active + 1) % Math.max(results.length, 1));
        else if (event.key === "ArrowUp") setActive((active - 1 + results.length) % Math.max(results.length, 1));
        else if (event.key === "Enter") go(active);
        else return;
        event.preventDefault();
      }}
    />
    <ul id={listId} role="listbox" className="palette-results">
      {results.map((item, index) => <li
        key={item.key}
        id={`${listId}-${index}`}
        role="option"
        aria-selected={index === active}
        className={`palette-item palette-${item.kind}`}
        onMouseMove={() => setActive(index)}
        onClick={() => go(index)}
      >
        <span className="palette-title"><MathText text={item.title} /></span>
        {item.context && <span className="palette-context"><MathText text={item.context} /></span>}
      </li>)}
      {results.length === 0 && <li className="palette-empty">見つかりません</li>}
    </ul>
  </dialog>;
}

/** Opens the palette from the keyboard anywhere on the page. */
export function usePaletteShortcut(open: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && event.target.closest("input, textarea, [contenteditable]");
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);
}
