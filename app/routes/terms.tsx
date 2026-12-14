import { Link } from "react-router";
import { notePath, terms, wantedTerms } from "~/marginalia";
import { pageTitle } from "~/site";
import { MathText } from "~/components/MathText";

export const meta = () => [{ title: pageTitle("用語") }];

export default function Terms() {
  return <div className="page">
    <h1>用語</h1>
    <section aria-labelledby="defined">
      <h2 id="defined">定義語 <span className="count">{terms.length}</span></h2>
      {terms.length === 0
        ? <p className="note-meta">まだありません。ノートの中で <code>&lt;dfn&gt;語&lt;/dfn&gt;</code> と書くと定義されます。</p>
        : <dl className="glossary">
          {terms.map((term) => <div key={`${term.note.slug}#${term.id}`}>
            <dt><Link to={notePath(term.note.slug, term.id)} className="term-ref">{term.text}</Link>
              {term.names.length > 1 && <span className="note-meta">　{term.names.slice(1).join("、")}</span>}</dt>
            <dd><Link to={notePath(term.note.slug)}><MathText text={term.note.title} /></Link></dd>
          </div>)}
        </dl>}
    </section>
    <section aria-labelledby="wanted">
      <h2 id="wanted">未定義語 <span className="count">{wantedTerms.length}</span></h2>
      {wantedTerms.length === 0
        ? <p className="note-meta">ありません。</p>
        : <dl className="glossary">
          {wantedTerms.map(({ term, notes }) => <div key={term}>
            <dt><span className="term-undefined">{term}</span></dt>
            <dd>{notes.map((note, index) => <span key={note.slug}>{index > 0 && "、"}<Link to={notePath(note.slug)}><MathText text={note.title} /></Link></span>)}</dd>
          </div>)}
        </dl>}
    </section>
  </div>;
}
