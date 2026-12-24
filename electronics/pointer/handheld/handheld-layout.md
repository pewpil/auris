# Handheld pointer layout (provisional)

Provisional, handheld mechanical layout for the Auris pointer board, with a
1:1 printable ergonomic mockup. **PROVISIONAL - not fabrication authority.**
The parent KiCad board (`../pointer.kicad_pcb`) has been re-laid out to this
layout (160 x 55 mm) and is verified clean (ERC 0, DRC 0 violations/unconnected/
schematic-parity, `../check_pcb.py` 0 failures); it reads this folder's
`handheld-layout.json` as the canonical geometry source. The mechanical envelope
remains provisional pending a physical fit check.

The previous board was 313 x 89 mm because the user's proportional markup was
mapped 1:1 from SVG units to millimetres. That mapping was erroneous for a
hand-held device. This record uses a provisional **160 x 55 mm** board instead,
with the same red/blue zone rules and the same component set.

## Files

| File | Role |
| --- | --- |
| `handheld-layout.json` | Canonical machine-readable layout: board outline, zones, ergonomics, every component (ref, value, footprint, side, origin, rotation, DNP, courtyard offsets and bounds), plus the mechanical `mounting_holes` (H1-H4) and the provisional two-shell `casing` record (envelope, openings, bosses, hex-bolt fasteners). |
| `handheld-layout.md` | This record: rationale, coordinates, checks, open items. |
| `generate_mockup.py` | Reproducible generator for the 1:1 SVG and PDF mockup (Python 3 standard library; PDF via headless `rsvg-convert`). |
| `handheld-mockup.svg` | Generated 1:1 mockup, A4 portrait, 1 SVG unit = 1 mm. |
| `handheld-mockup.pdf` | Generated A4 PDF (210 x 297 mm page) from the same SVG. |
| `check_layout.py` | Programmatic geometry, overlap, ergonomic and mockup-dimension checks. |
| `solidcraft/` | Separate 3D design-assist mockup derived from `handheld-layout.json` (SolidCraft `.sc`, STEP/STL, view PNGs); not produced by `generate_mockup.py` and not fabrication authority. It carries the two-shell casing model, kept in lockstep with the `casing` record here. |

## Board and zones

- Outline: rectangle `(0,0)`-`(160,55)` mm, 2 copper layers, 1.6 mm FR4.
- Coordinate frame: KiCad board frame in plan, `+x` right (USB end), `+y` down
  the drawn page, `+z` out of the front (F.Cu) face; `-z` out of the back (B.Cu)
  face. Origin `(0,0)` is the outline corner that prints at top-left. "Above"
  means smaller `y`.
- **Blue ToF zone** `x 10..36`, `y 18..36` mm on the **back** side: U3
  (CJMCU-531 / VL53L1X) only, optical face away from the hand.
- **Red zone** `x 38..157`, `y 2..53` mm on the **front** side: every non-ToF
  component, facing the user/hand side.
- The zones are disjoint, with a 2 mm gap between `x = 36` and `x = 38`.

## Ergonomic rationale

- **Hand-held, gripped at the right end.** The grip and hand-support region is
  `x 75..160`, `y 18..55`. The palm wraps the right end around the ESP32; the
  thumb reaches **left** onto the button, which sits left of the ESP32.
- **Button left of the ESP32.** SW1 is at `(83, 35)` (courtyard
  `x 76.725..89.275`, `y 28.725..41.275`); U1's left courtyard edge is
  `x 103.725`. The gap between them is **14.45 mm**, and their vertical ranges
  overlap, so SW1 sits directly beside U1.
- **Clear room below the button.** Below SW1 (same width, `y 41.275..55`) there
  is **13.725 mm** of clear board to the bottom edge, kept free of components
  for hand support so the pointer does not slip. It is not covered by the ESP32,
  which sits to the right (`x 103.725..156.275`).
- **ESP32 bottom margin.** U1's courtyard bottom is 5.225 mm above the board's
  bottom edge (`y = 55`), keeping the module clear of the board edge where the
  hand wraps.
- **Top-right strip.** The free area above U1 holds C4 at `(112, 6)`, R1 at
  `(112, 12)` and R2 at `(112, 17)` (R1/R2 DNP), all clear of U1's courtyard
  (top 20.225) and of the antenna keep-out (`x 101..110.5`, `y 21..49`).
- **ToF clear of the hands.** U3 is at the far left on the back side
  (`x 12.725..33.275`), forward of the grip at `x = 75`. The VL53L1X aperture
  faces out the back face, so the beam exits along the board normal
  (perpendicular to the board, `-z`) at `(23, 27)`, away from the front/hand
  side; it is out of the page in the plan views. Half-angle 12.5 deg and 30 mm
  length are provisional assumptions. For the intended grip posture (palm
  around the right end), the hand should not block the cone behind the board;
  that is an ergonomic assumption to confirm on the physical fit check.
- **USB at `+x`.** The ESP32 DevKit's USB connector is at the right edge
  (`U1` courtyard ends 3.725 mm before `x = 160`) for power, flashing and the
  host link.

## Component placement (mm, board frame)

All origins are footprint origins. Courtyards are the KiCad courtyard bounding
boxes (including stroke) taken from the real footprints in `../pointer.pretty/`
via `pcbnew`, not guessed.

| Ref | Value | Footprint | Side | Origin | Rot | DNP | Courtyard (x1,y1)-(x2,y2) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| U3 | CJMCU-531 (VL53L1X) | `CJMCU531_VL53L1X_Module` | B | 23.0, 27.0 | 180 | no | (12.725,20.225)-(33.275,33.775) |
| U1 | ESP32 DevKit V1 (30-pin) | `ESP32_DevKit_V1_30pin` | F | 130.0, 35.0 | 0 | no | (103.725,20.225)-(156.275,49.775) |
| SW1 | Tactile button 12 mm 4-leg | `SW_Push_4Leg_12mm` | F | 83.0, 35.0 | 0 | no | (76.725,28.725)-(89.275,41.275) |
| U4 | GY-271 (HMC5883L) | `GY271_HMC5883L_Module` | F | 56.5, 10.0 | 0 | no | (45.725,2.225)-(67.275,17.775) |
| U2 | GY-521 (MPU6050) | `GY521_MPU6050_Module` | F | 56.5, 33.5 | 0 | no | (45.725,25.225)-(67.275,41.775) |
| C3 | 100 nF | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 51.42, 23.0 | 0 | no | (50.345,21.425)-(54.995,24.575) |
| C1 | 100 nF | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 47.61, 46.5 | 0 | no | (46.535,44.925)-(51.185,48.075) |
| C2 | 100 nF | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 39.2, 38.0 | 0 | no | (38.125,36.425)-(42.775,39.575) |
| C4 | 100 uF 50 V | `CP_Radial_D5.0mm_P2.00mm` | F | 112.0, 6.0 | 0 | no | (110.225,3.225)-(115.775,8.775) |
| R1 | 4.7 k | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 112.0, 12.0 | 0 | **yes** | (110.925,10.475)-(120.695,13.525) |
| R2 | 4.7 k | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 112.0, 17.0 | 0 | **yes** | (110.925,15.475)-(120.695,18.525) |

Nearest-approach notes: U4 top courtyard is 0.225 mm inside the red zone's top
edge; C2 is 0.125 mm inside the red zone's left edge and 0.425 mm below the blue
zone; C3 bottom (24.575) is 0.65 mm above U2's top courtyard edge (25.225); SW1
is 14.45 mm left of U1 and 11.725 mm left of the antenna keep-out (x = 101); C4
top is 1.225 mm below the red zone's top edge; R2 bottom is 1.7 mm above U1's top
courtyard edge and 2.475 mm above the antenna keep-out's top edge (y = 21); U3's
right courtyard edge (33.275) is 41.725 mm left of the grip start (x = 75); the
area below the button (`x 76.725..89.275`, `y 41.275..55`) contains no
component. No same-side courtyards overlap. The mounting-hole courtyards are the Ø4.4 boss envelopes; the nearest is H4, 2.595 mm from the U1 courtyard (0.395 mm clear of its 2.2 mm boss radius).

## Mounting holes and casing (provisional)

The pointer gets a mating **two-shell casing** (front + back) fastened with **M2.5
hex-head bolts and hex nuts** (hex bolts, not screws). It is modelled in SolidCraft
under `solidcraft/` as design assist; the `casing` object in
`handheld-layout.json` is the geometry contract used by the PCB and the checks.
**Both are provisional and not fabrication authority.**

Frame: the layout frame used everywhere here (board `x 0..160` right/USB,
`y 0..55` down the page, `z` out of the front face; `z = 0` is the PCB back face
and `z = 1.6` the front face). The SolidCraft model uses
`X = x - 80`, `Y = 27.5 - y`, `Z = z` (mm).

### PCB mounting holes (mechanical NPTH)

| Ref | Origin (x, y) mm | Drill | Type | Purpose |
| --- | --- | --- | --- | --- |
| H1 | 10.0, 10.0 | 2.8 | NPTH | M2.5 hex-bolt clearance; Ø4.4 shell boss |
| H2 | 150.0, 10.0 | 2.8 | NPTH | M2.5 hex-bolt clearance; Ø4.4 shell boss |
| H3 | 10.0, 45.0 | 2.8 | NPTH | M2.5 hex-bolt clearance; Ø4.4 shell boss |
| H4 | 157.2, 52.2 | 2.8 | NPTH | M2.5 hex-bolt clearance; Ø4.4 shell boss; grip corner (1.4 mm hole edge to board edge, 2.60 mm centre to U1 courtyard) |

They use the project-local footprint `../pointer.pretty/MountingHole_2.8mm_M2_5.kicad_mod`
(one Ø2.8 NPTH pad, no net, no copper; courtyard = the Ø4.4 boss envelope). They
are mechanical parts, not electrical components: they have no net and sit outside
the red/blue component-zone rules (H2 happens to fall inside the red rectangle).
The GND pours clear them. The schematic carries four matching `MountingHole`
symbols (H1-H4, no pins), so ERC and schematic parity stay clean.

### Casing envelope (layout frame, mm)

| Item | x | y | z |
| --- | --- | --- | --- |
| Inner cavity | -1.0 .. 161.0 | -1.0 .. 56.0 | -10.0 .. 13.6 |
| Outer shell | -3.0 .. 163.0 | -3.0 .. 58.0 | -12.0 .. 15.6 |
| Front shell | (outer wall +x/±y) | | 0.8 .. 15.6, cavity 0.8 .. 13.6 |
| Back shell | (outer wall +x/±y) | | -12.0 .. 0.8, cavity -10.0 .. 0.8 |

- Wall thickness **2.0 mm**; **1.0 mm** board-edge clearance to the cavity on all
  four sides; shells mate at the PCB midplane **z = 0.8**.
- The cavity's z bounds clear the tallest front part (C4, top z = 12.6) and the U3
  aperture bottom (z = -9.0) by **1.0 mm** each (both heights are assumptions).
- **ToF beam hole** Ø5.0 through the back wall at (23, 27), z -12..-10
  (SolidCraft -57, 0.5). Modelled beam radius at the wall outer face is
  **1.665 mm** < 2.5 mm hole radius (cone from the aperture plane z = -9 with a
  1.0 mm aperture radius at 12.5° half-angle; aperture radius/plane are assumptions).
- **USB opening** in the front shell's +x wall: x 161..163, y 31..39
  (SolidCraft Y -11.5..-3.5), z 8.4..12.0.
- **Button opening** Ø7.0 in the front shell's top wall, centred on SW1 (83, 35),
  z 13.6..15.6; a separate case **button cap/plunger** Ø5.5 runs z 8.1..17.6 at
  the same centre, through the opening with 0.75 mm radial clearance and
  **protruding 2.0 mm** beyond the outer front face (z 15.6), level with the
  hex-nut tops (z 17.6).
- **Bosses**: four Ø4.4 bosses integral to the shells, from the PCB faces to the
  outer walls (front z 1.6..15.6, back z -12..0), with Ø2.8 through-holes at H1-H4.
- **Fasteners**: 4× M2.5 hex-head bolts + 4× M2.5 hex nuts. Provisional
  hardware: hex head 4.0 mm across flats (4.619 across corners), 1.6 mm high;
  hex nut 4.0 mm across flats, 2.0 mm high; shank Ø2.5; bolt length ~30 mm.
  Each bolt passes **back shell → PCB → front shell**, with the hex head on the
  outer back face (z -13.6..-12.0) and the hex nut on the outer front face
  (z 15.6..17.6). Shank needed = 27.6 mm (outer-face span) + 2.0 mm nut = 29.6 mm.
- The Ø4.4 bosses seat on the PCB faces; only the Ø2.8 hole and its 0.25 mm
  copper clearance are enforced. No separate mechanical copper keep-out is
  defined under the boss envelope: copper and pours may resume at ≥0.25 mm from
  the hole edge.
- **3D printing (shells only):** the two casing shells (`Case_Front`,
  `Case_Back`) are **intended to be 3D printed** (polymer; material/process
  TBD). The **button cap/plunger (`Case_Button`) is NOT printed**: it is a
  separate purchased/actuator part TBD, and the modelled Ø5.5 × 9.5 mm
  (z 8.1..17.6) cylinder is placeholder geometry — verify its diameter in the
  Ø7.0 opening (0.75 mm radial placeholder clearance) and the 2.0 mm
  protrusion when a part is chosen. The 4× M2.5 hex bolts and hex nuts are
  standard hardware and are not printed. Print notes (also in
  `handheld-layout.json` `casing.print_notes`): both shells are open trays,
  best printed with the outer face on the bed (no supports needed for vertical
  walls/bosses); the front shell USB slot (8 × 3.6 mm through the side wall)
  forms a short bridge/lintel that may need bridging or a small support;
  clearances/shrink are not adjusted (2.0 mm walls, Ø4.4 bosses with Ø2.8
  holes = 0.8 mm radial wall, 0.75 mm radial button clearance), the Ø2.8
  printed shell holes may need reaming/drilling for the M2.5 bolts, and no
  fillets, draft, lip, gasket or thread inserts are modelled. Print tolerances,
  finish and physical fit remain **open**.

## Regenerate and verify

From any directory (paths resolve relative to each script):

```sh
python3 electronics/pointer/handheld/generate_mockup.py   # SVG + PDF
python3 electronics/pointer/handheld/check_layout.py      # geometry + mockup checks
```

The generator asserts the page is A4 in millimetres, both board outlines are
160 x 55, the scale bar is 50 mm, the side-profile board is 80 x 0.8 mm (1:2),
and the out-of-page ToF aperture symbol sits at back-view `(23, 27)`; it also
decompresses the PDF object stream to verify the MediaBox.

The mockup shows both plan views at 1:1 with a 50 mm scale bar at the top right,
the SW1-left-of-ESP32 annotations (thumb arrow, 14.45 mm gap, 13.7 mm clear
below the button), the back-view ToF aperture at `(23, 27)` drawn with the
circle-and-dot out-of-page symbol plus the note "beam exits the back-side
aperture, normal to the board (out of page)", and a schematic 1:2 side-profile
inset showing the board edge, U3 on the back side at far left, the cone expanding
out the back (away from the front/hand side), and the hand/grip at the right end
clear of the cone.

Printing: **100% / actual size**, A4 portrait, no "fit to page" or scaling.
Measure the 50 mm scale bar at the top right after printing.

## Check results (verified)

`python3 check_layout.py` -> `Done; failures: 0` (140 PASS checks):

- board outline 160.00 x 55.00 mm at (0,0); 2 layers; 1.6 mm;
- U3 on B inside blue `(10,18)-(36,36)`; all 10 non-ToF parts on F inside red
  `(38,2)-(157,53)`; no front courtyard reaches the blue zone;
- no same-side courtyard overlaps;
- SW1 right 89.275 < U1 left 103.725 (gap 14.450 mm), vertical ranges overlap
  (button left of ESP32); clear board below the button 13.725 mm; the full
  below-button region `x 76.725..89.275`, `y 41.275..55` has no components;
  U1 bottom margin 5.225 mm; U1 +x margin 3.725 mm; thumb zone centre `(83, 35)`
  sits on SW1;
- ToF right edge 33.275 < grip start 75;
- C4/R1/R2 clear of U1 and of the antenna keep-out `(101,21)-(110.5,49)`, all
  above U1; only U1 overlaps the antenna keep-out;
- beam origin inside U3; beam side/face `back`; beam direction `[0, 0, -1]`
  (board normal out of the back face, not in-plane `-x`);
- four mounting holes H1-H4: 2.8 mm NPTH with unique positions, inside the
  board edge (minimum edge margin 1.40 mm), Ø4.4 boss envelopes clear of every
  component courtyard;
- casing: outer shell = inner cavity + 2.0 mm wall on all six sides; board
  1.0 mm inside the inner cavity on all four sides; every courtyard and the
  board inside the cavity; split plane z = 0.8 inside the 1.6 mm PCB; front/back
  cavity and outer z limits consistent; C4 top and U3 aperture bottom clear the
  cavity by 1.0 mm; material states only the two shells (`Case_Front`,
  `Case_Back`) are intended to be 3D printed while the button cap
  (`Case_Button`) and hex bolts/nuts are not printed; 7 `print_notes` name only
  `Case_Front` and `Case_Back` as printed (and mark `Case_Button` not printed),
  covering the USB-slot bridge, hole reaming and unadjusted clearances;
- ToF beam hole centred on U3 at (23, 27) (SolidCraft -57, 0.5), Ø5.0 through
  the back wall z -12..-10, modelled beam radius 1.665 mm (outer face) and
  1.222 mm (inner face) < 2.5 mm hole radius;
- USB opening through the front +x wall (x 161..163, y 31..39, z 8.4..12.0,
  SolidCraft Y -11.5..-3.5); button opening Ø7.0 through the front top wall
  z 13.6..15.6 centred on SW1, button cap/plunger Ø5.5 z 8.1..17.6 protruding
  2.0 mm beyond the outer front face (0.75 mm radial clearance) and level with
  the hex-nut tops;
- four Ø4.4 bosses at H1-H4 from the PCB faces to the outer walls; 4× M2.5 hex
  bolts + hex nuts: Ø2.5 shank in the Ø2.8 hole, 29.6 mm shank needed, 30 mm
  bolt, hex head z -13.6..-12.0 and hex nut z 15.6..17.6 on the outer faces,
  4.0 mm across flats bearing on the Ø4.4 bosses;
- SVG 210 mm x 297 mm, viewBox `0 0 210 297`; both board outlines 160 x 55;
  50 mm scale bar exactly 50 mm; side-profile board 80 x 0.8 mm (1:2);
  out-of-page aperture symbol at back-view (23, 27); H1-H4 drawn at their board
  positions in both plan views;
- PDF MediaBox 595.28 x 841.89 pt = 210.00 x 297.00 mm (A4);
- PDF rendered headlessly with `pdftoppm -r 254` (exactly 10 px/mm),
  2101 x 2971 px: the 50 mm scale bar spans 503 px = 50.28 mm, the front board
  spans 1603 px = 160.22 mm wide and 553 px = 55.27 mm tall (each span includes
  the ~0.45 mm outline stroke at both ends);
- all 11 embedded courtyard extents match `pointer.kicad_pcb` footprints.

## Text facts for the dashboard scene (screen-reader friendly)

- The pointer board is a rectangle 160 millimetres wide and 55 millimetres tall.
- A red zone on the front covers x 38 to 157 and y 2 to 53 millimetres; it holds every part except the time-of-flight sensor.
- A blue zone on the back covers x 10 to 36 and y 18 to 36 millimetres; it holds only the time-of-flight sensor.
- The time-of-flight sensor U3 sits at x 23, y 27 on the back, inside the blue zone, at the far left, away from the hand.
- The time-of-flight beam leaves the back of the sensor along the board normal, straight out of the back face, not sideways along the board.
- The ESP32 U1 sits at x 130, y 35 on the front, in the grip area at the right.
- The button SW1 sits at x 83, y 35 on the front, directly left of the ESP32, 14.45 millimetres from it, within thumb reach.
- Below the button there are 13.7 millimetres of clear board to the bottom edge, kept free for hand support so the pointer does not slip.
- The USB connector is at the right edge, the plus-x end of the board.
- The inertial unit U2 sits at x 56.5, y 33.5; the magnetometer U4 sits at x 56.5, y 10.
- The capacitor C4 sits at x 112, y 6; the resistors R1 and R2 sit at x 112, y 12 and x 112, y 17, in the top-right strip above the ESP32.
- The hand grips the right end around the ESP32; the thumb reaches left onto the button; the time-of-flight sensor is forward of the grip and its beam leaves the back face away from the hand.
- Four mounting holes H1 to H4, 2.8 millimetres in diameter, let M2.5 hex bolts pass through the board into a two-shell casing.
- The casing splits into a front shell and a back shell at the middle of the board; the time-of-flight beam leaves through a 5 millimetre hole in the back shell.
- The casing shells are intended to be 3D printed, in two printed parts: the front shell and the back shell. The button cap and the M2.5 hex bolts and hex nuts are not printed; the button cap is a separate part to be chosen.
- The board is provisional and is not a fabrication drawing.

## Open items and risks

- **Mechanical envelope and casing:** the board now has four Ø2.8 NPTH mounting
  holes (H1-H4) and a mating two-shell casing is modelled in SolidCraft
  (`solidcraft/`, kept in lockstep with `handheld-layout.json`). The 160 x 55 mm
  size, grip region, shell split, openings and clearances are provisional and
  need a physical fit check with the user against the model and the printed 1:1
  mockup. Only the two shells are intended to be 3D printed (filament/polymer
  process TBD); the button cap is a separate purchased/actuator part TBD (its
  Ø5.5 placeholder and 2.0 mm protrusion must be verified) and the M2.5
  hex bolts/nuts are standard hardware, not printed. Print clearances/shrink,
  supports, finish, and hole reaming are unverified until a test print. The M2.5 hex-bolt/nut hardware dimensions, recess/counterbore,
  tolerances and finish are unverified assumptions; the head and nut currently
  protrude from the outer shell faces.
- **ToF beam direction and window:** the beam is along the board normal out of the
  back face (the VL53L1X aperture faces out the back of the CJMCU-531). The 12.5 deg
  half-angle, 30 mm length, 1.0 mm aperture radius and z = -9 aperture plane are
  assumptions pending mechanics; the modelled cone (1.665 mm radius at the Ø5.0
  casing hole's outer face) fits the hole, but the cone behind the board must stay
  clear of fingers and obstacles.
- **U4 top margin:** only 0.225 mm of courtyard clearance to the red zone; a
  larger delivered GY-271 would push the red zone or require moving U4 down.
- **Top-right strip clearance:** R2's bottom courtyard edge is 1.7 mm above U1
  and 2.475 mm above the antenna keep-out; keep the strip free of tall parts
  that would sit over the ESP32 antenna.
- **KiCad board lockstep:** the parent `pointer.kicad_pcb` is re-laid out to this
  160 x 55 mm layout, matching `handheld-layout.json` (placement, side and
  rotation cross-checked by `../check_pcb.py`), and passes ERC 0, DRC 0
  (violations, unconnected items, schematic parity), `../check_pcb.py`
  **43 PASS / 0 failures** (including the independent U1 physical 30-pin pinout
  check) and `check_layout.py` **140 PASS / 0 failures**. The four NPTH mounting
  holes H1-H4 are on the board with matching no-pin `MountingHole` symbols
  (H1-H4) in the schematic, so ERC and schematic parity stay clean. Any later
  change to this layout must update the JSON, mockup, SolidCraft casing
  model/renders, KiCad board, checks and docs together.
- **Footprint assumptions:** the U1 ESP32 physical pinout and pad rows are
  verified from the supplied 30-pin pinout image and the footprint pads are
  corrected 180° to match (pad numbers/nets retained; pad 1 `VIN`, pad 13 `VN`,
  pad 14 `VP`; top row pads 30..16 on the carrier `y = 23.57`, bottom row pads
  15..1 at `y = 46.43`). U1 module body/silkscreen/USB feature and the
  U2/U3/U4 module body sizes and header orders still come from the assumed
  footprints in `../pointer.pretty/` and remain to verify; a differently sized
  delivered module would require moving parts or the zone boundaries.
- **Handoff:** firmware keeps the same pin map (button D18, ToF XSHUT D27, I2C
  D21/D22); verification-test should add a physical check that the thumb reaches
  SW1 and that the ToF aperture is unobstructed on the printed mockup.
