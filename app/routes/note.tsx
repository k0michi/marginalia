import { useEffect } from "react";
import { data, Link, useLocation } from "react-router";
import { CurrentNote } from "~/components/Block";
import { BlockGraph } from "~/components/DependencyGraph";
import { mdxComponents } from "~/components/mdx";
import { NoteRail } from "~/components/NoteRail";
import { References, ReferenceText } from "~/components/References";
import { noteContent, noteFile } from "~/content";
import { ancestors, backlinks, bibliography, childrenOf, dependents, getNote, notePath, plainText, prerequisites } from "~/marginalia";
import type { Route } from "./+types/note";
import { pageTitle, sourceUrl } from "~/site";
import { MathText } from "~/components/MathText";

// Prerendered pages are requested with a trailing slash.
const slugFromPath = (path = "") => path.replace(/\/+$/, "");

const plainTitleOf = (slug: string) => {
  const note = getNote(slug);
  return note ? plainText(note.title) : "見つかりません";
};

export const meta = ({ params }: Route.MetaArgs) => [{ title: pageTitle(plainTitleOf(slugFromPath(params["*"]))) }];

export default function NotePage({ params }: Route.ComponentProps) {
  useHashTarget();
  const slug = slugFromPath(params["*"]);
  const note = getNote(slug);
  const Content = noteContent(slug);
  if (!note || !Content) throw data("ノートが見つかりません", { status: 404 });

  const usedBy = dependents(note.slug);

  return <div className="note-layout">
    <article className="note">
      <header className="note-header">
        {note.parent && <nav className="breadcrumbs" aria-label="階層">
          <ol>{ancestors(note.slug).map((entry) => <li key={entry.slug}><Link to={notePath(entry.slug)}><MathText text={entry.title} /></Link></li>)}</ol>
        </nav>}
        {note.tags.length > 0 && <p className="note-tags">
          {note.tags.map((tag) => <Link key={tag} to={`/?tag=${encodeURIComponent(tag)}`}>#{tag}</Link>)}
        </p>}
        <h1><MathText text={note.title} /></h1>
        {note.aliases.length > 0 && <p className="note-meta">別名：{note.aliases.join("、")}</p>}
        {note.paper && <p className="note-meta">論文：<ReferenceText reference={bibliography[note.paper]} /></p>}
      </header>
      <div className="prose"><CurrentNote value={note.slug}><Content components={mdxComponents} /></CurrentNote></div>
      <LocalGraph slug={note.slug} />
      {note.citations.length > 0 && <References keys={note.citations} counts={note.citationCounts} />}
      <p className="note-source"><a href={sourceUrl(noteFile(note.slug)!)}>このノートのソース（GitHub）</a></p>
    </article>
    <NoteRail
      note={note}
      children={childrenOf(note.slug)}
      chain={prerequisites(note.slug)}
      usedBy={usedBy}
      linkedFrom={backlinks(note.slug).filter((entry) => !usedBy.includes(entry))}
    />
  </div>;
}

/** The blocks of this note with the blocks right before and after them, if any are linked. */
function LocalGraph({ slug }: { slug: string }) {
  const graph = BlockGraph({ around: slug });
  if (!graph) return null;
  return <section className="local-graph" aria-labelledby="local-graph">
    <h2 id="local-graph">依存関係</h2>
    <p className="note-meta">矢印は「使われる側 → 使う側」。破線は他のノートのもの。</p>
    {graph}
  </section>;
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
