import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { CommandPalette, usePaletteShortcut } from "./CommandPalette";
import { LinkPreview } from "./Preview";
import { Sidebar } from "./Sidebar";
import { ThemeToggle } from "./ThemeToggle";
import { siteName } from "~/site";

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
        <ThemeToggle />
      </div>
    </header>
    <aside id="sidebar" className="sidebar"><Sidebar /></aside>
    <div className="backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />
    <main className="main">{children}</main>
    <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    <LinkPreview />
  </div>;
}
