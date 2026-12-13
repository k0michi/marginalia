import katex from "katex";

/** Inline TeX for labels in figures, typeset with KaTeX on the server and the client alike. A TeX error throws, so a broken label fails the prerender. */
export function Tex({ children }: { children: string }) {
  return <span dangerouslySetInnerHTML={{ __html: katex.renderToString(children, { throwOnError: true }) }} />;
}
