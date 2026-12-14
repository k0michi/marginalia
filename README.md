# Marginalia

A personal mathematics DeepWiki built from MDX notes with React Router and KaTeX.
The notes are not checked by anyone else and may contain mistakes; they come with no warranty, and the author takes no responsibility for their use.

- Site: https://k0michi.github.io/marginalia/
- Notes: [`content/notes/`](content/notes/)
- How to write notes and work on the code: [`AGENTS.md`](AGENTS.md) (the same as [`CLAUDE.md`](CLAUDE.md))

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
npm run ids        # record new block ids in content/ids.yaml
npm run lint       # suggest terms to link in the notes
npm run lean       # check the Lean code in the notes with Lean and Mathlib (needs elan); run before build
```

The build fails on any broken link, anchor, citation, prerequisite, frontmatter field or TeX error.
The development server shows the same problems in an overlay.

## Deployment

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes to GitHub Pages on every push to `main`, or when run manually.
It builds with `BASE_PATH=/<repository>/`; set `BASE_PATH` the same way to build for any other sub-path.
[`.github/workflows/ci.yml`](.github/workflows/ci.yml) checks every push and pull request.

## License

The notes and the code are dedicated to the public domain under [CC0 1.0](LICENSE).
Works cited in the notes belong to their authors.
