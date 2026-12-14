import { Fragment } from "react";
import { Link } from "react-router";
import { getNote, linkText, notePath, type BlockRef, type Usage } from "~/marginalia";
import { MathText } from "./MathText";

/** Links to blocks and terms, named as seen from the note `from`. */
export function TargetLinks({ from, refs }: { from: string; refs: BlockRef[] }) {
  const note = getNote(from)!;
  return refs.map((ref, index) => <Fragment key={`${ref.slug}#${ref.id}`}>
    {index > 0 && "、"}
    <Link to={notePath(ref.slug, ref.id)}><MathText text={linkText(note, getNote(ref.slug)!, ref.id)} /></Link>
  </Fragment>);
}

/** Links to the places a block or term is referenced from, with how often when more than once. */
export function UsageLinks({ from, usages }: { from: string; usages: Usage[] }) {
  const note = getNote(from)!;
  return usages.map((usage, index) => {
    const place = getNote(usage.slug)!;
    const anchor = usage.block ?? usage.section;
    let text = linkText(note, place, anchor);
    if (usage.section && !usage.block && place.slug === note.slug) text = `§ ${text}`;
    return <Fragment key={`${usage.slug}#${anchor ?? ""}`}>
      {index > 0 && "、"}
      <Link to={notePath(usage.slug, anchor)}><MathText text={text} /></Link>
      {usage.count > 1 && <span className="usage-count">（{usage.count}）</span>}
    </Fragment>;
  });
}
