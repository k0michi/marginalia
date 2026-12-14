/** Where the browser is now: the parts of `window.location` a link is compared with. */
export interface Here {
  origin: string;
  pathname: string;
  search: string;
}

/**
 * The hash a link moves to when it stays on the current page, such as `#ref-key`
 * or `/notes/a#id` on the note `a`; `null` when it leads anywhere else or has no hash.
 */
export function samePageHash(href: string, here: Here): string | null {
  let url: URL;
  try {
    url = new URL(href, here.origin + here.pathname + here.search);
  } catch {
    return null;
  }
  if (url.origin !== here.origin || url.search !== here.search) return null;
  if (normalise(url.pathname) !== normalise(here.pathname)) return null;
  return url.hash.length > 1 ? url.hash : null;
}

function normalise(pathname: string): string {
  const decoded = safeDecode(pathname);
  return decoded.length > 1 ? decoded.replace(/\/+$/, "") : decoded;
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
