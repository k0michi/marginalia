# Exploring a Lean-native Marginalia

Status: exploration on the branch `explore/lean-native`. Nothing here is merged.

## The problem

Proofs in the notes are written in Japanese, many of them by agents. The owner
cannot check every step of every proof, so a wrong proof can sit in the wiki
looking as trustworthy as a right one.

## The idea

Every proof is checked by Lean 4. The notes keep their statements and their
explanations, but a block counts as proved only when a Lean declaration proves
it and Lean accepts that proof without `sorry`.

What the owner then has to check shrinks from "is this proof right?" to "does
this Lean statement say the same thing as the Japanese statement?". Statements
are short; proofs are long. That is the trade.

## What the prototype does

```
lean/                         a Lake project, no Mathlib
  Marginalia/Attr.lean        @[wiki "block-id"]: links a declaration to a block
  Marginalia/Congruence.lean  4 blocks of number-theory/congruence formalized
  Marginalia/Export.lean      #export_wiki: writes the tagged declarations as JSON
  WikiExport.lean             building it writes lean/build/wiki.json
wiki/lean.ts                  the wiki build reads that file
```

- A declaration names the block it formalizes by its permanent block id:
  `@[wiki "congruence-respects-operations"] theorem ModEq.add_mul …`.
  The MDX notes do not change.
- `npm run lean` runs `lake build`. Lean checks every proof; the export lists
  each tagged declaration with its statement (printed with its notation) and
  the axioms it depends on (`collectAxioms`).
- `npm run build` reads the export and fails when a declaration names a block
  id that does not exist, when two declarations claim one block, or when a
  proof rests on `sorryAx`.
- Each formalized block shows a closed "Lean で検証済み" panel with the
  declaration's name and its Lean statement, so the two statements can be
  compared side by side.

Tried: adding a theorem proved by `sorry` makes Lean warn, the export records
`sorryAx`, and the wiki build stops with
`Marginalia.fake (block "residue-class") is proved with sorry`.

## Decisions to make

1. **Mathlib or not.** The prototype uses only Lean's core library: integer
   arithmetic, `omega` and `grind` were enough for congruences. Mathlib already
   has rings, polynomial rings, `ZMod`, p-adic integers and Witt vectors, so the
   notes on those could state their results as Mathlib's and prove little
   themselves. Its cached build takes several GB; this machine has about 9 GB
   free. Without Mathlib every definition is ours, which keeps statements easy
   to read but makes each proof much longer.
2. **Strictness.** Either every `Theorem`, `Proposition`, `Lemma` and
   `Corollary` must have a Lean proof (the build fails otherwise), or blocks are
   formalized gradually and the site marks which ones are. Gradual first, then
   strict per folder, seems workable.
3. **The Japanese proofs.** With Lean checking, a `Proof` becomes an
   explanation for the reader. It can stay, get shorter, or be replaced by
   pointing at the Lean proof.
4. **Definitions.** A `Definition` can be tagged by the Lean `def` or
   `structure` it corresponds to, as `congruence-modulo` is here. The owner then
   checks the definitions once, and every statement built on them inherits that
   check.
5. **Claims of unrefereed papers.** These cannot be proved. They fit Lean as a
   `def Claim : Prop` stating the paper's theorem, and the corollaries the wiki
   derives become `theorem : Claim → abc`. The dependence on the paper then
   shows in the types.
6. **What stays informal.** Examples drawn as pictures, motivation and remarks.
   Numerical examples can often be checked by `decide` or `norm_num`.
7. **CI.** The workflow would install elan, run `lake build` (with Mathlib's
   cache if used), then the usual checks. Today a missing export is silently
   treated as "nothing formalized"; strict mode would make it an error.

## Related approaches

Lean blueprints pair an informal LaTeX document with Lean declarations and
draw the same kind of dependency graph. Verso writes documents in Lean itself.
This prototype keeps the MDX notes as the source of the exposition and only
links blocks to Lean, so the rest of the site works unchanged.
