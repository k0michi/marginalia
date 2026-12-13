import type { ReactNode } from "react";
import { Link } from "react-router";
import { blocks } from "./Block";
import { Cite } from "./References";

/** Rendered from `[[…]]` in notes. */
function WikiLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="wikilink">{children}</Link>;
}

/** Components available to every note without importing them. */
export const mdxComponents = { ...blocks, WikiLink, Cite };
