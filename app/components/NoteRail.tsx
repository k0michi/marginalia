import { useEffect, useState } from "react";
import { Link } from "react-router";
import { blockLabel, isNamed, notePath, type Note } from "~/marginalia";
import { MathText } from "./MathText";

type OutlineItem = { id: string; text: string; depth: number; kind?: string };

/** Headings and linkable blocks in the order they appear. */
function outline(note: Note): OutlineItem[] {
  return [
    ...note.headings.filter(({ depth }) => depth <= 3).map(({ id, text, depth, line }) => ({ id, text, depth, line })),
    ...note.blocks.filter(isNamed).map((block) => ({
      id: block.id!,
      text: block.title ? `${blockLabel(block)} ${block.title}` : blockLabel(block),
      depth: 4,
      kind: block.kind.toLowerCase(),
      line: block.line,
    })),
  ].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
}

/** The id of the last outline item scrolled past the top of the page. */
function useActiveId(ids: string[]) {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const update = () => {
      let current: string | undefined;
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top < 120) current = id;
      }
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [ids.join(" ")]);
  return active;
}

export function NoteRail({ note, children, chain, usedBy, linkedFrom }: {
  note: Note;
  children: Note[];
  chain: Note[];
  usedBy: Note[];
  linkedFrom: Note[];
}) {
  const items = outline(note);
  const active = useActiveId(items.map(({ id }) => id));

  return <aside className="rail" aria-label="このノートについて">
    {items.length > 0 && <nav className="rail-section" aria-labelledby="rail-outline">
      <h2 id="rail-outline">目次</h2>
      <ol className="outline">
        {items.map(({ id, text, depth, kind }) => <li key={id} className={`outline-depth-${depth}${kind ? ` outline-${kind}` : ""}`}>
          <a href={`#${id}`} aria-current={id === active ? "location" : undefined}><MathText text={text} /></a>
        </li>)}
      </ol>
    </nav>}
    {children.length > 0 && <RailNotes title="下位ノート" notes={children} />}
    {chain.length > 0 && <RailNotes title="前提（読む順）" notes={chain} emphasise={note.requires} />}
    {usedBy.length > 0 && <RailNotes title="これを前提とするノート" notes={usedBy} />}
    {linkedFrom.length > 0 && <RailNotes title="リンク元" notes={linkedFrom} />}
  </aside>;
}

function RailNotes({ title, notes, emphasise = [] }: { title: string; notes: Note[]; emphasise?: string[] }) {
  return <section className="rail-section">
    <h2>{title}</h2>
    <ul className="rail-notes">
      {notes.map((note) => <li key={note.slug}>
        <Link to={notePath(note.slug)} className={emphasise.includes(note.slug) ? "direct" : undefined}><MathText text={note.title} /></Link>
      </li>)}
    </ul>
  </section>;
}
