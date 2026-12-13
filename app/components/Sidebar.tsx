import { useState } from "react";
import { NavLink } from "react-router";
import { notePath, notes, type Note } from "~/wiki";

const untagged = "未分類";
const normalize = (text: string) => text.normalize("NFKC").toLowerCase();

// A note appears under each of its tags, like a category in a wiki.
const groups = (() => {
  const byTag = new Map<string, Note[]>();
  for (const note of notes) {
    for (const tag of note.tags.length ? note.tags : [untagged]) {
      byTag.set(tag, [...(byTag.get(tag) ?? []), note]);
    }
  }
  return [...byTag].sort(([a], [b]) => (a === untagged ? 1 : b === untagged ? -1 : a.localeCompare(b, "ja")));
})();

const matches = (note: Note, query: string) =>
  [note.title, note.slug, ...note.aliases].some((text) => normalize(text).includes(query));

export function Sidebar() {
  const [filter, setFilter] = useState("");
  const query = normalize(filter.trim());

  return <nav className="sidebar-nav" aria-label="ノート">
    <ul className="sidebar-links">
      <li><NavLink to="/" end>索引</NavLink></li>
      <li><NavLink to="/graph">依存グラフ</NavLink></li>
    </ul>
    <input
      type="search"
      className="sidebar-filter"
      placeholder="ノートを絞り込む"
      aria-label="ノートを絞り込む"
      value={filter}
      onChange={(event) => setFilter(event.target.value)}
    />
    {query
      ? <NoteList notes={notes.filter((note) => matches(note, query))} />
      : groups.map(([tag, members]) => <details key={tag} open className="sidebar-group">
        <summary>{tag}<span className="count">{members.length}</span></summary>
        <NoteList notes={members} />
      </details>)}
  </nav>;
}

function NoteList({ notes }: { notes: Note[] }) {
  if (notes.length === 0) return <p className="sidebar-empty">該当なし</p>;
  return <ul className="sidebar-notes">
    {notes.map((note) => <li key={note.slug}><NavLink to={notePath(note.slug)}>{note.title}</NavLink></li>)}
  </ul>;
}
