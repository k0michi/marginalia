import type { ReactNode } from "react";
import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import { Shell } from "./components/Shell";
import { displayScript } from "./components/DisplaySettings";
import "katex/dist/katex.min.css";
import "./styles.css";
import type { Route } from "./+types/root";

export function Layout({ children }: { children: ReactNode }) {
  return <html lang="ja" suppressHydrationWarning>
    <head>
      <meta charSet="utf-8" />
      <script dangerouslySetInnerHTML={{ __html: displayScript }} />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <link rel="icon" href="data:," />
      <Meta />
      <Links />
    </head>
    <body>
      <Shell>{children}</Shell>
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
  return <div className="page">
    <h1>{message}</h1>
    <p><Link to="/">索引へ</Link></p>
  </div>;
}
