import Lean

/-!
The `wiki` attribute links a declaration to the block of the wiki it formalizes:
`@[wiki "congruence-respects-operations"] theorem …`.
-/

open Lean

syntax (name := wiki) "wiki " str : attr

initialize wikiAttr : ParametricAttribute String ←
  registerParametricAttribute {
    name := `wiki
    descr := "the id of the wiki block this declaration formalizes"
    getParam := fun _ stx => match stx with
      | `(attr| wiki $id:str) => pure id.getString
      | _ => throwError "expected a block id: @[wiki \"block-id\"]"
  }
