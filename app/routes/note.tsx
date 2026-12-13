import { useEffect } from "react";
import { data, Link, useLocation } from "react-router";
import { NoteLinks } from "~/components/NoteLinks";
import { mdxComponents } from "~/components/mdx";
import { References, ReferenceText } from "~/components/References";
import { noteContent } from "~/content";
import { backlinks, bibliography, dependents, getNote, notePath, prerequisites } from "~/wiki";
import type { Route } from "./+types/note";

export const meta = ({ params }: Route.MetaArgs) => [{ title: `${getNote(params.slug)?.title ?? "見つかりません"} | 数学 Wiki` }];

export default function NotePage({ params }: Route.ComponentProps) {
  useHashTarget();
  const note = getNote(params.slug);
  const Content = noteContent(params.slug);
  if (!note || !Content) throw data("ノートが見つかりません", { status: 404 });

  const chain = prerequisites(note.slug);
  const usedBy = dependents(note.slug);
  const linkedFrom = backlinks(note.slug).filter((entry) => !usedBy.includes(entry));
  const toc = note.headings.filter(({ depth }) => depth <= 3);

  return <article className="note">
    <header>
      <h1>{note.title}</h1>
      {note.aliases.length > 0 && <p className="note-meta">別名：{note.aliases.join("、")}</p>}
      {note.tags.length > 0 && <p className="note-meta tags">
        {note.tags.map((tag) => <Link key={tag} to={`/?tag=${encodeURIComponent(tag)}`}>#{tag}</Link>)}
      </p>}
      {note.paper && <p className="note-meta">論文：<ReferenceText reference={bibliography[note.paper]} /></p>}
    </header>

    {chain.length > 0 && <nav className="prerequisites" aria-label="前提">
      <span className="nav-label">前提</span>
      <ol>{chain.map((entry) => <li key={entry.slug}>
        <Link to={notePath(entry.slug)} className={note.requires.includes(entry.slug) ? "direct" : undefined}>{entry.title}</Link>
      </li>)}</ol>
    </nav>}

    {toc.length > 1 && <nav className="toc" aria-label="目次">
      <ol>{toc.map(({ id, depth, text }) => <li key={id} className={`depth-${depth}`}><a href={`#${id}`}>{text}</a></li>)}</ol>
    </nav>}

    <div className="prose"><Content components={mdxComponents} /></div>

    {note.citations.length > 0 && <References keys={note.citations} />}

    {(usedBy.length > 0 || linkedFrom.length > 0) && <footer className="related">
      {usedBy.length > 0 && <section aria-labelledby="used-by">
        <h2 id="used-by">このノートを前提とするノート</h2>
        <NoteLinks notes={usedBy} />
      </section>}
      {linkedFrom.length > 0 && <section aria-labelledby="linked-from">
        <h2 id="linked-from">このノートへのリンク</h2>
        <NoteLinks notes={linkedFrom} />
      </section>}
    </footer>}
  </article>;
}

// Client-side navigation does not update :target, so the linked element is marked explicitly.
function useHashTarget() {
  const { hash, pathname } = useLocation();
  useEffect(() => {
    const element = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    element?.classList.add("is-target");
    return () => element?.classList.remove("is-target");
  }, [hash, pathname]);
}
