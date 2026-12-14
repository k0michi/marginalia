import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { CommandPalette, usePaletteShortcut } from "./CommandPalette";
import { LinkPreview } from "./Preview";
import { Sidebar } from "./Sidebar";
import { DisplaySettings } from "./DisplaySettings";
import { useSamePageLinks } from "./useSamePageLinks";
import { repository, siteName } from "~/site";

/**
 * Top bar, note sidebar (a drawer on narrow screens) and the page, laid out
 * in three columns: the sidebar and a page's rail sit symmetrically around the text.
 */
export function Shell({ children }: { children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setNavOpen(false), [pathname]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const openPalette = useCallback(() => setPaletteOpen(true), []);
  usePaletteShortcut(openPalette);
  useSamePageLinks();

  return <div className="app" data-nav-open={navOpen || undefined}>
    <header className="topbar">
      <div className="topbar-start">
        <button type="button" className="icon-button menu-button" aria-label="ノート一覧" aria-expanded={navOpen}
          aria-controls="sidebar" onClick={() => setNavOpen(!navOpen)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <Link to="/" className="site-name">{siteName}</Link>
      </div>
      <button type="button" className="search-button" onClick={openPalette}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <span>検索</span>
        <kbd>⌘K</kbd>
      </button>
      <div className="topbar-actions">
        <a className="icon-button" href={repository} aria-label="GitHub のリポジトリ" title="GitHub のリポジトリ">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z" /></svg>
        </a>
        <DisplaySettings />
      </div>
    </header>
    <aside id="sidebar" className="sidebar"><Sidebar /></aside>
    <div className="backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />
    <main className="main">{children}</main>
    <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    <LinkPreview />
  </div>;
}
