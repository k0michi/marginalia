import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { notePath, notes, plainText, type Note } from "~/marginalia";
import { pageTitle } from "~/site";
import { MathText } from "~/components/MathText";

export const meta = () => [{ title: pageTitle() }];

const tags = [...new Set(notes.flatMap((note) => note.tags))].sort((a, b) => a.localeCompare(b, "ja"));
const normalize = (text: string) => text.normalize("NFKC").toLowerCase();

const matches = (note: Note, query: string) =>
  [note.title, plainText(note.title), note.slug, ...note.aliases, ...note.tags].some((text) => normalize(text).includes(query));

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  // Pages are prerendered without query parameters, so the tag is read after hydration.
  const [tag, setTag] = useState<string | null>(null);
  useEffect(() => setTag(searchParams.get("tag")), [searchParams]);

  const selectTag = (next: string | null) => setSearchParams(next ? { tag: next } : {}, { replace: true });
  const visible = notes.filter((note) =>
    (!tag || note.tags.includes(tag)) && (!query || matches(note, normalize(query.trim()))));

  return <div className="page">
    <h1>索引</h1>
    <input
      type="search"
      className="search"
      placeholder="タイトル・別名・タグで絞り込む"
      aria-label="ノートを絞り込む"
      value={query}
      onChange={(event) => setQuery(event.target.value)}
    />
    {tags.length > 0 && <p className="tag-filter">
      {tags.map((name) => <button key={name} type="button" aria-pressed={tag === name}
        onClick={() => selectTag(tag === name ? null : name)}>#{name}</button>)}
    </p>}
    <p className="count">{visible.length} / {notes.length} ノート</p>
    <ul className="index">
      {visible.map((note) => <li key={note.slug}>
        <Link to={notePath(note.slug)}><MathText text={note.title} /></Link>
        {note.aliases.length > 0 && <span className="aliases">{note.aliases.join("、")}</span>}
      </li>)}
    </ul>
  </div>;
}
