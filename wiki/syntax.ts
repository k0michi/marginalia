/**
 * Inline syntax recognised inside note text:
 *
 *   [[target]]            link to a note (by slug, title or alias)
 *   [[target#anchor]]     link to a labelled block or heading in a note
 *   [[#anchor]]           link within the current note
 *   [[target|text]]       any of the above with custom link text
 *   [@key]                citation
 *   [@key, p. 12]         citation with a locator
 *   [@a; @b, Thm. 2]      several citations
 *   [=term=]              reference to a term defined with <dfn>
 *   [=term|text=]         the same with other link text
 *   [=?term=]             a term with no definition yet, shown without a link
 */

export type WikiLinkSyntax = { type: "link"; target: string; anchor?: string; text?: string };
export type CitationItem = { key: string; locator?: string };
export type CitationSyntax = { type: "cite"; items: CitationItem[] };
export type TermSyntax = { type: "term"; term: string; text?: string; wanted: boolean };
export type Segment = { type: "text"; value: string } | WikiLinkSyntax | CitationSyntax | TermSyntax;

const pattern = /\[\[([^[\]\n]+?)\]\]|\[(@[^[\]\n]+)\]|\[=([^=[\]\n]+?)=\]/g;
const citationItem = /^@([\w.:-]+)\s*(?:,\s*(.+))?$/;

export class SyntaxError extends Error {}

export function scan(value: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of value.matchAll(pattern)) {
    if (match.index > last) segments.push({ type: "text", value: value.slice(last, match.index) });
    segments.push(match[1] !== undefined ? parseLink(match[1]) : match[2] !== undefined ? parseCitation(match[2]) : parseTerm(match[3]));
    last = match.index + match[0].length;
  }
  if (last < value.length) segments.push({ type: "text", value: value.slice(last) });
  return segments;
}

function parseLink(body: string): WikiLinkSyntax {
  const bar = body.indexOf("|");
  const reference = bar < 0 ? body : body.slice(0, bar);
  const text = bar < 0 ? undefined : body.slice(bar + 1).trim();
  const hash = reference.indexOf("#");
  const target = (hash < 0 ? reference : reference.slice(0, hash)).trim();
  const anchor = hash < 0 ? undefined : reference.slice(hash + 1).trim();
  if (anchor === "" || text === "" || (!target && anchor === undefined)) {
    throw new SyntaxError(`Malformed wiki link [[${body}]]`);
  }
  return { type: "link", target, anchor, text };
}

function parseTerm(body: string): TermSyntax {
  const wanted = body.startsWith("?");
  const [term, text] = (wanted ? body.slice(1) : body).split("|").map((part) => part.trim());
  if (!term || text === "") throw new SyntaxError(`Malformed term reference [=${body}=]`);
  return { type: "term", term, text, wanted };
}

function parseCitation(body: string): CitationSyntax {
  const items = body.split(";").map((part) => {
    const match = citationItem.exec(part.trim());
    if (!match) throw new SyntaxError(`Malformed citation [${body}]`);
    return { key: match[1], locator: match[2]?.trim() };
  });
  return { type: "cite", items };
}
