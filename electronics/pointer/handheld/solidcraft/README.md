# Pointer handheld board, casing, and combined assembly — provisional SolidCraft 3D mockups

Status: **PROVISIONAL — design-assist visualizations, not fabrication authority.**
Derived 1:1 (mm) from [`../handheld-layout.json`](../handheld-layout.json) (the 2D mockup
in the parent folder is the source of truth for placement). Built with the SolidCraft
MCP tools in a headless session. `pointer-assembly.sc` combines both the handheld board
and the casing in one document (27 separate bodies) so the board can be seen inside the
shells and the ToF beam seen leaving through the back-shell hole. Only `Case_Front`
and `Case_Back` are intended to be 3D printed; `Case_Button` is a separate non-printed
thumb cap/plunger placeholder (purchased switch/actuator or cap, part TBD), and the
`Bolt_H1`–`H4` / `Nut_H1`–`H4` bodies are standard M2.5 hardware reference bodies, not
printed (see 3D printing notes).

## Files

| File | Bytes | What |
| --- | --- | --- |
| `pointer-handheld.sc` | 63632 | Native SolidCraft design (16 bodies) |
| `pointer-handheld.step` | 138994 | STEP export of the whole design |
| `pointer-handheld.stl` | 1513184 | Binary STL (tessellated, quick mesh viewing) |
| `views/top.png` | 30033 | Top view = front (F) side, page orientation; no sideways beam |
| `views/bottom-back.png` | 32592 | Bottom view = back (B) side; beam seen head-on as an amber disc |
| `views/back-iso.png` | 71609 | Isometric from below the board: back side, U3 and the −Z beam |
| `views/iso.png` | 76135 | Isometric from above |
| `views/tof-end.png` | 32972 | Left (−X) view: beam profile straight down from U3 |
| `views/usb-end.png` | 32385 | Right (+X) view: USB/grip end |
| `build-pointer-handheld.ts` | — | The exact `run_script` program used to build the board model |
| `pointer-casing.sc` | 175935 | Native SolidCraft design (11 bodies: 2 shells, plunger, 4 bolts, 4 nuts) |
| `pointer-casing.step` | 203103 | STEP export of the casing assembly |
| `pointer-casing.stl` | 7205984 | Binary STL of the casing assembly |
| `views/casing-top.png` | 33093 | Top = front shell outer face: 4 hex nuts, 7 mm button hole + proud plunger |
| `views/casing-button-detail.png` | 43255 | Close-up: amber thumb plunger 2.0 mm proud through the Ø7 hole |
| `views/casing-bottom-back.png` | 29701 | Bottom = back shell outer face: ToF hole and 4 hex bolt heads |
| `views/casing-iso.png` | 66114 | Isometric from above: front shell, split line, USB slot, proud plunger |
| `views/casing-back-iso.png` | 69902 | Isometric from below: back face, ToF hole, bolt heads |
| `views/casing-back-inside.png` | 88893 | Back shell interior only: bosses, ToF hole |
| `views/casing-usb-end.png` | 28059 | Right (+X) end: USB opening in the side wall |
| `views/casing-tof-end.png` | 63558 | Low angle at the ToF end: back face with ToF hole and split |
| `views/casing-tof-detail.png` | 82357 | Close-up of the ToF hole (Ø5) and neighbouring bolt heads |
| `build-pointer-casing.ts` | — | The exact `run_script` program used to build the casing |
| `pointer-assembly.sc` | 198939 | Native SolidCraft design (27 bodies: 16 handheld + 11 casing, separate, closed default) |
| `pointer-assembly.step` | 341114 | STEP export of the combined assembly (27 solids) |
| `pointer-assembly.stl` | 8719084 | Binary STL of the combined assembly (174380 triangles) |
| `views/assembly-iso.png` | 65129 | Closed assembly isometric: bolted shells, 4 hex nuts, proud button, USB slot; beam tip below |
| `views/assembly-back-iso.png` | 68520 | Closed assembly from below: bolt heads and the amber ToF beam leaving the Ø5 hole |
| `views/assembly-beam-hole.png` | 96577 | Close-up of the Ø5 hole in the back shell with the beam emerging through it |
| `views/assembly-front-shell-open.png` | 92581 | `Case_Front`, `Case_Button` and nuts hidden: handheld inside `Case_Back` |
| `views/assembly-back-shell-open.png` | 79319 | `Case_Back` and fasteners hidden: handheld inside `Case_Front` seen from below |
| `build-pointer-assembly.ts` | — | The `run_script` program that builds both models together (27 bodies) |

All views (board, casing, and assembly) are 1400 × 900 PNGs rendered on GPU
(`renderer: "gpu"`).

## Coordinate mapping

Layout JSON is KiCad board frame (`+x` right/USB end, `+y` **down** the page). SolidCraft
is Y-up, Z-up, so the page is converted to a Y-up frame:

```
SolidCraft X = layout x - 80        (board centre at X = 0, +X = USB end)
SolidCraft Y = 27.5 - layout y      (+Y = layout page top)
SolidCraft Z = 0 at the board BACK face, +1.6 at the FRONT face
```

- Board slab: X ∈ [−80, 80], Y ∈ [−27.5, 27.5], Z ∈ [0, 1.6].
- **Front (KiCad F) side = +Z**, components sit at Z ≥ 1.6 (board front face).
- **Back (KiCad B) side = −Z**, U3 and its aperture sit at Z ≤ 0 (board back face).
- This is a coordinate conversion (y-down → Y-up), not a mirror of the board: the
  `top` view reproduces the layout page as drawn (top view looks down −Z at the F side).

## Bodies and assumed heights

All component footprints are the **courtyard** rectangles from the JSON; heights are
representative blockout values (not datasheet dimensions).

| Body | Layout ref | Side | Footprint (layout mm) | Z extent (mm) | Height assumption |
| --- | --- | --- | --- | --- | --- |
| `PCB` | board | — | 160 × 55 | 0 … 1.6 | 1.6 mm FR4, 2-layer, 4 × Ø2.8 NPTH |
| `U1_ESP32` | U1 | F | 103.725–156.275 × 20.225–49.775 | 1.6 … 11.7 | 8.5 header standoff + 1.6 DevKit PCB (+ WROOM can), 10.1 total |
| `U1_USB` | U1 USB | F | at +X edge (X 76.275–80, Y −11 … −4) | 8.9 … 11.5 | micro-USB-class shell, 7 × 2.6 block at module level |
| `SW1_Button` | SW1 | F | 12 × 12 at origin (83, 35) | 1.6 … 6.6 | 12 mm tactile body, 5 mm |
| `SW1_Cap` | SW1 | F | Ø6 at (83, 35) | 6.6 … 8.1 | Raised thumb cap, 1.5 mm |
| `U2_IMU` | U2 | F | 45.725–67.275 × 25.225–41.775 | 1.6 … 9.6 | GY-521 module, 8.0 mm |
| `U4_Mag` | U4 | F | 45.725–67.275 × 2.225–17.775 | 1.6 … 9.6 | GY-271 module, 8.0 mm |
| `U3_ToF` | U3 | **B** | 12.725–33.275 × 20.225–33.775 | −8.0 … 0 | CJMCU-531 module, 8.0 mm behind the board |
| `U3_Aperture` | U3 | B | Ø5 at (23, 27) | −9.0 … −8.0 | Optical window on the outer face, 1.0 mm proud |
| `ToF_Beam` | beam | B | cone base at the aperture, axis −Z | −39.0 … −9.0 | 30 mm long, 12.5° half angle, amber, 35 % opacity |
| `C1`, `C2`, `C3` | C1–C3 | F | courtyards | 1.6 … 5.6 | 100 nF disc, 4.0 mm |
| `C4` | C4 | F | courtyard | 1.6 … 12.6 | 100 µF radial, 11.0 mm |
| `R1`, `R2` | R1, R2 | F | courtyards | 1.6 … 4.1 | Axial resistor lying flat, 2.5 mm (DNP) |

The PCB carries four Ø2.8 mm non-plated through holes (M2.5 clearance) at H1–H4, the
same centres as the casing bosses/bolts (see the Casing section).

The ToF beam cone is a **direction marker only**: it starts at the back-side optical
aperture and expands away from the board along −Z with the JSON's 12.5° half angle and
30 mm length. It is not measured data.

## Casing

`pointer-casing.sc` is the casing-only assembly (the PCB and components are a separate
design; `pointer-assembly.sc` holds both together, see Combined assembly). It is a
two-shell clamshell bolted through the board:

- **Split at the PCB mid-plane Z = 0.8.** `Case_Front` covers the front (+Z) side,
  `Case_Back` the back (−Z) side; each is a hollow tray open at the split, so the two
  shells close around the board edge.
- **Outer envelope** X [−83, 83] × Y [−30.5, 30.5] (166 × 61 mm), Z [−12, 15.6] for the
  casing alone (27.6 mm). With bolts/nuts Z extends to [−13.6, 17.6] (31.2 mm).
- **Inner cavity** X [−81, 81] × Y [−28.5, 28.5] → 1.0 mm clearance to the board edges.
- **Walls 2.0 mm:** front top Z 13.6–15.6, back Z −12 … −10, sides 2.0 mm all round.
  The front interior clears the tallest front part (`C4`, top Z 12.6) by 1.0 mm; the
  back interior clears the ToF aperture bottom (Z −9) by 1.0 mm.
- **PCB mounting H1–H4** (layout x, y → SolidCraft X, Y): (10,10)→(−70,17.5),
  (150,10)→(70,17.5), (10,45)→(−70,−17.5), (157.2,52.2)→(77.2,−24.7). Each shell has a
  Ø4.4 boss on the PCB face and a Ø2.8 through hole coaxial with the PCB hole:
  front boss Z 1.6 … 13.6 joined to the top wall, hole Z 1.6 … 15.6; back boss
  Z 0 … −10 joined to the back wall, hole Z −12 … 0. H4's boss (Ø4.4) stays 0.395 mm
  clear of the U1 courtyard corner (2.595 mm centre distance).
- **Fasteners:** 4 × M2.5 hex bolts + 4 × M2.5 hex nuts, modelled as separate bodies.
  Hex across flats 4.0 mm (across corners 4.619 mm), head 1.6 mm on the back outer face
  (Z −13.6 … −12), nut 2.0 mm on the front outer face (Z 15.6 … 17.6), shank Ø2.5 from
  Z −12 to 17.6 (29.6 mm under the head; an M2.5 × 30 bolt protrudes 0.4 mm, the exact
  required length is 29.6 mm). The nut is modelled with a Ø2.6 bore; the M2.5 thread is
  not modelled.
- **ToF beam hole:** Ø5 through the back wall at SolidCraft (−57, 0.5), Z −12 … −10,
  coaxial with the U3 optical aperture (Ø5 at Z −9 … −8).
- **USB opening** in the `Case_Front` +X side wall: X 81 … 83, Y [−11.5, −3.5],
  Z [8.4, 12.0] (USB block Y −11 … −4, Z 8.9 … 11.5 → 0.5 mm all round).
- **Button access:** Ø7 hole in the front top wall at (3, −7.5) (layout 83, 35).
  `Case_Button` is a separate Ø5.5 thumb plunger placeholder from the SW1 cap top
  (Z 8.1) to Z 17.6 — **2.0 mm proud** of the front outer face (Z 15.6) and level with
  the hex nut tops — with 0.75 mm radial clearance in the hole. It is a non-printed
  placeholder for the chosen purchased switch/actuator or cap (part TBD), not a
  mechanism; a spring/return is not modelled.
- **Appearances (blockout):** `Case_Front` `#2f353d` dark, `Case_Back` `#9aa3ad` light
  grey (contrasting so the split reads), `Case_Button` `#f59e0b` amber,
  bolts/nuts `#c8ccd0` metallic. Only `Case_Front` and `Case_Back` are intended to be
  3D printed (polymer/process TBD). `Case_Button` is a separate non-printed thumb
  cap/plunger placeholder (purchased switch/actuator or cap, part TBD); bolts/nuts are
  standard M2.5 hardware reference bodies, not printed. Colours are visual only.

| Body | Qty | Extent (SolidCraft mm) | Volume each (mm³) |
| --- | --- | --- | --- |
| `Case_Front` | 1 | X −83…83, Y −30.5…30.5, Z 0.8…15.6 | 31920.065 |
| `Case_Back` | 1 | X −83…83, Y −30.5…30.5, Z −12…0.8 | 30158.981 |
| `Case_Button` | 1 | Ø5.5 at (3, −7.5), Z 8.1…17.6 | 225.704 |
| `Bolt_H1` … `Bolt_H4` | 4 | hex head Z −13.6…−12, Ø2.5 shank to Z 17.6 | 167.469 |
| `Nut_H1` … `Nut_H4` | 4 | hex Z 15.6…17.6 with Ø2.6 bore | 17.094 |

## Combined assembly

`pointer-assembly.sc` contains the handheld board and the casing in **identical
coordinates** as 27 separate named bodies — no bodies are merged or booleaned:

- 16 handheld bodies from `pointer-handheld.sc`: `PCB` (4 × Ø2.8 mounting holes),
  `U1_ESP32`, `U1_USB`, `SW1_Button`, `SW1_Cap`, `U2_IMU`, `U4_Mag`, `C1`, `C2`, `C3`,
  `C4`, `R1`, `R2`, `U3_ToF`, `U3_Aperture`, `ToF_Beam`.
- 11 casing bodies from `pointer-casing.sc`: `Case_Front`, `Case_Back`, `Case_Button`,
  `Bolt_H1`…`Bolt_H4`, `Nut_H1`…`Nut_H4`.

The saved file opens in the **closed assembled position** with all 27 bodies visible and
the 8 bolt/nut sketches hidden. Every body is a standalone top-level body: hide or move
`Case_Front` (and `Case_Button`/nuts) to see the handheld sitting in `Case_Back`, or hide
`Case_Back` and the fasteners to see it in `Case_Front`. The bolts pass through the PCB
holes H1–H4 and the shell bosses; the ToF beam leaves U3's aperture, passes through the
Ø5 back-shell hole and extends down to Z −39. The combined document is a viewing and
fit-check aid only — print the two shells `Case_Front` and `Case_Back` separately; the
`Case_Button` cap/plunger placeholder and fasteners are not printed (see 3D printing
notes). Total volume and bbox:

- **27 bodies, 104153.212 mm³** = handheld 41110.210 + casing 63043.002 mm³ (exact sum).
- **Assembly bbox** X [−83, 83], Y [−30.5, 30.5], Z [−39, 17.6] (the beam sets Z min;
  the casing/nuts set Z max).

The five assembly views are: `assembly-iso.png` (closed from above, USB slot visible),
`assembly-back-iso.png` and `assembly-beam-hole.png` (back shell and beam through the
Ø5 hole), `assembly-front-shell-open.png` (front shell, button and nuts hidden — board
in `Case_Back`), and `assembly-back-shell-open.png` (back shell and fasteners hidden —
board, U3 and beam in `Case_Front` from below).

## 3D printing notes

- **Printed parts:** only `Case_Front` and `Case_Back` are to be 3D printed.
  `Case_Button` is a separate non-printed thumb cap/plunger placeholder (purchased
  switch/actuator or cap, part TBD). `Bolt_H1`–`Bolt_H4` and `Nut_H1`–`Nut_H4` in
  `pointer-casing.sc` and `pointer-assembly.sc` are standard M2.5 hardware reference
  bodies, not printed.
- **Material/process:** for the printed shells, not selected (PLA, PETG or resin are
  options only). Material properties, print shrinkage and dimensional tolerances are
  unverified; no shrink compensation or tolerance test prints have been done.
- **Orientation/printability:** both shells are open trays. Print `Case_Front` with its
  outer top face on the bed (walls and the Ø4.4 bosses rise vertically; the Ø7 button
  hole and the front-shell Ø2.8 bolt holes are vertical). Print `Case_Back` with its
  outer back face on the bed (walls and bosses rise vertically; the Ø5 ToF hole and the
  back-shell Ø2.8 bolt holes are vertical). No supports should be needed for the
  vertical walls/bosses. With `Case_Front` outer-top-face down, the 8 × 3.6 mm USB slot
  spans 3.6 to 7.2 mm above the bed, so its 8 mm-wide unsupported upper lintel/bridge
  forms at 7.2 mm above the bed and may need bridging/support or cleanup. `Case_Button`
  is not printed: it is a separate purchased switch/actuator or cap placeholder (part
  TBD); its Ø5.5 × 9.5 mm geometry is a placeholder for the chosen switch/actuator —
  check fit in the Ø7 hole and the 2.0 mm protrusion (no retention feature or spring
  is modelled). There are no fillets, draft, lip/register, gasket relief or thread
  inserts.
- **Clearances/post-processing:** walls are 2.0 mm; the Ø4.4 bosses leave a **0.8 mm
  radial wall** around the Ø2.8 shell bolt holes, so printed bolt holes may come out
  undersized depending on printer/tolerance and may need drilling or reaming for M2.5
  bolts. The `Case_Button` placeholder's 0.75 mm radial clearance in the Ø7 hole and
  the 1.0 mm board-edge cavity clearance are generous. After printing, check the Ø5 ToF hole
  remains clear of the beam cone (design radial gap 0.8349 mm at the outer face and
  1.2783 mm at the inner face). Physical fit and hardware remain unverified/provisional.

## Check results (real SolidCraft results)

Board model:

- Build: `run_script`, 28 commands, all `ok`; per-step expectations and the final
  `expect({bodies: 16, volume_mm3: 41110.21})` passed.
- `measure {}`: 16 bodies, total volume **41110.210 mm³** (39.408 mm³ less than the
  previous 41149.618; analytic 4 × Ø2.8 through 1.6 mm = 39.411, the rest is cylinder
  tessellation. SolidCraft's `mass_g` uses a default density and is not meaningful for
  this mixed-material mockup).
- Board bbox measured: min [−80, −27.5, 0], max [80, 27.5, 1.6] → **160 × 55 × 1.6** ✓;
  `PCB` volume 14040.592 mm³.
- `inspect.holes {body: "PCB"}`: 4 holes, Ø2.8, depth 1.6, `through: true`, centres
  (−70, 17.5), (70, 17.5), (−70, −17.5), (77.2, −24.7); `body_topology` shows a r1.4
  cylinder at each. Overall design bbox unchanged: X [−80, 80], Y [−27.5, 27.5],
  Z [−39, 12.6].
- All component bodies, the ToF aperture and the beam are unchanged from the previous
  build (same placements; the volume difference is exactly the four hole volumes).
- `U1_ESP32` bbox: X [23.725, 76.275], Y [−22.275, 7.275], Z [1.6, 11.7]
  ↔ layout x [103.725, 156.275], y [20.225, 49.775] ✓
- `SW1_Button` bbox: X [−3, 9], Y [−13.5, −1.5] ↔ layout x [77, 89], y [29, 41]
  (12 mm body; the JSON courtyard is (76.725, 28.725)–(89.275, 41.275));
  `SW1_Cap` Ø6 at (3, −7.5) ↔ layout (83, 35).
- Button-to-ESP32 courtyard gap: SW1 courtyard X max 9.275 → U1 courtyard X min 23.725
  = **14.45 mm** ✓ (matches JSON `button_to_esp32_gap`, horizontal now). Body-to-body gap
  is 14.725 mm because the button body (12 mm) is smaller than its 12.55 mm courtyard.
- Bottom edge margins: clear board below the button, board Y min −27.5 − SW1 courtyard
  Y min −13.775 = **13.725 mm** ✓ (JSON `bottom_edge_margin`); U1 courtyard to board
  edge = **5.225 mm** ✓ (JSON `u1_bottom_edge_margin`).
- `C4` bbox: X [30.225, 35.775], Y [18.725, 24.275] ↔ layout x [110.225, 115.775],
  y [3.225, 8.775] ✓; `R1`/`R2` bboxes ↔ layout courtyards ✓.
- `U2_IMU` bbox: X [−34.275, −12.725], Y [−14.275, 2.275] ↔ layout x [45.725, 67.275],
  y [25.225, 41.775] ✓; `U4_Mag` X [−34.275, −12.725], Y [9.725, 25.275] ✓.
- `U3_ToF` bbox: X [−67.275, −46.725], Y [−6.275, 7.275], Z [−8, 0]
  ↔ layout x [12.725, 33.275], y [20.225, 33.775], **on the back side** ✓;
  `U3_Aperture` Ø5 at (−57, 0.5), Z [−9, −8].
- `ToF_Beam` bbox: X [−64.6508, −49.3492], Y [−7.1508, 8.1508], Z [−39, −9] → axis exactly
  −Z from the aperture at (−57, 0.5), no in-plane component ✓
- Interference: full check → **count 0**, 16 bodies checked, `unchecked: []`,
  `budget_exceeded: false`, `truncated: false`. Every component only **touches** its
  mounting face, and the beam starts at the aperture face without entering U3.
- Antenna keep-out (X [21, 30.5], Y [−21.5, 6.5], F side): no body other than `U1_ESP32`
  itself overlaps it.
- Ergonomic cues: grip region (x 75–160, y 18–55) maps to X [−5, 80], Y [−27.5, 9.5];
  thumb-button zone centre maps to (3, −7.5) r 13; U3 sits at X ≤ −46.7, far left,
  outside the grip; the USB block is at the +X edge.

Casing:

- Build: `run_script`, 60 commands, all `ok`; `expect({bodies: 11, volume_mm3: 63043.002,
  bbox …})` passed. Every cut step's delta changed a body (cavity −118195.2 and
  −99727.2, holes, bosses +182.464 / +152.053 each), so no cutout missed.
- `measure {}`: 11 bodies, total **63043.002 mm³** (analytic 63043.002; the hex
  prisms are exact, the Ø cylinders tessellate a few thousandths small). Per body in
  the Casing table above. The button change (Z 16.0 → 17.6) adds 38.013 mm³
  (`Case_Button` 225.704 mm³).
- Bboxes: `Case_Front` [−83, −30.5, 0.8] … [83, 30.5, 15.6]; `Case_Back`
  [−83, −30.5, −12] … [83, 30.5, 0.8]; `Case_Button` [0.25, −10.25, 8.1] … [5.75, −4.75, 17.6]
  (top 2.0 mm above the Z 15.6 front face and level with the Z 17.6 nut tops);
  each bolt head/nut spans 4.619 mm across corners and 4.0 mm across flats;
  assembly bbox [−83, −30.5, −13.6] … [83, 30.5, 17.6] (Z extent unchanged).
- Bolt holes: `inspect.holes` lists 4 × Ø2.8, `through: true`, depth 14 on `Case_Front`
  (H1–H4) and depth 12 on `Case_Back`, plus the Ø7 button hole (2 mm) and the Ø5 ToF
  hole (2 mm, centre (−57, 0.5)); `body_topology` shows r1.4 cylinders at H1–H4 in both
  shells, coaxial with the PCB holes, and the Ø4.4 bosses (r2.2) joined to the walls.
- ToF beam clearance (calculated from the 12.5° half angle, cone apex at Z −9,
  r = 1.0 mm there): at the wall inner face Z −10 the beam radius is **1.2217 mm**, at
  the outer face Z −12 **1.6651 mm**; against the Ø5 hole radius 2.5 mm that is
  **1.2783 / 0.8349 mm radial clearance**. A real cone was also built in a dry run and
  checked against the shells: interference **count 0** (design rolled back).
- Interference: `Case_Front`/`Case_Back`/`Case_Button` → **count 0** (3 bodies checked);
  full assembly → **count 0** across 11 bodies (18 candidate pairs, 5 cleared,
  `unchecked: []`, `truncated: false`); bolts against shells 0; nuts against shells 0.
  `inspect.clearance`: 0.15 mm shank-to-hole minimum; bolt heads and nuts sit at 0 mm
  distance (flat contact) on the outer faces. `Case_Button` (Ø5.5) sits in the Ø7
  hole with 0.75 mm radial clearance and does not interfere with either shell.
- Wall thickness: face-to-face measurements 2.0 mm for the front side wall, front top
  wall, back side wall and back wall. `inspect.thickness` global minimum is 0.701 mm on
  `Nut_H1` (hex wall at the bore, expected for an M2.5 nut), not a shell.
- Ray checks (`view.pick`): a ray up the beam axis from (−57, 0.5, −14) passes the ToF
  hole and first hits `Case_Front` at Z 13.6; 3.5 mm to the side it hits the back wall
  at Z −12. A ray (6, −7.5) downward passes the Ø7 button hole and hits `Case_Back` at
  Z −10. A ray from (84, −4, 10) along −X passes the USB slot and reaches the far inner
  wall at X −81; at Y −12 or Z 12.2 (outside the slot) it hits the outer wall at X 83.

- Renders: the 8 hex sketches are hidden (`browser.visibility {visible: false,
  folder: "sketches"}`) so no orange profile outlines draw over the bolts/nuts; the saved
  file keeps that state. After the button change all nine casing views were
  re-rendered clean (1400 × 900, GPU) and `casing-button-detail.png` was added.
  Reopening the saved file and re-measuring gives the same 11 bodies,
  63043.002 mm³, bbox [−83, −30.5, −13.6] … [83, 30.5, 17.6], the same hole groups
  and 0 interference, so hiding and the re-open changed no geometry. `inspect.holes`
  is unchanged: front 4 × Ø2.8 through (depth 14) + Ø7 (2 mm), back 4 × Ø2.8 through
  (depth 12) + Ø5 ToF (2 mm). STL parse confirms bbox [−83, −30.5, −13.6] …
  [83, 30.5, 17.6] with 144118 triangles; STEP re-exported at 203103 B.

Assembly:

- Build: `run_script` from `build-pointer-assembly.ts`, **88 commands, all `ok`**;
  final `expect({bodies: 27, volume_mm3: 104153.212326, tol: 0.002, bbox …})` passed
  (console: handheld 41110.209999 mm³, casing 63043.002 mm³, total 104153.212326 mm³).
- `measure {}` after reopen: **27 bodies, total 104153.212326 mm³**, bbox
  [−83, −30.5, −39] … [83, 30.5, 17.6]. Volume equals the sum of the two source files
  exactly; per-body comparison against `pointer-handheld.sc` (16 bodies) and
  `pointer-casing.sc` (11 bodies) found all 27 names present and **zero volume/bbox
  mismatches** (all volumes and bounds identical to 1e-6 mm / mm³). `ToF_Beam` keeps
  its full shape: X [−64.651, −49.349], Y [−7.151, 8.151], Z [−39, −9], volume
  2110.716 mm³; `PCB` 14040.592 mm³; `Case_Front` 31920.065 mm³; `Case_Back`
  30158.981 mm³; `Case_Button` 225.704 mm³.
- Holes: `inspect.holes` on `PCB` → 4 × Ø2.8 through (depth 1.6); `Case_Front` →
  4 × Ø2.8 through (depth 14) + Ø7 (depth 2); `Case_Back` → 4 × Ø2.8 through
  (depth 12) + Ø5 ToF (depth 2) — identical to the separate models.
- **Interference: `inspect.interference {}` → count 0**, 27 bodies checked,
  `unchecked: []`, `truncated: false`. All contacts are flat/touching (components on
  the PCB faces, beam at the aperture face, shells at Z 0.8, bolt heads/nuts on the
  outer shell faces, shanks in holes and nut bores).
- **ToF beam through the Ø5 hole:** `inspect.clearance {nearest: 5, clearance: 2}`
  reports `ToF_Beam` ↔ `Case_Back` nearest clearance **0.8151 mm**, `overlaps: []`,
  `unchecked: []`; `ToF_Beam` ↔ `U3_Aperture` 0 mm (flat contact at the Z −9 aperture
  face), ↔ `U3_ToF` 1.0 mm, ↔ `PCB` 9.0 mm, ↔ `Case_Front` 21.06 mm. The analytic
  radial gap at the hole faces is still 1.2783 mm (Z −10, beam radius 1.2217) and
  0.8349 mm (Z −12, beam radius 1.6651) against the Ø5 (r 2.5) hole. `view.pick`
  against `Case_Back`: a ray along the beam axis from (−57, 0.5, −45) toward +Z
  misses (passes the hole); a parallel ray 2.6 mm off-axis at (−54.4, 0.5, −45) hits
  `Case_Back` at [−54.4, 0.5, −12] (depth 33).
- Shell independence / proof views: hiding `Case_Front`, `Case_Button`, `Nut_H1`–`Nut_H4`
  (6 bodies) exposed the handheld inside `Case_Back` (`assembly-front-shell-open.png`);
  restoring them and hiding `Case_Back`, `Bolt_H1`–`Bolt_H4`, `Nut_H1`–`Nut_H4`
  (9 bodies) exposed the handheld inside `Case_Front` from below
  (`assembly-back-shell-open.png`); all bodies were restored visible afterwards. On
  reopening `pointer-assembly.sc`, all 27 bodies report `visible: true`, the 8
  bolt/nut sketches report `visible: false`, and interference remains 0.
- Exports: `pointer-assembly.step` 341114 B with **27** `MANIFOLD_SOLID_BREP` solids;
  `pointer-assembly.stl` 8719084 B, **174380 triangles**, bbox [−83, −30.5, −39] …
  [83, 30.5, 17.6] (the only STL warning is the same benign 25.03° bound on `PCB`).
- Renders: five `assembly-*.png` views, all 1400 × 900, GPU, clean (sketches hidden),
  visually inspected: closed iso shows shells/nuts/proud cap/USB slot; back-iso and
  beam-hole show the amber beam leaving the Ø5 hole; the two open views show the
  handheld inside each shell, respectively.

## Save / export / screenshot commands

Run through the SolidCraft MCP in a headless session (no window, no focus change):

```
call_command file.new    {name: "pointer-handheld-3d"}
run_script               {source: build-pointer-handheld.ts}
call_command file.save   {path: "electronics/pointer/handheld/solidcraft/pointer-handheld.sc", overwrite: true}
call_command file.export {path: "electronics/pointer/handheld/solidcraft/pointer-handheld.step", overwrite: true}
call_command file.export {path: "electronics/pointer/handheld/solidcraft/pointer-handheld.stl",  overwrite: true}
screenshot {source: "model", view: "top",    grid: false, axes: false, width: 1400, height: 900,
            path: "electronics/pointer/handheld/solidcraft/views/top.png"}
screenshot {source: "model", view: "bottom", ... path: ".../views/bottom-back.png"}
screenshot {source: "model", view: "iso",    ... path: ".../views/iso.png"}
screenshot {source: "model", view: "left",   ... path: ".../views/tof-end.png"}
screenshot {source: "model", view: "right",  ... path: ".../views/usb-end.png"}
screenshot {source: "model", grid: false, axes: false, width: 1400, height: 900,
            camera: {target: [-30, 0, -8], yaw: 0.6, pitch: -0.6, distance: 230},
            path: ".../views/back-iso.png"}

call_command file.new    {name: "pointer-casing"}
run_script               {source: build-pointer-casing.ts}
call_command file.export {path: "electronics/pointer/handheld/solidcraft/pointer-casing.step", overwrite: true}
call_command file.export {path: "electronics/pointer/handheld/solidcraft/pointer-casing.stl",  overwrite: true}
# hide the 8 hex sketches: their profiles otherwise draw as orange rings over the bodies
call_command browser.visibility {visible: false, folder: "sketches"}
screenshot {source: "model", view: "top",    ... path: ".../views/casing-top.png"}
screenshot {source: "model", camera: {target: [3, -7.5, 16.8], yaw: 0.9, pitch: 0.45, distance: 45},
            ... path: ".../views/casing-button-detail.png"}
screenshot {source: "model", view: "bottom", ... path: ".../views/casing-bottom-back.png"}
screenshot {source: "model", view: "iso",    ... path: ".../views/casing-iso.png"}
screenshot {source: "model", view: "right",  ... path: ".../views/casing-usb-end.png"}
screenshot {source: "model", camera: {target: [0, 0, -2], yaw: 0.7, pitch: -0.7, distance: 260},
            ... path: ".../views/casing-back-iso.png"}
screenshot {source: "model", camera: {target: [-45, 0, -6], yaw: 2.3, pitch: -0.55, distance: 260},
            ... path: ".../views/casing-tof-end.png"}
screenshot {source: "model", camera: {target: [-57, 0.5, -11], yaw: 2.3, pitch: -0.6, distance: 120},
            ... path: ".../views/casing-tof-detail.png"}
# inside view: also hide Case_Front, Case_Button and the fasteners
call_command browser.visibility {visible: false, items: ["Case_Front", "Case_Button", "Bolt_H1", "Bolt_H2", "Bolt_H3", "Bolt_H4", "Nut_H1", "Nut_H2", "Nut_H3", "Nut_H4"]}
screenshot {source: "model", camera: {target: [0, 0, -4], yaw: 0.6, pitch: 0.55, distance: 240},
            ... path: ".../views/casing-back-inside.png"}
# restore the bodies only; browser.show_all would show the sketches again
call_command browser.visibility {visible: true, items: ["Case_Front", "Case_Button", "Bolt_H1", "Bolt_H2", "Bolt_H3", "Bolt_H4", "Nut_H1", "Nut_H2", "Nut_H3", "Nut_H4"]}
call_command file.save   {path: "electronics/pointer/handheld/solidcraft/pointer-casing.sc", overwrite: true}

call_command file.new    {name: "pointer-assembly"}
run_script               {source: build-pointer-assembly.ts}
# hide the 8 hex sketches before saving so the file reopens clean
call_command browser.visibility {visible: false, folder: "sketches"}
call_command file.save   {path: "electronics/pointer/handheld/solidcraft/pointer-assembly.sc", overwrite: true}
call_command file.export {path: "electronics/pointer/handheld/solidcraft/pointer-assembly.step", overwrite: true}
call_command file.export {path: "electronics/pointer/handheld/solidcraft/pointer-assembly.stl",  overwrite: true}
screenshot {source: "model", view: "iso", ... path: ".../views/assembly-iso.png"}
screenshot {source: "model", camera: {target: [-35, 0, -12], yaw: 0.7, pitch: -0.42, distance: 270},
            ... path: ".../views/assembly-back-iso.png"}
screenshot {source: "model", camera: {target: [-57, 0.5, -13], yaw: 2.35, pitch: -0.28, distance: 105},
            ... path: ".../views/assembly-beam-hole.png"}
# proof: hide front shell, button and nuts so the board shows inside Case_Back
call_command browser.visibility {visible: false, items: ["Case_Front", "Case_Button", "Nut_H1", "Nut_H2", "Nut_H3", "Nut_H4"]}
screenshot {source: "model", camera: {target: [0, 0, 3], yaw: 0.85, pitch: 0.72, distance: 300},
            ... path: ".../views/assembly-front-shell-open.png"}
call_command browser.visibility {visible: true, items: ["Case_Front", "Case_Button", "Nut_H1", "Nut_H2", "Nut_H3", "Nut_H4"]}
# proof: hide back shell and fasteners so the board shows inside Case_Front
call_command browser.visibility {visible: false, items: ["Case_Back", "Bolt_H1", "Bolt_H2", "Bolt_H3", "Bolt_H4", "Nut_H1", "Nut_H2", "Nut_H3", "Nut_H4"]}
screenshot {source: "model", camera: {target: [-15, 0, -3], yaw: 0.7, pitch: -0.62, distance: 300},
            ... path: ".../views/assembly-back-shell-open.png"}
call_command browser.visibility {visible: true, items: ["Case_Back", "Bolt_H1", "Bolt_H2", "Bolt_H3", "Bolt_H4", "Nut_H1", "Nut_H2", "Nut_H3", "Nut_H4"]}
call_command file.save   {path: "electronics/pointer/handheld/solidcraft/pointer-assembly.sc", overwrite: true}
```

Results: board `.sc` 63632 B, `.step` 138994 B, `.stl` 1513184 B, six PNGs
30033–76135 B; casing `.sc` 175935 B, `.step` 203103 B, `.stl` 7205984 B, nine PNGs
28059–88893 B; assembly `.sc` 198939 B, `.step` 341114 B, `.stl` 8719084 B, five PNGs
65129–96577 B. Paths in the MCP calls are relative to the repository root and resolved
inside the `solidcraft` output folder; all are portable/relative.

## MCP / SolidCraft notes

- `screenshot` accepts a `path` parameter that persists the PNG; without it the image
  only lives in the reply. `grid: false, axes: false` keeps the Z = 0 ground grid from
  cutting through the board.
- The camera convention: `{yaw, pitch, distance}` with a **negative pitch** puts the
  camera below the board; the standard `iso` view has a positive pitch.
- `file.export` needs `overwrite: true` when the file already exists; the dedicated
  `file.export_step`/`file.export_stl` take no `overwrite`, so use `file.export`.
  `screenshot` overwrote existing PNGs without complaint.
- An analysis overlay stays in the viewport: a screenshot taken after
  `inspect.thickness` renders its dark-blue/yellow/hatched shading, not the appearances.
  Clear it with `inspect.thickness {clear: true}` before rendering.
- Sketch profiles draw over the bodies as orange outlines even when the body made from
  them is hidden (and they float where hidden fastener sketches are). Hide them with
  `browser.visibility {visible: false, folder: "sketches"}`; the saved file keeps them
  hidden (verified by reopening `pointer-casing.sc`). `browser.show_all` shows them
  again, so restore bodies individually instead.
- `solid.box` `corner` is the **minimum** corner; `solid.cylinder`/`solid.cone` take
  `base` (bottom centre) plus `axis`, not a centre. Hex prisms are
  `sketch.polygon.circumscribed {sides: 6, diameter: <across flats>}` + `solid.extrude`;
  measured, the Ø4.0 result is 4.0 mm across flats (Y) and 4.619 mm across corners (X).
- `run_script` strips TS types and refuses `**`; powers use `Math.pow`.
- `file.new` then `run_script` built the 27-body assembly in one program (88
  commands). `doc.open` was used to compare the 27 assembly bodies against the saved
  board and casing files. `browser.visibility` body states were restored individually
  before the final save (only the 8 sketches stay hidden); the reopened file has all
  27 bodies visible. `inspect.clearance` reports nearest per-body distances with
  `nearest` / `clearance`; `view.pick` with `bodies: ["Case_Back"]` and two rays
  proved the Ø5 hole is open on the beam axis.
- No errors were encountered in these builds; renderer was `gpu` for every view.

## Open mechanical assumptions / risks

1. **Heights are blockout values**, not datasheet dimensions (headers, module stack,
   button cap). Revisit when the real parts are chosen.
2. **Button reachability:** the Ø5.5 plunger (`Case_Button`) is a separate non-printed
   thumb cap/plunger placeholder (purchased switch/actuator or cap, part TBD), not a
   printed part. Its Ø5.5 × 9.5 mm geometry reaches Z 17.6 — 2.0 mm proud of the front
   shell face (Z 15.6) and level with the hex nut tops — above the U1 module top
   (Z 11.7), so the thumb can press it. Its bottom rests on the assumed SW1 cap top
   (Z 8.1); no spring or return is modelled, and the chosen actuator/cap must be
   checked for fit in the Ø7 hole and the 2.0 mm protrusion.
3. **ToF geometry:** the aperture is modeled on U3's outer (−Z) face and the beam cone
   starts there along −Z. The current layout JSON gives `direction: [0, 0, -1]`
   (out of the back face). The beam's 30 mm length dominates the model's Z extent
   (−39 … 12.6) and is a directional marker, not a field-of-view claim. The aperture
   centre is at Y = +0.5: the layout origin (23, 27) maps to +0.5. U3's actual body is
   Z −8 … 0, which is why the cone starts at Z = −9 (the optical window) rather than at
   the board back face Z = 0.
4. **USB connector** shape/type is illustrative; the USB version and connector are not
   pinned in the project, nor is the mating of the casing opening to a real plug.
5. **Casing is a provisional concept, not fabrication authority.** The two shells
   (`Case_Front`, `Case_Back`) are intended to be 3D printed (polymer/process TBD);
   `Case_Button` is a separate non-printed thumb cap/plunger placeholder (purchased
   switch/actuator or cap, part/material TBD, not printed), and the hex bolts/nuts are
   standard M2.5 hardware reference bodies, not printed. The shells, bosses, bolts,
   nuts and plunger are blockout geometry: no tolerances, print compensation, fillets,
   draft, radii or surface finish; no print material or process is selected and printed
   properties/tolerances are unverified; hex bolts/nuts/threaded inserts are unspecified
   (the nut is modelled with a Ø2.6 bore, no thread); the M2.5 × 30 bolt length is an
   assumption (29.6 mm is the exact under-head length). There is no gasket, sealing,
   vent, strain relief, cable exit detail or grip texture. The split is a plain butt
   joint with no lip or register. The two shells bolt through the PCB, so the PCB holes
   H1–H4 must stay at the agreed centres (they are also in the board model and the
   layout records). See 3D printing notes for orientation, post-processing and
   tolerance caveats.
6. The 2D layout is provisional and may still change; both models must be rebuilt from
   the updated JSON when it does (the build scripts hold the mapping and can be re-run
   on an empty design).
7. **Combined assembly is a viewing aid:** `pointer-assembly.sc` reuses the exact board
   and casing geometry with no mating features, joints or new hardware; the 27 bodies
   are independent and the saved state is closed. Hiding or moving bodies in SolidCraft
   is inspection only, and the ToF beam is still a direction marker, not measured data.
