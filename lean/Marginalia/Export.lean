import Marginalia.Attr

/-!
`#export_wiki "path"` writes, as JSON, every imported declaration tagged
`@[wiki "id"]`: the block id, the declaration's name, its statement and the
axioms it depends on. It runs in the ordinary elaborator, so statements are
printed with their usual notation. The wiki build reads the file to show each
block's Lean statement and fails on a proof that rests on `sorryAx`.
-/

open Lean Elab Command Meta

def describeWiki (id : String) (name : Name) : MetaM Json := do
  let info ← getConstInfo name
  let statement ← PrettyPrinter.ppSignature name
  let axioms ← collectAxioms name
  let kind := match info with
    | .defnInfo _ => "def" | .thmInfo _ => "theorem" | .axiomInfo _ => "axiom" | _ => "other"
  return Json.mkObj [
    ("id", id), ("name", name.toString), ("kind", kind),
    ("statement", statement.fmt.pretty 80),
    ("axioms", toJson (axioms.map (·.toString)))]

elab "#export_wiki " path:str : command => do
  let env ← getEnv
  let mut tagged : Array (Name × String) := #[]
  for i in [:env.header.moduleNames.size] do
    for (name, id) in wikiAttr.ext.getModuleEntries env i do
      tagged := tagged.push (name, id)
  let sorted := tagged.qsort (fun a b => a.2 < b.2)
  let entries ← liftTermElabM <| sorted.mapM fun (name, id) => describeWiki id name
  IO.FS.writeFile path.getString ((Json.arr entries).pretty ++ "\n")
