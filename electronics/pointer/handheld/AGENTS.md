# Pointer handheld layout

Provisional hand-held mechanical layout and 1:1 printable ergonomic mockup for the pointer board. `handheld-layout.json` is the source of truth; `handheld-layout.md` explains it; `generate_mockup.py` regenerates the SVG/PDF; `check_layout.py` verifies geometry, zones, overlaps and the mockup's physical scale.

- Everything here is **provisional and not fabrication authority**.
- The parent KiCad board (`../pointer.kicad_pcb`) is re-laid out to this layout (160 x 55 mm) and reads this folder's `handheld-layout.json` as canonical geometry. Any change to the layout or electronics must update the JSON, mockup, SolidCraft model/renders, KiCad board, checks and docs in lockstep. Do not edit `../pointer.kicad_pcb` from this subfolder's tooling unless the task is a layout change.
- After any change, run `python3 check_layout.py` (from any directory) and keep the JSON, mockup and checks in lockstep.
- Paths in the scripts resolve relative to this file tree; keep them portable (no machine-specific absolute paths).
