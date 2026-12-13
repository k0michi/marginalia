import katex from "katex";

/** Inline TeX for labels in figures, typeset with KaTeX on the server and the client alike. A TeX error throws, so a broken label fails the prerender. */
/** TeX typeset as KaTeX markup; a TeX error throws. */
export function texMarkup(tex: string) {
  return katex.renderToString(tex, { throwOnError: true });
}

export function Tex({ children }: { children: string }) {
  return <span dangerouslySetInnerHTML={{ __html: texMarkup(children) }} />;
}
