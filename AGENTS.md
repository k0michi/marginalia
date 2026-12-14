# Marginalia: guide for agents

> **Keep in sync.** `AGENTS.md` and `CLAUDE.md` are identical copies of this guide, one for each kind of agent.
> Change both in the same commit. `npm test` fails when they differ.

Marginalia is a personal mathematics wiki. Every feature exists to show how definitions, theorems and notes depend on each other.

## Ground rules

- Code, comments, the README, commit messages and these guides are in English. Notes are in Japanese.
- Work in small steps, each committed with a Conventional Commits message (`feat:`, `fix:`, `style:`, `docs:`, `ci:`, `refactor:`, `test:`, `chore:`).
- Keep the design plain: square corners, Mincho for text and a sans-serif face for navigation and labels, colours from the `light-dark()` tokens in `app/styles.css` so both themes work. Animations go through `--motion-*`, which reduced motion turns off.
- Broken content must never render quietly. Problems are collected and reported all at once with their file and line (`MarginaliaError`); the build fails and the dev server shows an overlay.
- The README covers only setup, commands, deployment and links; how to write notes lives in this guide. When the syntax changes, update the syntax table and the writing guide below and the tests together.

## Layout

```
marginalia/ build-time index: syntax.ts scans [[…]], [@…] and [=…=]; analyze.ts reads one note;
            load.ts builds and validates all the notes; remark.ts compiles the syntax into components;
            vite.ts serves the index as virtual:marginalia; model.ts holds the types shared with the app
app/        React Router app (prerendered, no server): routes/, components/, lib/, styles.css
content/    notes/ (MDX), bibliography.yaml, macros.yaml
```

## Checks

Run all of these before committing; CI runs them on every push.

```sh
npm run typecheck
npm test
npm run lean
npm run build
```

Check visible changes in the browser with `npm run dev`, in both themes and at a narrow width.

After writing or changing notes, also run `npm run lint`. It lists defined terms that a block or its proof writes without linking them. Its suggestions do not fail the build, because some are false: decide each one, and link the term where its definition matters.

## Writing notes

### Syntax at a glance

| Syntax | Meaning |
| --- | --- |
| `[[note]]` | Link to a note by path, title, alias, or the last part of its path when unique |
| `[[note#id]]`, `[[#id]]` | Link to a block, heading or term |
| `[[note\|text]]` | Link with custom text |
| `[@key]`, `[@key, p. 3; @other]` | Citation |
| `<dfn>term</dfn>`, `<dfn lt="other\|names">term</dfn>` | Define a term |
| `[=term=]`, `[=term\|text=]` | Link to a defined term |
| `[=?term=]` | A term with no definition yet, shown without a link |
| `<Theorem id="name" title="…">` | Numbered block: `Definition`, `Theorem`, `Proposition`, `Lemma`, `Corollary`, `Conjecture`, `Example`, `Remark` |
| `<Proof>`, `<Proof of="name">` | Unnumbered proof of the theorem, proposition, lemma or corollary right before it, or of the block named by `of` |
| ```` ```lean ```` with `@[marginalia]` | Lean code in a `Definition` or `Proof`, checked by `npm run lean`; `@[marginalia]` marks the declaration that formalizes the block |

A note's page shows what each block uses and where the block and its terms are used; clicking a `<dfn>` lists where that term is referenced; `/graph` and `/graph/blocks` draw the notes and the blocks.

### Files and hierarchy

- One note per concept or topic. `content/notes/a/b.mdx` is the note `a/b`; `content/notes/a/index.mdx` is the note `a`, the parent of every note in the folder `a`. A folder must have its own `index.mdx`.
- File and folder names are lowercase kebab-case, in English or romanised Japanese: `divisibility-theory/gcd.mdx`.
- A parent note gives an overview of its folder: what the area is about and where to start.
- A folder holds one area. When an area builds on a general theory, the general theory gets its own folder and the area's folder keeps only what is specific to it: link to the general notes and list them in `requires` instead of repeating them.
- Dependencies run one way. The definitions, statements and proofs of a general theory do not depend on the areas built on it, and its notes do not discuss their content. A pointer to an application is at most a sentence in a `Remark`; the "使われる" lists show the rest.
- Notes do not describe how folders are organised or what belongs where; those rules live in this guide.

### Frontmatter

```yaml
---
title: 最大公約数           # required; may contain $…$
aliases: [gcd]              # other names to link by
tags: [数論]
requires: [整除]            # notes to understand first
paper: smith2000            # only for a note that reads a paper (a bibliography key)
---
```

- Notes are named by slug, title, alias, or the last part of the slug when no other note shares it. Every name must point to exactly one note.
- `requires` lists only what must be understood before reading the note. It draws the dependency graph and the reading order, and it must not form a cycle. Mentioning a note is a link, not a prerequisite.

### Blocks

```mdx
<Definition id="gcd" title="最大公約数">

整数 $a,b$ の[=割る|公約数=]のうち最大のものを<dfn lt="gcd">最大公約数</dfn>という。

</Definition>

<Theorem id="bezout" title="Bézout">

$\gcd(a,b)=ax+by$ となる整数 $x,y$ が存在する。

</Theorem>

<Proof>

```lean
@[marginalia]
theorem bezout (a b : ℤ) : ∃ x y : ℤ, Int.gcd a b = a * x + b * y := by
  -- Mathlib の Int.gcd_eq_gcd_ab が係数を具体的に与える。
  exact ⟨Int.gcdA a b, Int.gcdB a b, Int.gcd_eq_gcd_ab a b⟩
```

</Proof>
```

- Kinds: `Definition`, `Theorem`, `Proposition`, `Lemma`, `Corollary`, `Conjecture`, `Example`, `Remark` (numbered in order within a note) and `Proof` (unnumbered).
- Put each definition in a `Definition` and each statement in a theorem-like block; keep motivation and discussion in plain text or a `Remark`. The build fails on wording that defines something elsewhere (`と書く`, `と呼ぶ`, `と定める`, `と定義する`), except in a `Proof` or `Example` that sets notation for itself. Use `とおく` for a local variable.
- Write a `Definition` formally: state only the objects and conditions, with no asides on intuition or on how to read the notation. Put those in an `Example` or `Remark` right after it.
- Put the opening and closing tags on lines of their own, with a blank line on each side of the content, as above.
- Every `Definition`, `Theorem`, `Proposition`, `Lemma`, `Corollary` and `Conjecture` needs an `id`; give one to any other block that is linked to. An `Example` or `Remark` without one gets an id such as `example-4` for internal use only: linking to it is an error, because it changes with the numbering. See "Block ids" below.
- `title` is a short name for the result. Write math in it as `$…$`, as in `title="$\mathbb F_p$ 上の Witt 環"`; it is typeset wherever the title is shown, and shown as plain text where markup cannot go, such as the browser tab. The same holds for a note's `title`, which also names the note without its `$`.
- A `Proof` proves the theorem, proposition, lemma or corollary right before it. Otherwise name the block it proves with `<Proof of="id">`, which must come after that block.

### Block ids

Block ids are permanent. Self-assessment kept in the browser is stored under the id alone, so an id that changes or disappears loses it.

- An id is unique across all the notes, not just in its note. Make it say what the block is without its note around it: `mason-stothers`, `abc-quality`, `wronskian-nonzero`, not `main-theorem`, `quality` or `lemma-2`. Use lowercase kebab-case English.
- `content/ids.yaml` lists every id ever issued. After adding blocks, run `npm run ids` to append their ids, and commit the file with the notes. The build fails on an id that is not listed.
- Do not rename or remove an id casually. When one has to go, keep its entry under `ids` and record it under `renamed` (`old-id: new-id`) or `retired`; the site moves stored progress along `renamed`. A renamed or retired id is never used again. The build fails on an id that left the notes without such a record.
- Never delete or change an entry of `content/ids.yaml`. CI compares it with the previous commit and fails if anything was dropped (`npm run check:ids -- <commit>` runs the same check).

### Terms

- Define each term once across all the notes with `<dfn>`, inside the `Definition` that defines it. Add other forms with `lt`: `<dfn lt="互いに素な">互いに素</dfn>`.
- Reference a term with `[=term=]` or `[=term|shown text=]` where the definition matters, such as in statements and in the step of a proof that uses it, not at every occurrence.
- Write `[=?term=]` for a term that has no definition yet. It shows which notes are still to be written; change it to `[=term=]` once the term is defined (the build says so).

### Links and dependencies

- `[[note]]`, `[[note#id]]`, `[[#id]]` and `[[target|text]]` link to notes, blocks, headings and terms.
- Name a block with a link, never by its number in text: `[[#bezout|定理 2]]`, not `定理 2` or `上の注意`. The build fails on `定理 2`, `補題 A` and the like written as text. A paper's own numbering, for a result with no block of its own, is written `論文の定理 B`.
- Links and term references inside a block, or inside its proof, make that block use the block they point to. These uses build the block graph, the "使う / 使われる" lists and the term panels, so link the results a proof actually uses. Circular use is an error.

### Proofs in Lean

- Proofs are written only in Lean 4, with Mathlib, in a ```` ```lean ```` block inside the `<Proof>`. Do not write proofs in prose: nothing checks them. Natural language goes in the Lean comments.
- Explain the steps in Lean comments (`--`, `/-- … -/`), in Japanese, next to the step they explain. A `<Proof>` with Lean code holds only Lean code.
- Proofs in prose written before this rule are replaced by Lean proofs over time; do not add new ones.
- Mark the declaration that formalizes the block with `@[marginalia]`: in a `Proof` it is the block proved, in a `Definition` the block itself. Each block with Lean code marks exactly one; helper lemmas in the same block stay unmarked.
- State the Lean theorem so that it says what the Japanese statement says, no more and no less, and use the note's own definitions or Mathlib's. The reader checks the statements; Lean checks the rest.
- A note's Lean code can use the Lean code of the notes in its `requires`. Code outside blocks holds notation and helpers.
- A block uses the blocks whose `@[marginalia]` declarations its own `@[marginalia]` declaration mentions, in its statement or proof, directly or through unmarked helpers in the notes. These uses count like links. So the `@[marginalia]` declaration states the whole block, and helper lemmas are used by it rather than standing beside it.
- Run `npm run lean` after changing Lean code. Its errors point at the note's lines. The build fails if the Lean code changed since Lean last checked it, or if a proof uses `sorry`.

#### Proof style

A Lean proof here is read as a mathematical argument, not only run. It is the only proof the note has, so someone who knows the mathematics and only a little Lean should be able to follow it from the code and its comments, step by step.

- Lay out the steps in the order a mathematician would argue. Each step of the argument is one `have` (or `obtain`, `calc`, case split) whose type states what that step establishes, followed by its justification. The goal of the last line is the theorem.
- Put a comment above each step saying in Japanese what it shows and why, in mathematical terms: `-- a - a' = nk、b - b' = nl とおく。`, `-- ab - a'b' = a(b - b') + (a - a')b' なので n で割り切れる。`. Comments carry the idea; the code underneath confirms it.
- Write chains of equalities and inequalities with `calc`, one relation per line, so each step can be read on its own.
- Name hypotheses after what they say (`hk : a - a' = n * k`, `hr : r < n`), not `h1`, `h2`, `this`.
- Mathlib may be used freely, for definitions and lemmas. When a step rests on a Mathlib lemma, call it by name and say in the comment what it states: `-- a - b は f(a) - f(b) を割る（Polynomial.sub_dvd_eval_sub）。`.
- Automation is for the routine parts: `ring`, `linarith`, `linear_combination`, `omega`, `norm_num`, `positivity`, `simp` closing an obvious goal, `decide` on a finite check. Do not let it carry the idea of the proof. If one `simp`, `aesop`, `grind` or `exact?` result would replace an argument the reader should see, write the argument out with `have` steps instead. Leave no `exact?` or `simp?` in the code, and avoid `simp` that is not closing (use `simp only [...]` there).
- Where Lean forces a detour the mathematics does not need, such as an induction on a different variable or a cast between ℕ and ℤ, say in a comment what the detour is for, so the idea of the argument stays visible.
- Keep helper lemmas small and stated mathematically, each with a doc comment (`/-- … -/`) in Japanese. A lemma that is a result of its own belongs in its own block.

### Mathematics

- Inline math is `$…$`; display math is `$$` on lines of its own. KaTeX errors fail the build.
- Shared macros go in `content/macros.yaml`, not in notes.
- Outside math, `{`, `}` and `<` are MDX syntax; escape them in text.

### Citations

- Add references to `content/bibliography.yaml` and cite them with `[@key]` or `[@key, p. 3; @other]`. A note that reads a paper sets `paper` to its key.

### Content written by agents

- The owner's explanations are theirs. Fix mistakes and say why, but do not rewrite their wording or reasoning wholesale; suggest instead.
- Check the mathematics. Write proofs in Lean as "Proof style" describes, and mark anything uncertain in a `Remark` instead of stating it as fact.
- Never invent references, page numbers or results. Cite a source only after reading the cited passage in the source itself, and point to the place read (section, theorem or page). An abstract, a summary by another agent or tool, another paper's account, or memory is not a check. When the source cannot be read, find another source that can, or leave the citation out.
- Notes state mathematics, not how it was checked. Do not write that a source, step or claim was or was not checked or verified here; state an unrefereed result as its paper's claim.
- State a result from an unrefereed paper as that paper's claim, with its citation, and prove only what you derive from it.
- Prefer `[=?term=]` and a new small note to a long digression.

### Interactive components

Components live in `app/` and are imported into a note with `import { Demo } from "~/…"`. Pages are prerendered, so a component must render without browser APIs on first render.

3D figures go in `app/viz/`. `Scene3D` is the shared three.js canvas: it loads three.js on the client, renders only when the view changes, follows the theme and resizes with the page. Build each kind of figure on it, keep its pure logic in a tested `.ts` file, and make wrong props throw so the prerender fails. To draw a tensor with three indices:

```mdx
import { TensorCube } from "~/viz/TensorCube";

<TensorCube shape={[2, 2, 2]} values={[1, 0, 0, 0, 0, 0, 0, 1]} axes={["a", "b", "c"]} />
```

`values` lists the entries in lexicographic order of the indices; the first axis runs down, the second right and the third away from the viewer. `marked` lists 1-based indices of entries to pick out, such as the ones a contraction adds up; only those are then filled. `TensorCubes` draws a tensor with four indices in one figure, one cube per value of the last index, with the same `values` order and `marked` given by four indices. Axis names are TeX; labels in a figure are typeset with KaTeX through `markup` in `Scene3D`, made while rendering (`texMarkup` in `app/viz/Tex.tsx`) so that a TeX error fails the prerender.
