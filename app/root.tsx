import type { ReactNode } from "react";
import { isRouteErrorResponse, Link, Links, Meta, NavLink, Outlet, Scripts, ScrollRestoration } from "react-router";
import { themeScript, ThemeToggle } from "./components/ThemeToggle";
import "katex/dist/katex.min.css";
import "./styles.css";
import type { Route } from "./+types/root";

export function Layout({ children }: { children: ReactNode }) {
  return <html lang="ja" suppressHydrationWarning>
    <head>
      <meta charSet="utf-8" />
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <link rel="icon" href="data:," />
      <Meta />
      <Links />
    </head>
    <body>
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="site-name">数学 Wiki</Link>
          <nav aria-label="サイト">
            <NavLink to="/" end>索引</NavLink>
            <NavLink to="/graph">依存グラフ</NavLink>
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main className="shell">{children}</main>
      <ScrollRestoration />
      <Scripts />
    </body>
  </html>;
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const message = isRouteErrorResponse(error) ? String(error.data) : (error as Error)?.message ?? "エラー";
  return <>
    <h1>{message}</h1>
    <p><Link to="/">索引へ</Link></p>
  </>;
}
