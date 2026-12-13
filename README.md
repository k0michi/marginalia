# Marginalia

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

`.github/workflows/pages.yml` publishes to GitHub Pages on every push to `main`, or when run manually.
It builds with `BASE_PATH=/<repository>/`; set `BASE_PATH` the same way to build for any other sub-path.

## Content

```
content/
  notes/a/index.mdx   the note a; notes in the folder a are its children
  notes/a/b.mdx       the note a/b
  bibliography.yaml   references cited from notes
  macros.yaml         KaTeX macros shared by every note
```

Frontmatter fields: `title` (required), `aliases`, `tags`, `requires` (prerequisites), `paper` (bibliography key of the paper a note reads).

| Syntax | Meaning |
| --- | --- |
| `[[note]]` | Link to a note by path, title, alias, or the last part of its path when unique |
| `[[note#id]]`, `[[#id]]` | Link to a block or heading |
| `[[note\|text]]` | Link with custom text |
| `[@key]`, `[@key, p. 3; @other]` | Citation |
| `<dfn>term</dfn>`, `<dfn lt="other\|names">term</dfn>` | Define a term |
| `[=term=]`, `[=term\|text=]` | Link to a defined term |
| `[=?term=]` | A term with no definition yet, shown without a link |
| `<Theorem id="name" title="…">` | Numbered block: `Definition`, `Theorem`, `Proposition`, `Lemma`, `Corollary`, `Conjecture`, `Example`, `Remark`; `Proof` is unnumbered |
| `<Proof>`, `<Proof of="name">` | Proof of the theorem, proposition, lemma or corollary right before it, or of the block named by `of` |

Every `[[note#id]]` and `[=term=]` that points to a block or a term is recorded with where it is written: a numbered block (a `Proof` counts as part of the block it proves), or else the section it is in. Each block lists what it refers to and where it and each term it defines are referenced, clicking a `<dfn>` lists where that term is referenced, and `/graph/blocks` draws the blocks with references counted per block. Circular use between blocks is an error. A numbered block without an `id` gets one from its kind and number, such as `example-4`, for these lists only: linking to it is an error, so give the block an `id` to link to it.

Interactive components live in `app/` and are imported into notes with `import { Demo } from "~/…"`.
