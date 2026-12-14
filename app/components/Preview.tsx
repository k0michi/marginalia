import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useNavigate } from "react-router";
import { noteContent } from "~/content";
import { getNote } from "~/marginalia";
import { CurrentNote } from "./Block";
import { mdxComponents } from "./mdx";
import { MathText } from "./MathText";

const base = import.meta.env.BASE_URL;
const notesPrefix = `${base}notes/`;

type Target = { slug: string; id?: string };

/** The note and anchor a link points to, if it is a link to a note. */
function targetOf(link: Element): Target | undefined {
  const href = link.getAttribute("href");
  if (!href) return undefined;
  const url = new URL(href, location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith(notesPrefix)) return undefined;
  const slug = decodeURIComponent(url.pathname.slice(notesPrefix.length)).replace(/\/+$/, "");
  if (!getNote(slug)) return undefined;
  return { slug, id: url.hash ? decodeURIComponent(url.hash.slice(1)) : undefined };
}

// Each note is rendered once, away from the page, and kept to copy previews from.
const rendered = new Map<string, HTMLElement>();
function renderedNote(slug: string) {
  let container = rendered.get(slug);
  if (!container) {
    const Content = noteContent(slug)!;
    container = document.createElement("div");
    const root = createRoot(container);
    flushSync(() => root.render(
      <MemoryRouter basename={base} initialEntries={[`${notesPrefix}${slug}`]}>
        <CurrentNote value={slug}><Content components={mdxComponents} /></CurrentNote>
      </MemoryRouter>,
    ));
    rendered.set(slug, container);
  }
  return container;
}

const isHeading = (element: Element) => /^H[1-6]$/.test(element.tagName);

/**
 * What a link shows: a block as it is, the block or paragraph that defines a
 * term, a heading with what follows it, or the start of a note.
 */
function previewHtml({ slug, id }: Target) {
  const container = renderedNote(slug);
  let parts: Element[];
  let target: Element | null = null;
  if (id === undefined) {
    parts = [...container.children].filter((element) => !isHeading(element)).slice(0, 1);
  } else {
    target = container.querySelector(`[id="${CSS.escape(id)}"]`);
    if (!target) return undefined;
    if (isHeading(target)) parts = [target, target.nextElementSibling].filter((element) => element !== null);
    else if (target.tagName === "DFN") parts = [target.closest(".block") ?? target.closest("p") ?? target];
    else parts = [target];
  }
  if (parts.length === 0) return undefined;
  target?.classList.add("preview-target");
  const wrapper = document.createElement("div");
  for (const part of parts) wrapper.append(part.cloneNode(true));
  target?.classList.remove("preview-target");
  // Previews are excerpts: no nested lists of uses, and no ids that clash with the page.
  for (const element of wrapper.querySelectorAll(".block-uses, .mark")) element.remove();
  for (const element of wrapper.querySelectorAll("[id]")) element.removeAttribute("id");
  return wrapper.innerHTML;
}

type Shown = { title: string; html: string; style: CSSProperties };

/** Shows what a link to a note, block or term points to while the pointer rests on it. */
export function LinkPreview() {
  const [shown, setShown] = useState<Shown>();
  const box = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!matchMedia("(hover: hover)").matches) return;
    let timer: number | undefined;
    let current: Element | null = null;
    const later = (action: () => void, delay: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(action, delay);
    };
    const hide = () => {
      current = null;
      clearTimeout(timer);
      setShown(undefined);
    };
    const show = (link: Element, target: Target) => {
      const html = previewHtml(target);
      if (!html) return;
      const rect = link.getBoundingClientRect();
      const width = Math.min(512, innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, innerWidth - width - 8));
      const below = rect.bottom < innerHeight * 0.6;
      setShown({
        title: getNote(target.slug)!.title,
        html,
        style: below ? { left, width, top: rect.bottom + 6 } : { left, width, bottom: innerHeight - rect.top + 6 },
      });
    };
    const over = (event: Event) => {
      const element = event.target as Element;
      if (box.current?.contains(element)) {
        clearTimeout(timer);
        return;
      }
      const link = element.closest?.("a") ?? null;
      if (link === current) return;
      const target = link?.closest(".main") && !link.closest(".outline") ? targetOf(link) : undefined;
      if (!link || !target) {
        if (current) later(hide, 250);
        return;
      }
      current = link;
      later(() => show(link, target), event.type === "focusin" ? 0 : 350);
    };
    const key = (event: KeyboardEvent) => event.key === "Escape" && hide();
    document.addEventListener("mouseover", over);
    document.addEventListener("focusin", over);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("mouseover", over);
      document.removeEventListener("focusin", over);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide);
    };
  }, []);

  if (!shown) return null;
  // Links copied into the preview are plain anchors, so they are routed here.
  const follow = (event: MouseEvent) => {
    const link = (event.target as Element).closest("a");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith(base)) return;
    event.preventDefault();
    setShown(undefined);
    navigate(`/${url.pathname.slice(base.length)}${url.hash}`);
  };
  return <div ref={box} className="preview" role="tooltip" style={shown.style} onClick={follow}>
    <p className="preview-note"><MathText text={shown.title} /></p>
    <div className="preview-body" dangerouslySetInnerHTML={{ __html: shown.html }} />
  </div>;
}
