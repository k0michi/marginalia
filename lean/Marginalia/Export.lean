import Marginalia.Attr

/-!
`#export_blocks "path"` writes, as JSON, every imported declaration tagged
`@[marginalia "id"]`: the block id, the declaration's name, its statement, the
blocks it uses and the axioms it depends on. It runs in the ordinary elaborator, so statements are
printed with their usual notation. The site build fails on a proof that rests
on `sorryAx`.
-/

open Lean Elab Command Meta

/--
The blocks a declaration uses: the `@[marginalia]` declarations its statement and
proof mention, found by following the constants they contain. Constants from
the notes' modules without a tag (helper lemmas, notation, the auxiliary
definitions Lean makes) are followed through; Mathlib and Lean's own library
are not.
-/
partial def blockUses (name : Name) : MetaM (Array String) := do
  let env ← getEnv
  let fromNotes (c : Name) := match env.getModuleIdxFor? c with
    | some i => (`Notes).isPrefixOf env.header.moduleNames[i]!
    | none => false
  let rec visit (c : Name) (state : NameSet × Array String) : NameSet × Array String := Id.run do
    let (seen, found) := state
    if seen.contains c then return state
    let seen := seen.insert c
    if c != name then
      if let some id := marginaliaAttr.getParam? env c then
        return (seen, if found.contains id then found else found.push id)
    if c != name && !fromNotes c then return (seen, found)
    let some info := env.find? c | return (seen, found)
    info.getUsedConstantsAsSet.foldl (fun state d => visit d state) (seen, found)
  return (visit name ({}, #[])).2.qsort (· < ·)

def describeBlock (id : String) (name : Name) : MetaM Json := do
  let info ← getConstInfo name
  let statement ← PrettyPrinter.ppSignature name
  let axioms ← collectAxioms name
  let kind := match info with
    | .defnInfo _ => "def" | .thmInfo _ => "theorem" | .axiomInfo _ => "axiom" | _ => "other"
  return Json.mkObj [
    ("id", id), ("name", name.toString), ("kind", kind),
    ("statement", statement.fmt.pretty 80),
    ("uses", toJson (← blockUses name)),
    ("axioms", toJson (axioms.map (·.toString)))]

elab "#export_blocks " path:str : command => do
  let env ← getEnv
  let mut tagged : Array (Name × String) := #[]
  for i in [:env.header.moduleNames.size] do
    for (name, id) in marginaliaAttr.ext.getModuleEntries env i do
      tagged := tagged.push (name, id)
  let sorted := tagged.qsort (fun a b => a.2 < b.2)
  let entries ← liftTermElabM <| sorted.mapM fun (name, id) => describeBlock id name
  let file : System.FilePath := path.getString
  if let some dir := file.parent then IO.FS.createDirAll dir
  IO.FS.writeFile file ((Json.arr entries).pretty ++ "\n")
