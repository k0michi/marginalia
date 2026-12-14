import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router";
import { ancestors, childrenOf, notePath, notes, plainText, type Note } from "~/marginalia";
import { MathText } from "./MathText";

const normalize = (text: string) => text.normalize("NFKC").toLowerCase();
const matches = (note: Note, query: string) =>
  [note.title, plainText(note.title), note.slug, ...note.aliases].some((text) => normalize(text).includes(query));

/** The slug of the note shown at a path, if any. */
const slugAt = (pathname: string) =>
  pathname.startsWith("/notes/") ? decodeURIComponent(pathname.slice("/notes/".length)).replace(/\/+$/, "") : undefined;

export function Sidebar() {
  const [filter, setFilter] = useState("");
  const query = normalize(filter.trim());
  const current = slugAt(useLocation().pathname);

  // The branch holding the current note opens; branches opened by hand stay open.
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!current) return;
    setExpanded((open) => new Set([...open, current, ...ancestors(current).map(({ slug }) => slug)]));
  }, [current]);
  const toggle = (slug: string) => setExpanded((open) => {
    const next = new Set(open);
    if (!next.delete(slug)) next.add(slug);
    return next;
  });

  // Same sections as the rail on the other side of the text.
  return <>
    <nav className="rail-section" aria-labelledby="side-pages">
      <h2 id="side-pages">ページ</h2>
      <ul className="rail-notes">
        <li><NavLink to="/" end>索引</NavLink></li>
        <li><NavLink to="/terms">用語</NavLink></li>
        <li><NavLink to="/graph">依存グラフ</NavLink></li>
        <li><NavLink to="/marks">評価履歴</NavLink></li>
        <li><NavLink to="/about">このサイトについて</NavLink></li>
      </ul>
    </nav>
    <nav className="rail-section" aria-labelledby="side-notes">
      <h2 id="side-notes">ノート</h2>
      <input
        type="search"
        className="sidebar-filter"
        placeholder="絞り込む"
        aria-label="ノートを絞り込む"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      {query
        ? <ul className="tree">{notes.filter((note) => matches(note, query)).map((note) => <li key={note.slug}>
          <div className="tree-row"><NavLink to={notePath(note.slug)}><MathText text={note.title} /></NavLink></div>
        </li>)}</ul>
        : <Tree parent={undefined} expanded={expanded} toggle={toggle} />}
    </nav>
  </>;
}

function Tree({ parent, expanded, toggle }: { parent?: string; expanded: Set<string>; toggle: (slug: string) => void }) {
  const items = childrenOf(parent);
  if (items.length === 0) return null;
  return <ul className="tree">
    {items.map((note) => {
      const hasChildren = childrenOf(note.slug).length > 0;
      const open = expanded.has(note.slug);
      return <li key={note.slug}>
        <div className="tree-row">
          {hasChildren
            ? <button type="button" className="tree-toggle" aria-expanded={open}
              aria-label={`${plainText(note.title)}を${open ? "閉じる" : "開く"}`} onClick={() => toggle(note.slug)}>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1.5L7 5L3 8.5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
            </button>
            : <span className="tree-toggle" aria-hidden="true" />}
          <NavLink to={notePath(note.slug)} end><MathText text={note.title} /></NavLink>
        </div>
        {hasChildren && open && <Tree parent={note.slug} expanded={expanded} toggle={toggle} />}
      </li>;
    })}
  </ul>;
}
