import { Fragment } from "react";
import { typesetMath } from "~/marginalia";
import { splitMath } from "../../marginalia/model.ts";

/**
 * A title or link text with its `$…$` typeset; the math was typeset at build
 * time, so a TeX error has already failed the build.
 */
export function MathText({ text }: { text: string }) {
  const segments = splitMath(text);
  if (!segments || segments.every(({ type }) => type === "text")) return text;
  return segments.map(({ type, value }, index) => type === "text"
    ? <Fragment key={index}>{value}</Fragment>
    : <span key={index} dangerouslySetInnerHTML={{ __html: typesetMath(value).html }} />);
}
