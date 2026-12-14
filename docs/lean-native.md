# Exploring a Lean-native Marginalia

Status: exploration on the branch `explore/lean-native`. Nothing here is merged.

## The problem

Proofs in the notes are written in Japanese, many of them by agents. The owner
cannot check every step of every proof, so a wrong proof can sit in the wiki
looking as trustworthy as a right one. A proof in prose is at best decoration:
nothing guarantees it is right.

## The idea

Proofs are written in Lean 4 with Mathlib, inside the notes, and Lean checks
them. The explanation for the reader moves into Lean comments next to the step
it explains. A comment can still be wrong, but it sits beside the code it
describes, so it is easy to check.

What the owner then has to check shrinks from "is this proof right?" to "does
this Lean statement say the same thing as the Japanese statement?", and "do
the Lean definitions say what the Japanese definitions say?". Statements and
definitions are short; proofs are long. That is the trade.

## How it works

A ```` ```lean ```` code block goes in a `Definition` or in a `Proof`:

````mdx
<Proposition id="congruence-respects-operations" title="合同は足し算と掛け算で保たれる">

$a\equiv a'$ かつ $b\equiv b'$ なら …

</Proposition>

<Proof>

```lean
@[marginalia]
theorem ModEq.add_mul {n a a' b b' : ℤ} (ha : a ≡ a' [mod n]) (hb : b ≡ b' [mod n]) :
    a + b ≡ a' + b' [mod n] ∧ a * b ≡ a' * b' [mod n] := by
  -- a - a' = n * k、b - b' = n * l とおく。
  obtain ⟨k, hk⟩ := ha
  …
```

</Proof>
````

- `@[marginalia]` marks the declaration that formalizes the block. In a `Proof` it
  is the block proved; elsewhere it is the block the code is in. Each block
  with Lean code marks exactly one declaration. Lean code outside blocks holds
  helpers and notation.
- `npm run lean` (`scripts/lean.ts`) turns each note's Lean code into a module
  `lean/Notes/<Path>.lean`. The module imports Mathlib and the modules of the
  notes in `requires`, and `@[marginalia]` becomes `@[marginalia "block-id"]`. Then
  `lake build` checks everything. Lean's errors are printed against the note:
  `content/notes/number-theory/congruence.mdx:60:17: ring failed`.
- The build exports each marked declaration with its statement, the blocks it
  uses and the axioms it depends on (`collectAxioms`). The uses come from the
  constants the declaration's type and proof contain, followed through
  unmarked helpers in the notes up to the next `@[marginalia]` declaration; they join
  the links in the "使う / 使われる" lists and the block graph, together with a hash of all the Lean code in
  the notes.
- `npm run build` fails when that hash differs from the Lean code in the notes
  now (Lean has not checked the current text), when a proof rests on `sorryAx`,
  or when a declaration names a block that does not exist.
- A `Proof` with Lean code holds only Lean code; the build fails on prose
  beside it. The site shows the code with its comments set apart. It does not
  mark proofs as checked: the site is never built from Lean code that Lean has
  not accepted, so every Lean proof shown is checked.
- The generated modules and the export are not committed. In CI the workflow
  installs elan, fetches Mathlib's cache (`lake exe cache get`), and runs
  `npm run lean` before the other checks.

The congruence note is converted as the example: its two definitions are Lean
definitions, and all five of its proofs are Lean proofs.

## Decisions to make

1. **Our definitions or Mathlib's.** The congruence note defines its own
   `ModEq` (`n ∣ a - b`), matching the note word for word. Mathlib's
   `Int.ModEq` is defined by remainders, so using it would need a lemma
   relating the two. For rings, polynomials, `ZMod`, p-adic integers and Witt
   vectors, stating results with Mathlib's definitions saves a great deal of
   work, but then the reader has to trust that Mathlib's definition matches the
   Japanese one. One way is a `Definition` whose Lean code is an `abbrev` of the
   Mathlib definition, with the correspondence shown by a short lemma.
2. **Strictness.** Today a proof may still be prose. Next steps could fail the
   build on a prose `Proof` in chosen folders, then everywhere.
3. **Claims of unrefereed papers.** These cannot be proved. They fit Lean as a
   `def Claim : Prop` stating the paper's theorem, and the corollaries the wiki
   derives become `theorem : Claim → abc`. The dependence on the paper then
   shows in the types.
4. **What stays informal.** Examples drawn as pictures, motivation and remarks.
   Numerical examples can often be checked by `decide` or `norm_num`.
5. **The module-system warning.** Mathlib asks importers to use Lean's module
   system (`module` at the top of the file). The generated files do not yet,
   so Lake warns once per file.
6. **Cost.** Mathlib's cache and its packages take about 8 GB on disk and each `lake build`
   loads it; checking the congruence note takes about a minute.

## Related approaches

Lean blueprints pair an informal LaTeX document with Lean declarations kept in
separate files, and draw the same kind of dependency graph. Verso writes
documents in Lean itself. Here the MDX notes stay the source of everything, and
the Lean is extracted from them, so the rest of the site works unchanged.
