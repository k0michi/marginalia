# Math Wiki

A personal mathematics wiki built from MDX notes with React Router and KaTeX.

## Requirements

- Node.js 22.22 or later

## Commands

```sh
npm install
npm run dev        # development server with live reload
npm run build      # static site in build/client
npm run preview    # serve build/client on http://127.0.0.1:4173
npm test           # unit tests
npm run typecheck  # route types and TypeScript
```

The build fails on any broken link, anchor, citation, prerequisite, frontmatter field or TeX error.
The development server shows the same problems in an overlay.

## Deployment

`.github/workflows/pages.yml` publishes to GitHub Pages when run manually.
It builds with `BASE_PATH=/<repository>/`; set `BASE_PATH` the same way to build for any other sub-path.

## Content

```
content/
  notes/<slug>.mdx    one note per file; the file name is the slug
  bibliography.yaml   references cited from notes
  macros.yaml         KaTeX macros shared by every note
```

Frontmatter fields: `title` (required), `aliases`, `tags`, `requires` (prerequisites), `paper` (bibliography key of the paper a note reads).

| Syntax | Meaning |
| --- | --- |
| `[[note]]` | Link to a note by slug, title or alias |
| `[[note#id]]`, `[[#id]]` | Link to a block or heading |
| `[[note\|text]]` | Link with custom text |
| `[@key]`, `[@key, p. 3; @other]` | Citation |
| `<Theorem id="name" title="…">` | Numbered block: `Definition`, `Theorem`, `Proposition`, `Lemma`, `Corollary`, `Conjecture`, `Example`, `Remark`; `Proof` is unnumbered |

Interactive components live in `app/` and are imported into notes with `import { Demo } from "~/…"`.
