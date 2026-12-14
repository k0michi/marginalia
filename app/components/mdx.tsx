import type { ReactNode } from "react";
import { Link } from "react-router";
import { blocks, LeanCode } from "./Block";
import { Dfn } from "./Dfn";
import { Cite } from "./References";

/** Rendered from `[[…]]` and, with kind "term", from `[=term=]`. */
function WikiLink({ to, kind, children }: { to: string; kind?: "term"; children: ReactNode }) {
  return <Link to={to} className={kind === "term" ? "term-ref" : "wikilink"}>{children}</Link>;
}

/** Rendered from `[=?term=]`: a term with no definition or page yet. */
function UndefinedTerm({ children }: { children: ReactNode }) {
  return <span className="term-undefined" title="未定義語">{children}</span>;
}

/** Components available to every note without importing them. */
export const mdxComponents = { ...blocks, WikiLink, UndefinedTerm, Cite, Dfn, LeanCode };
