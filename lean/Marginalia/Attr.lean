import Lean

/-!
The `marginalia` attribute links a declaration to the block of a note it formalizes:
`@[marginalia "congruence-respects-operations"] theorem …`.
-/

open Lean

syntax (name := marginalia) "marginalia " str : attr

initialize marginaliaAttr : ParametricAttribute String ←
  registerParametricAttribute {
    name := `marginalia
    descr := "the id of the block this declaration formalizes"
    getParam := fun _ stx => match stx with
      | `(attr| marginalia $id:str) => pure id.getString
      | _ => throwError "expected a block id: @[marginalia \"block-id\"]"
  }
