import { bibliography, type Reference } from "~/wiki";

export const referenceAnchor = (key: string) => `ref-${key}`;

type CiteItem = { key: string; locator?: string; number: number };

/** Rendered from `[@key, locator]` in notes. */
export function Cite({ items }: { items: string }) {
  const parsed = JSON.parse(items) as CiteItem[];
  return <span className="cite">[{parsed.map(({ key, locator, number }, index) => <span key={key}>
    {index > 0 && "; "}
    <a href={`#${referenceAnchor(key)}`}>{number}</a>{locator && `, ${locator}`}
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

export function References({ keys }: { keys: string[] }) {
  return <section className="references" aria-labelledby="references">
    <h2 id="references">参考文献</h2>
    <ol>
      {keys.map((key) => <li key={key} id={referenceAnchor(key)}>
        <ReferenceText reference={bibliography[key]} />
      </li>)}
    </ol>
  </section>;
}
