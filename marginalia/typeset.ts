import katex from "katex";
import { splitMath, type Typeset } from "./model.ts";

/**
 * Typesets the TeX of inline math in a title as KaTeX markup and as plain
 * text for places that cannot show markup, such as the browser tab.
 * A TeX error throws.
 */
export function typeset(tex: string, macros: Record<string, string>): Typeset {
  const options = { throwOnError: true, macros: { ...macros } };
  const html = katex.renderToString(tex, options);
  const plain = mathmlText(parse(katex.renderToString(tex, { ...options, output: "mathml" })));
  return { html, plain };
}

/** Problems with the math in a text: an unclosed `$` or a TeX error. */
export function mathProblems(text: string, macros: Record<string, string>, found: Record<string, Typeset>) {
  const segments = splitMath(text);
  if (!segments) return [`Unclosed "$" in "${text}"`];
  return segments.flatMap((segment) => {
    if (segment.type === "text" || Object.hasOwn(found, segment.value)) return [];
    try {
      found[segment.value] = typeset(segment.value, macros);
      return [];
    } catch (error) {
      return [`TeX error in "${text}": ${(error as Error).message}`];
    }
  });
}

type Node = { name: string; attributes: Record<string, string>; children: (Node | string)[] };

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'" };
const decode = (text: string) => text.replace(/&(#x27|#39|amp|lt|gt|quot);/g, (_, name: string) => entities[name]);

/** Parses the small, well-formed XML that KaTeX writes for MathML. */
export function parse(xml: string): Node {
  const root: Node = { name: "", attributes: {}, children: [] };
  const stack = [root];
  for (const [, tag, text] of xml.matchAll(/(<[^>]+>)|([^<]+)/g)) {
    const top = stack[stack.length - 1];
    if (text !== undefined) {
      top.children.push(decode(text));
    } else if (tag.startsWith("</")) {
      stack.pop();
    } else {
      const [, name, rest] = /^<([\w-]+)(.*?)\/?>$/s.exec(tag)!;
      const attributes = Object.fromEntries([...rest.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, decode(value)]));
      const node: Node = { name, attributes, children: [] };
      top.children.push(node);
      if (!tag.endsWith("/>")) stack.push(node);
    }
  }
  return root;
}

const subscripts: Record<string, string> = Object.fromEntries([..."0123456789+-−=()aehijklmnoprstuvx"].map((char, index) => [char, [..."₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ"][index]]));
const superscripts: Record<string, string> = Object.fromEntries([..."0123456789+-−=()in"].map((char, index) => [char, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁱⁿ"][index]]));
const doubleStruck: Record<string, string> = { C: "ℂ", H: "ℍ", N: "ℕ", P: "ℙ", Q: "ℚ", R: "ℝ", Z: "ℤ" };

/** A subscript or superscript in Unicode when every character has one, else with `_` or `^`. */
function script(text: string, table: Record<string, string>, mark: string) {
  if (text.startsWith("′")) return text;
  const chars = [...text];
  if (chars.every((char) => Object.hasOwn(table, char))) return chars.map((char) => table[char]).join("");
  return `${mark}${chars.length > 1 ? `(${text})` : text}`;
}

function letters(text: string, variant?: string) {
  if (variant !== "double-struck") return text;
  return [...text].map((char) => doubleStruck[char]
    ?? (/[A-Z]/.test(char) ? String.fromCodePoint(0x1d538 + char.charCodeAt(0) - 65) : char)).join("");
}

/** The text a reader sees in KaTeX MathML, with scripts in Unicode where possible. */
export function mathmlText(node: Node | string): string {
  if (typeof node === "string") return node;
  const parts = node.children.map(mathmlText);
  switch (node.name) {
    case "annotation": return "";
    case "msub": return parts[0] + script(parts[1], subscripts, "_");
    case "msup": return parts[0] + script(parts[1], superscripts, "^");
    case "msubsup": return parts[0] + script(parts[1], subscripts, "_") + script(parts[2], superscripts, "^");
    case "mfrac": return `${parts[0]}/${parts[1]}`;
    case "msqrt": return `√${parts.join("")}`;
    // Invisible operators such as function application have nothing to show.
    case "mi": case "mn": case "mo": case "mtext": return letters(parts.join("").replace(/[\u2061-\u2064]/g, ""), node.attributes.mathvariant);
    default: return parts.join("");
  }
}
