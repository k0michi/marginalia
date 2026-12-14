/** A piece of Lean source: code, or a comment (`-- …` to the end of the line, or `/- … -/`, which nest). */
export type LeanToken = { type: "code" | "comment"; text: string };

/** Splits Lean source into code and comments, so that comments can be set apart. Strings are code. */
export function leanTokens(source: string): LeanToken[] {
  const tokens: LeanToken[] = [];
  const push = (type: LeanToken["type"], text: string) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last?.type === type) last.text += text;
    else tokens.push({ type, text });
  };
  let i = 0;
  while (i < source.length) {
    if (source.startsWith("--", i)) {
      const end = source.indexOf("\n", i);
      const stop = end === -1 ? source.length : end;
      push("comment", source.slice(i, stop));
      i = stop;
    } else if (source.startsWith("/-", i)) {
      let depth = 0;
      let j = i;
      while (j < source.length) {
        if (source.startsWith("/-", j)) { depth++; j += 2; }
        else if (source.startsWith("-/", j)) { depth--; j += 2; if (depth === 0) break; }
        else j++;
      }
      push("comment", source.slice(i, j));
      i = j;
    } else if (source[i] === '"') {
      let j = i + 1;
      while (j < source.length && source[j] !== '"') j += source[j] === "\\" ? 2 : 1;
      push("code", source.slice(i, j + 1));
      i = j + 1;
    } else {
      push("code", source[i]);
      i++;
    }
  }
  return tokens;
}
