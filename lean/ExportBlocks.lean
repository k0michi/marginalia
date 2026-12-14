import Notes
import Marginalia.Export

-- Run by npm run lean after lake build: writes every @[marginalia] declaration to build/declarations.json.
#export_blocks "build/declarations.json"
