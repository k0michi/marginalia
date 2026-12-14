import { bibliography, citationAnchor, type Reference } from "~/marginalia";

export const referenceAnchor = (key: string) => `ref-${key}`;

type CiteItem = { key: string; locator?: string; number: number; occurrence: number };

/** Rendered from `[@key, locator]` in notes. */
export function Cite({ items }: { items: string }) {
  const parsed = JSON.parse(items) as CiteItem[];
  return <span className="cite">[{parsed.map(({ key, locator, number, occurrence }, index) => <span key={`${key}-${occurrence}`}>
    {index > 0 && "; "}
    <a href={`#${referenceAnchor(key)}`} id={citationAnchor(key, occurrence)}>{number}</a>{locator && `, ${locator}`}
  </span>)}]</span>;
}

export function ReferenceText({ reference }: { reference: Reference }) {
  const { author, title, venue, year, url, doi, arxiv } = reference;
  const href = url ?? (doi ? `https://doi.org/${doi}` : arxiv ? `https://arxiv.org/abs/${arxiv}` : undefined);
  return <>
    {author}. <cite>{href ? <a href={href}>{title}</a> : title}</cite>.{venue && ` ${venue},`} {year}.
    {doi && <> doi:<a href={`https://doi.org/${doi}`}>{doi}</a>.</>}
    {arxiv && <> arXiv:<a href={`https://arxiv.org/abs/${arxiv}`}>{arxiv}</a>.</>}
  </>;
}

/** Letters naming the citations of one reference: a, b, …, z, aa, ab, … */
function occurrenceLabel(occurrence: number): string {
  let label = "";
  for (let n = occurrence; n > 0; n = Math.floor((n - 1) / 26)) label = String.fromCharCode(97 + (n - 1) % 26) + label;
  return label;
}

/** Links from a reference back to each place the text cites it. */
function BackLinks({ citeKey, count }: { citeKey: string; count: number }) {
  if (count === 0) return null;
  if (count === 1) {
    return <a className="backlinks" href={`#${citationAnchor(citeKey, 1)}`} aria-label="本文の引用箇所へ戻る" title="本文の引用箇所へ戻る">↑</a>;
  }
  return <span className="backlinks" role="group" aria-label={`本文の引用箇所（${count} か所）へ戻る`}>
    ↑{Array.from({ length: count }, (_, index) => <a key={index} href={`#${citationAnchor(citeKey, index + 1)}`}
      aria-label={`${index + 1} か所目の引用へ戻る`}>{occurrenceLabel(index + 1)}</a>)}
  </span>;
}

export function References({ keys, counts }: { keys: string[]; counts: Record<string, number> }) {
  return <section className="references" aria-labelledby="references">
    <h2 id="references">参考文献</h2>
    <ol>
      {keys.map((key) => <li key={key} id={referenceAnchor(key)}>
        <BackLinks citeKey={key} count={counts[key] ?? 0} />
        <ReferenceText reference={bibliography[key]} />
      </li>)}
    </ol>
  </section>;
}
