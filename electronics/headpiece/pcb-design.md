# Headpiece carrier PCB design record

KiCad 10.0.9 project for the provisional Auris headpiece carrier: schematic,
PCB, and project-local symbol/footprint libraries. It follows the canonical
provisional layout in [`layout/headpiece-layout.json`](layout/headpiece-layout.json)
(explained in [`layout/headpiece-layout.md`](layout/headpiece-layout.md)) and
the wiring/netlist authority in [`hardware.md`](hardware.md). Everything below
is **PROVISIONAL** unless marked verified by a command result. The camera
mechanics are **ASSUMED** pending measurement of the delivered module.

## Files in this directory

| File | Role |
| --- | --- |
| `headpiece.kicad_pro` | Project, net classes (`Default` 0.25 mm track / 0.2 mm clearance, `Power` 0.5 mm for `+3V3` and `GND`), design rules (0.6/0.3 mm vias, 0.3 mm copper-to-edge, 0.25 mm hole clearance), ERC/DRC severities. |
| `headpiece.kicad_sch` | Schematic (A3): 13 symbols (U1, U2, U3, C1–C3, R1/R2 DNP, no-pin `CameraModule` CAM1, and four no-pin `MountingHole` symbols H1–H4), power symbols, wires, labels and no-connect flags. |
| `headpiece.kicad_pcb` | PCB: **96 × 48 mm** outline, 2-layer 1.6 mm FR4, placement, routing, two GND pours, **five rule areas** (`ANTENNA_KEEPOUT` + `CAM_RING_H5`..`CAM_RING_H8`), four Ø2.8 mm NPTH mounting holes (H1–H4) and the CAM1 footprint with four Ø2.2 mm NPTH camera holes (H5–H8). |
| `headpiece.kicad_sym` | Project-local symbols; only symbols referenced by `headpiece.kicad_sch` remain (`+3V3`, `C`, `CP`, `CameraModule`, `ESP32_DevKit_V1_30pin`, `GND`, `GY271_HMC5883L_Module`, `GY521_MPU6050_Module`, `MountingHole`, `PWR_FLAG`, `R`). Unused pointer-only symbols (`CJMCU531_VL53L1X_Module`, `SW_Push_4Leg`) removed. |
| `headpiece.pretty/` | Project-local footprints (see below), including `OV9281_USB_Camera_Module` (no electrical pads). `${KICAD10_3DMODEL_DIR}` 3D-model references were removed from the copied passive footprints and embedded PCB footprints; no model references remain in the headpiece files. |
| `sym-lib-table`, `fp-lib-table` | Project library tables using `${KIPRJMOD}`. |
| `check_pcb.py` | Reproducible `pcbnew` verification script (outline, stack, placement vs layout JSON, courtyard/side checks, **U1 physical 30-pin pinout** anchored to Fab body/USB end/courtyard, camera isolation/holes, **H5–H8 2.5 mm copper-free rings**, mounting holes H1–H8, nets, track/via sizes, connectivity, pours, keep-out, copper-to-hole, copper-to-edge and **GND pour-to-edge** clearance). |
| `layout/` | Canonical provisional layout JSON/Markdown, 1:1 mockup (SVG/PDF), generator and layout checks. |
| `.gitignore` | Keeps local KiCad UI state (`*.kicad_prl`, project locks) out of version control. |

All symbol/footprint libraries are **project-local**; nothing depends on
global KiCad libraries. Footprint bodies, header ordering and camera mounting
geometry are drawn from the supplied physical ESP32 pinout image (pad rotation
corrected) and recovered/assumed module descriptions — the ESP32 30-pin rows
are verified from the supplied image; delivered-board fit/USB feature and
module bodies remain OPEN items below.

## Symbols and footprints

| Ref | Symbol (headpiece.kicad_sym) | Footprint (headpiece.pretty) | Notes |
| --- | --- | --- | --- |
| U1 | `ESP32_DevKit_V1_30pin` | `ESP32_DevKit_V1_30pin` | Copied from the pointer project; **U1 pads rotated 180° to the physical 30-pin pinout** (pad numbers, symbol pin numbers and nets unchanged; physical labels; pad 1 silkscreen `VIN`). 2×15 2.54 mm headers, 22.86 mm row spacing, 52×29 mm body, USB feature at `+x`. |
| U2 | `GY521_MPU6050_Module` | `GY521_MPU6050_Module` | Copied from the pointer project. Header `VCC,GND,SCL,SDA,XDA,XCL,AD0,INT` (pads 1–8). Silkscreen only modified for this carrier: side silk lines split around U1's THT pad row and the VCC/GND labels moved to `F.Fab` so C1's silk/pads stay clear (electrical pads/courtyard unchanged). |
| U3 | `GY271_HMC5883L_Module` | `GY271_HMC5883L_Module` | Copied from the pointer project. Header `VCC,GND,SCL,SDA,DRDY` (pads 1–5). Same silkscreen-only modification as U2 (side lines split, VCC/GND labels on `F.Fab`). |
| C1, C2 | `C` | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | Copied from the pointer project; 100 nF ceramic. |
| C3 | `CP` | `CP_Radial_D5.0mm_P2.00mm` | Copied from the pointer project; 100 µF radial electrolytic (footprint describes 5 mm dia × 7 mm; polarity pad 1 + to `+3V3`). |
| R1, R2 | `R` | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | Copied from the pointer project; 4.7 kΩ axial; **DNP by default**. |
| CAM1 | `CameraModule` | `OV9281_USB_Camera_Module` | **New mechanical footprint**: 25 × 25 mm Fab/Silk/courtyard outline, lens circle, assumed USB-C outline, **no electrical pads**, and four Ø2.2 mm NPTH pads (H5–H8). Symbol has **no pins**. |
| H1–H4 | `MountingHole` | `MountingHole_2.8mm_M2_5` | Copied from the pointer project; Ø2.8 mm NPTH, no net, Ø4.4 courtyard envelope, no symbol pins. |

`GY521_MPU6050_Module` and `GY271_HMC5883L_Module` have identical pads,
pin ordering and courtyards to the pointer copies; only silkscreen geometry
changed (split side lines around the U1 THT pad row at board y=12.57/35.43 and
VCC/GND pin labels moved to `F.Fab` because C1/C2 sit close below the module
pin rows).

## Board and zones

- Outline: rectangle `(0,0)`–`(96,48)` mm, four `Edge.Cuts` segments, page
  coordinates equal board coordinates. Board thickness 1.6 mm, two copper
  layers (2-layer FR4; 1 oz copper assumed, not recorded in the board file).
  **Provisional 96 × 48 mm envelope.**
- **Camera mount zone** x 7.5..32.5, y 11.5..36.5 (front side):
  CAM1 `OV9281_USB_Camera_Module` outline/courtyard occupies exactly this
  rectangle. It has **no electrical pads or nets**; its four Ø2.2 mm NPTH
  holes H5–H8 are at (10,14), (30,14), (10,34), (30,34). No tracks or vias are
  placed in the zone. Four additional KiCad rule areas `CAM_RING_H5`..`H8`
  (on both `F.Cu` and `B.Cu`) enforce a **2.5 mm copper-free ring** around
  each camera hole for the M2 screw heads (Ø3.8, radius 1.9 mm) and standoffs
  (Ø4.0, radius 2.0 mm). Each ring is a 48-gon of vertex radius 2.6 mm with
  **minimum inscribed edge distance 2.5944 mm**, banning copper pour, tracks
  and vias; the GND pour is clipped around the rings but remains present under
  the camera body outside them (verified minimum pour/copper clearance
  2.5944 mm on both layers, margin 0.0944 mm over 2.5 mm). The rings allow
  pads at rule level because the CAM1 NPTH holes lie at their centers;
  `check_pcb.py` asserts no **copper** pad lies inside. No other footprint's
  pads are in the camera zone.
- **Antenna keep-out** x 37.0..46.5, y 10.0..38.0 at U1's `-x` end: KiCad rule
  area `ANTENNA_KEEPOUT` on both `F.Cu` and `B.Cu`, banning copper pour,
  tracks, vias and pads. It has no copper of any kind. The rule area allows
  footprint placement only because U1's own footprint (the module carrying the
  antenna) overlaps its left end in plan; no U1 pad lies inside the zone
  (nearest pad edge x=47.37 > 46.5) and every other footprint/courtyard is
  clear. `check_pcb.py` enforces both conditions.
- **Back side (`B.Cu`, head side):** U1 only. Front side (`F.Cu`, camera /
  outward side): CAM1, U2, U3, C1–C3, R1/R2, H1–H4 (through holes).
- **Mounting holes H1–H4:** four Ø2.8 mm NPTH holes (no net, no copper) at
  (5,5), (91,5), (5,43), (91,43) — the casing/board bolt holes for the
  provisional casing (`layout/headpiece-layout.json` `casing`: Case_Front /
  Case_Back integral Ø4.4 bosses, 4× M2.5 hex bolts/nuts, fasteners not
  printed). The footprint courtyard is the same Ø4.4 envelope as the pointer.
  The GND pours, tracks and pads clear the holes by ≥0.25 mm. The casing
  record is provisional design-assist geometry (not fabrication authority):
  102 × 54 mm outer footprint, 2 mm walls, front Ø26 camera aperture, left/right
  USB cable openings, integral side strap keepers on Case_Front (no separate
  head fixture is required) and fasteners/strap not printed; see the casing
  section in [`layout/headpiece-layout.md`](layout/headpiece-layout.md).

## Placement (verified by `check_pcb.py`, origins in mm)

| Ref | Footprint | Side | Origin (x, y) | Rot | Value | DNP | Courtyard (x1,y1)–(x2,y2) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| U1 | `ESP32_DevKit_V1_30pin` | B | 66.0, 24.0 | 0° | ESP32_DevKit_V1_30pin | no | (39.725, 9.225)–(92.275, 38.775) |
| U2 | `GY521_MPU6050_Module` | F | 58.0, 13.5 | 0° | GY-521 (MPU6050) | no | (47.225, 5.225)–(68.775, 21.775) |
| U3 | `GY271_HMC5883L_Module` | F | 58.0, 34.5 | 0° | GY-271 (HMC5883L) | no | (47.225, 26.725)–(68.775, 42.275) |
| C1 | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 49.11, 24.25 | 0° | 100nF | no | (48.035, 22.675)–(52.685, 25.825) |
| C2 | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 52.92, 45.5 | 0° | 100nF | no | (51.845, 43.925)–(56.495, 47.075) |
| C3 | `CP_Radial_D5.0mm_P2.00mm` | F | 41.0, 6.0 | 0° | 100uF | no | (39.225, 3.225)–(44.775, 8.775) |
| R1 | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 72.0, 3.5 | 0° | 4.7k | **yes** | (70.925, 1.975)–(80.695, 5.025) |
| R2 | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 72.0, 7.5 | 0° | 4.7k | **yes** | (70.925, 5.975)–(80.695, 9.025) |
| CAM1 | `OV9281_USB_Camera_Module` | F | 20.0, 24.0 | 0° | OV9281 USB Camera | no | (7.500, 11.500)–(32.500, 36.500) |
| H1 | `MountingHole_2.8mm_M2_5` | F (through) | 5.0, 5.0 | 0° | MountingHole | no | Ø4.4 (2.775,2.775)–(7.225,7.225) |
| H2 | `MountingHole_2.8mm_M2_5` | F (through) | 91.0, 5.0 | 0° | MountingHole | no | Ø4.4 (88.775,2.775)–(93.225,7.225) |
| H3 | `MountingHole_2.8mm_M2_5` | F (through) | 5.0, 43.0 | 0° | MountingHole | no | Ø4.4 (2.775,40.775)–(7.225,45.225) |
| H4 | `MountingHole_2.8mm_M2_5` | F (through) | 91.0, 43.0 | 0° | MountingHole | no | Ø4.4 (88.775,40.775)–(93.225,45.225) |

Notes:

- **U1 is flipped to B.Cu and set to orientation 0° with the physical pinout
  applied.** On B.Cu the board rows are mirrored: board top row `y = 12.57 mm`
  is pads **15..1** left→right (EN, GPIO36/VP, GPIO39/VN, D34, D35, D32, D33,
  D25, D26, D27, D14, D12, D13, GND, VIN) and board bottom row `y = 35.43 mm`
  is pads **30..16** left→right (D23, D22, TX0, RX0, D21, D19, D18, D5, TX2,
  RX2, D4, D2, D15, GND, 3V3), x = 48.22..83.78 mm, pitch 2.54 mm. Used pads:
  pad 16 `3V3` `(83.78, 35.43)`, pad 17 `GND` `(81.24, 35.43)`, pad 2 `GND`
  `(81.24, 12.57)`, pad 26 `D21` `(58.38, 35.43)`, pad 29 `D22`
  `(50.76, 35.43)`. Pad 1 is physically `VIN` (retained net
  `unconnected-(U1-VN-Pad1)`), pad 13 `VN`, pad 14 `VP`. The footprint's USB
  feature is drawn at x 92..94, y 20..28; the courtyard ends at x 92.275 and
  the board edge is x 96. For 3D blockouts use U1's `body_rect` (F.Fab body
  **52 × 29 mm**, layout x 40.0..92.0, y 9.5..38.5, z -11..0), recorded in
  `layout/headpiece-layout.json`; it ends at x=92 and does not overlap the USB
  feature (unlike the unchanged 52.55 × 29.55 mm courtyard, which extends to
  x 92.275).
- **U1 physical pinout (verified from supplied board image) and U2/U3 header
  orders (assumed):**
  - U1: physical component-side rows, antenna end `-x` to USB end `+x`:
    top row pads **30..16** = `D23, D22, TX0, RX0, D21, D19, D18, D5, TX2/GPIO17,
    RX2/GPIO16, D4, D2, D15, GND, 3V3`; bottom row pads **15..1** =
    `EN, GPIO36/VP, GPIO39/VN, D34, D35, D32, D33, D25, D26, D27, D14, D12,
    D13, GND, VIN`. On B.Cu the top/bottom board rows are mirrored as above
    (pads 15..1 at y=12.57; pads 30..16 at y=35.43). The headpiece hardware
    silkscreen names GPIO21=`SDA` (pad 26) and GPIO22=`SCL` (pad 29) match
    this physical map.
  - U2 GY-521: pads 1–8 = `VCC, GND, SCL, SDA, XDA, XCL, AD0, INT` (assumed).
  - U3 GY-271: pads 1–5 = `VCC, GND, SCL, SDA, DRDY` (assumed).
- C1 is placed in the gap between U2 and U3 with pad 1 (+3V3) aligned under
  U2.1 (x=49.11); C2 is placed below U3 with pad 1 aligned under U3.1
  (x=52.92). R1/R2 are DNP and sit to the right of U2 in the top-right free
  area. Reference designator text positions for C1, C2, R1 and R2 were moved
  in the PCB to avoid pad/copper silk clipping.
- Module carriers are elevated on 2.54 mm headers, so copper passes under
  module bodies (normal 2-layer carrier practice). The copper-free regions are
  the antenna keep-out, the camera-zone tracks/vias restriction, and the four
  `CAM_RING_H5`..`H8` 2.5 mm rings around the camera holes on both layers; the
  GND pour is present under the camera body outside those rings.

### Camera mechanical mounting and electrical isolation

- CAM1 is a single footprint with **four NPTH pads (Ø2.2 mm, size = drill, no
  net, no copper annular ring)** at H5 (10,14), H6 (30,14), H7 (10,34) and
  H8 (30,34) — a 20 × 20 mm grid centered on (20,24). There are **no** other
  pads on the footprint; the schematic `CameraModule` symbol has **no pins**.
- Camera zone contains no tracks and no vias; the four NPTH holes carry no
  net. Therefore the camera has **zero electrical connection** to the carrier
  or ESP32. Its own USB-C cable goes directly to the Pi 5 host; the ESP32's
  DevKit USB is the second and only other host link (no hub).
- **Galvanic isolation around H5–H8:** for the assumed camera screw heads
  (Ø3.8 mm, radius 1.9 mm) and standoffs (Ø4.0 mm, radius 2.0 mm), four
  rule areas `CAM_RING_H5`..`H8` on both `F.Cu` and `B.Cu` ban pour, tracks
  and vias inside a **≥2.5 mm radius** around each hole centre. Each is a
  48-gon of circumradius 2.6 mm (inradius **2.5944 mm**); measured minimum
  copper clearance is **2.5944 mm** on both layers for all four holes. Only
  the CAM1 Ø2.2 mm NPTH holes themselves are inside (non-copper; no electrical
  pads or nets). Pads are allowed in the rule area at KiCad level so the NPTH
  holes do not violate it; `check_pcb.py` separately asserts no copper pad,
  track, via or pour lies within 2.5 mm. The GND pour remains under the camera
  body outside the rings.
- The layout/mockup ASSUME a 25 × 25 mm camera board, 4.0 mm standoffs, lens
  centered, USB-C on the module `-x` edge, module board z 5.6..7.2, lens top
  z 12.2. The USB-C blockout is the footprint Fab rectangle **x 7.5..11.0,
  y 19.5..28.5, z 7.2..10.4** (3.5 × 9 × 3.2 mm, center **(9.25, 24)**, cable
  exits at layout x=7.5 to `-x`), recorded in `layout/headpiece-layout.json`
  `camera.mechanics.usb_connector` (see `camera.mechanics`). **None of these
  camera dimensions are measured**; the delivered OV9281 module must be
  measured before drilling/fixtures are committed.

## Netlist and pin map (matches schematic exactly — verified)

| Net | Pins |
| --- | --- |
| `+3V3` | U1.16 (`3V3`), U2.1, U3.1, C1.1, C2.1, C3.1, R1.1, R2.1 |
| `GND` | U1.2, U1.17, U2.2, U2.7 (`AD0` grounded), U3.2, C1.2, C2.2, C3.2 |
| `I2C_SDA` | U1.26 (GPIO21), U2.4, U3.4, R1.2 |
| `I2C_SCL` | U1.29 (GPIO22), U2.3, U3.3, R2.2 |

R1/R2 are **not** on GND: they are pull-ups from `+3V3` to SDA/SCL only and
are DNP by default. No external 5 V rail exists on the board; `+3V3` comes
only from U1's onboard regulator at pad 16 (power_out).

No-connect (schematic no-connect flags; each has its own KiCad
`unconnected-(...)` PCB net so schematic parity is clean): all unused U1 pins
(25 pins: pads 1, 3–15, 18–25, 27, 28, 30, including physically `VIN` pad 1
whose retained net name is `unconnected-(U1-VN-Pad1)`, `VN` pad 13, `VP`
pad 14, `EN` pad 15, the onboard-LED `D2`, and `TX0`/`RX0`); U2 `XDA` (5),
`XCL` (6), `INT` (8); U3 `DRDY` (5). 25 + 3 + 1 = **29 unconnected pin nets**.
The schematic symbol pin 1 name remains `VN` to keep the existing
unconnected-net name unchanged; the footprint silkscreen label is `VIN`.
CAM1 and H1–H4 have no nets/pins. Schematic local labels `I2C_SDA` /
`I2C_SCL` appear as `/I2C_SDA` / `/I2C_SCL` in the PCB (root-sheet prefix,
same as the pointer).

## Routing

Track widths: I2C signals 0.25 mm, `+3V3` 0.5 mm; vias 0.6 mm diameter /
0.3 mm drill (through 1–16 only); clearance 0.2 mm; copper-to-edge 0.3 mm;
all component pads are through-hole.

| Net | F.Cu (segments / mm) | B.Cu (segments / mm) | Vias | Route summary |
| --- | --- | --- | --- | --- |
| `+3V3` | 5 / 41.25 | 10 / 140.87 | 0 | F.Cu: C3.1 (41,6)→(41,3), top rail `y=3` from x=41 to x=72, down x=72 through R1.1/R2.1, plus short segment U2.1 (49.11,21.5)→C1.1 (49.11,24.25). B.Cu: from R2.1 THT pad (72,7.5) down x=72 to y=10, east to x=88, down x=88 to y=35.43 (right of the U1 pad rows; joins B.Cu rail at x=86), west to U1.16 (83.78,35.43). B.Cu rail from C1.1: x=49.11 down to y=31.5, east to x=86, down to y=43.5, west to x=52.92, then short branches to U3.1 (y=42) and C2.1 (y=45.5). |
| `I2C_SDA` | 14 / 77.74 | 0 | 0 | All F.Cu: R1.2 (79.62,3.5)→y=5→detour at x=74.89 (around new pad 5 at old pad-26 position) down to y=16.5→x=73.62→west to x=56.73, down through U2.4 (y=21.5) to y=26, east to x=62.19, down through a pad gap between U1 Row-B pads to y=38.5, short jog to U3.4 at (60.54,42). New U1.26 at (58.38,35.43): up x=58.38 to y=30, east to x=62.19 (joins the SDA vertical). |
| `I2C_SCL` | 11 / 50.26 | 3 / 34.96 | 1 | F.Cu: R2.2 (79.62,7.5)→y=9.5→x=81.24→new x=85.15→down to via (85.15,17.5); new U1.29 at (50.76,35.43) down x=50.76 to y=39.5, east to x=57.11 joining the U3/U2 branch. B.Cu from via (85.15,17.5) west to x=81.24, down to y=17.5, west to x=54.19, down to U2.3. F.Cu from THT pad U2.3: down x=54.19 to y=29, east to x=57.11, down through a pad gap between U1 Row-B pads to y=39.5, jog to U3.3 at (58,42). |
| `GND` | 0 tracks | 0 tracks | 3 | GND pours on F.Cu (**3752.4 mm²** filled) and B.Cu (**3713.7 mm²** filled), clipped by `ANTENNA_KEEPOUT` and the four `CAM_RING_H5`..`H8` rule areas; plus 3 stitching vias at (30,44), (70,46), (75,30), all 0.6/0.3 mm. All GND pads are through-hole pads inside the pours; U1's two GND pads (pad 2 at 81.24,12.57 and pad 17 at 81.24,35.43) and U2's AD0 pad are included. |

Total routed track length **345.08 mm** (**43 segments**, excluding pours;
F.Cu 169.25 mm, B.Cu 175.83 mm), **4 vias** (3 GND stitching + 1 SCL via at
`(85.15,17.5)`). The `+3V3` B.Cu detour at x=88 avoids U1's through-hole pad
rows (`y=12.57` and `y=35.43`) and joins the rail at x=86; I2C tracks cross
U1 pad rows only through pad gaps or outside the rows with ≥0.2 mm clearance
(verified by DRC). No track or via enters the antenna keep-out or the camera
mount zone; GND pour min copper-to-board-edge clearance is **0.5000 mm**
(required ≥0.3 mm).

- **GND pours and camera rings:** `GND_F` on F.Cu and `GND_B` on B.Cu, outline
  `(0.5,0.5)`–`(95.5,47.5)`, 0.25 mm clearance/min thickness, 0.5 mm thermal
  relief, clipped by `ANTENNA_KEEPOUT` and the four `CAM_RING_H5`..`H8` rule
  areas; the pours clear all NPTH holes by ≥0.25 mm and the camera-hole rings
  by **2.5944 mm** minimum on both layers (verified). Camera body pour remains
  outside the four 2.5 mm rings.
- **Antenna keep-out:** `ANTENNA_KEEPOUT` rule area `(37,10)`–`(46.5,38)` on
  F.Cu and B.Cu, with tracks/vias/pads/copper-pour not allowed. No copper at
  any sample point; no pad or track/via inside. (Footprints are allowed in the
  KiCad rule area because U1's own footprint spans the zone's left edge;
  `check_pcb.py` verifies only U1 overlaps it and none of its pads are inside.)
- **Camera copper-free rings:** `CAM_RING_H5`..`CAM_RING_H8` rule areas on
  F.Cu and B.Cu, centered at H5 (10,14), H6 (30,14), H7 (10,34) and H8
  (30,34). Each 48-gon has vertex radius 2.6 mm and minimum inscribed edge
  distance **2.5944 mm** (≥2.5 mm required), banning pour/tracks/vias; no
  copper pad/track/via/pour lies within 2.5 mm of any hole centre on either
  layer. Pads are permitted in the KiCad rule area because the CAM1 NPTH
  holes are inside; the check script asserts no copper pad, and only the
  Ø2.2 mm NPTH holes are present.
- **Current capacity (estimate, not measured):** the 0.5 mm `+3V3` trace with
  1 oz outer copper is about 1.4 A at 10 °C rise by IPC-2221
  (`I = 0.048·ΔT^0.44·A^0.725`, `A = 19.7 mil × 1.38 mil`), far above the
  expected sensor load (GY-521 + GY-271 at single-digit mA each, plus module
  pull-ups) and the DevKit's onboard regulator limit. GND return is the pour.
  Bring-up current check belongs to verification-test.
- **Silkscreen:** board title/notes on F.SilkS/B.SilkS mark the camera zone,
  antenna keep-out and "2 DIRECT USB: CAM + ESP32 (NO HUB)". U1 reference on
  B.SilkS; module pin functions retained on carrier silkscreen (`VCC`/`GND`
  labels of U2/U3 moved to F.Fab to clear C1/C2); notes record R1/R2 DNP in the
  schematic/mockup/layout records. Title block and page coordinates match the
  96 × 48 mm board.

### Layout assumptions and design-for-manufacture

- 2-layer, 1.6 mm, all through-hole footprints; hand-solderable module headers
  (2.54 mm pitch), disc ceramic capacitors, radial electrolytic, axial
  resistors (lying down, 7.62 mm pitch).
- Pad/drill descriptors follow the copied pointer footprints: module headers
  1.0 mm drill / 1.7 mm pads; C/R 0.8 mm drill / 1.6 mm pads; CAM1 and H1–H4
  NPTH (2.2 mm and 2.8 mm, pad size = drill, no copper). CAM1 has **no
  electrical pads**. Copied passive footprints (`C_Disc`, `CP_Radial`,
  `R_Axial`) and embedded PCB footprints have no `${KICAD10_3DMODEL_DIR}` 3D
  model references (project-local files, no global library dependency).
- CAM1's four NPTH holes share one footprint so they do not conflict with the
  camera courtyard/zone. They are still individual physical M2 clearance holes
  H5–H8; the mockup and layout JSON name them and give their coordinates.
- No dedicated test points in this revision: all four nets are reachable at
  through-hole module/header pads, DNP pull-up pads, and the NPTH-free passive
  pads. A later production revision can add labelled test pads for `+3V3`,
  `GND` and I²C.
- Copper weight / stackup: 1 oz outer assumed; set at fab order.
- Mounting/casing: four Ø2.8 mm NPTH holes H1–H4 are the casing/board bolt
  holes (Case_Front/Case_Back Ø4.4 bosses; 4× M2.5 hex bolts/nuts in the
  provisional casing record). Only Case_Front and Case_Back are intended 3D
  printed; integral strap keepers are part of Case_Front, no separate head
  fixture is required, and fasteners/strap are not printed. Camera mounting is
  M2 standoffs/screws (assumed 4.0 mm height). Verify hardware and clearances.

## Verification (exact commands and results)

Run from `electronics/headpiece/` with KiCad 10.0.9 (`kicad-cli`), Python 3
with `pcbnew` 10.0.9, and Python 3 standard library where scripted. Report
outputs went to temp files so the repository keeps only design files.

1. **ERC**

   ```sh
   kicad-cli sch erc --format json --severity-all \
     -o "${TMPDIR:-/tmp}/auris-headpiece-erc.json" headpiece.kicad_sch
   ```

   Result: `Found 0 violations` (exit 0). JSON report: 1 sheet, 0 violations
   across all severities (13 symbol instances plus power/PWR_FLAG symbols).

2. **Schematic netlist export (schematic → pins)**

   ```sh
   kicad-cli sch export netlist --format kicadxml \
     -o "${TMPDIR:-/tmp}/auris-headpiece-net.xml" headpiece.kicad_sch
   ```

   Result: 13 components (C1, C2, C3, CAM1, H1–H4, R1, R2, U1, U2, U3), 33
   nets total = 4 connected nets + 29 `unconnected-(...)` nets. The four
   connected nets match the table above exactly:
   - `+3V3`: C1.1, C2.1, C3.1, R1.1, R2.1, U1.16, U2.1, U3.1
   - `GND`: C1.2, C2.2, C3.2, U1.2, U1.17, U2.2, U2.7, U3.2
   - `/I2C_SDA`: R1.2, U1.26, U2.4, U3.4
   - `/I2C_SCL`: R2.2, U1.29, U2.3, U3.3

3. **DRC with zone refill and schematic parity**

   ```sh
   kicad-cli pcb drc --format json --severity-all --refill-zones --schematic-parity \
     -o "${TMPDIR:-/tmp}/auris-headpiece-drc.json" headpiece.kicad_pcb
   ```

   Result: `Found 0 violations`, `Found 0 unconnected items`,
   `Found 0 schematic parity issues` (exit 0). JSON:
   `violations=0`, `unconnected_items=0`, `schematic_parity=0`, with no
   severity-filtered items (warnings included). CAM1's no-pin `CameraModule`
   symbol/4-NPTH-pad footprint and H1–H4 match in reference/value/footprint/
   description fields.

4. **Python board checks** (`check_pcb.py`, using the `pcbnew` API; run from
   any directory as `python3 electronics/headpiece/check_pcb.py`; result:
   **59 PASS checks, `Done; failures: 0`**, exit 0)

   - outline 96.00 × 48.00 mm at (0,0); 2 copper layers; thickness 1.6 mm;
   - footprint set matches layout JSON components (U1, U2, U3, C1–C3, R1/R2)
     + CAM1 + H1–H4; origins, sides, rotations, values, DNP flags and embedded
     courtyard offsets all match the JSON (CAM1 courtyard exactly
     `(7.5,11.5)–(32.5,36.5)`);
   - U1 on B.Cu; all other footprints on F.Cu; no same-side courtyard overlaps;
   - **U1 physical 30-pin pinout check** anchored independently to U1's Fab
     body 52×29, +X USB feature and courtyard: all 30 pad coordinates match
     the verified board view (B.Cu top row y=12.57 pads 15..1; bottom row
     y=35.43 pads 30..16), used pad nets match (`16=+3V3`, `2/17=GND`,
     `26=SDA`, `29=SCL`), and all 30 silkscreen labels are at the physical
     row positions (pad 1 `VIN`, pad 13 `VN`, pad 14 `VP`, pad 21 `RX2`,
     pad 22 `TX2`);
   - CAM1 has exactly 4 pads, all NPTH Ø2.2 mm, size=drill (no copper), no net;
     H5–H8 exist as those pads at (10,14),(30,14),(10,34),(30,34) in the camera
     zone; no electrical pad/net or track/via in the camera zone; GND pour is
     present under/around it outside the rings;
   - **H5–H8 camera copper-free rings:** four `CAM_RING_H5`..`H8` rule areas on
     F.Cu+B.Cu each enclose ≥2.5 mm radius (48-gon inradius 2.5944 mm) and ban
     pour/tracks/vias; measured minimum copper clearance is **2.5944 mm** on
     both layers for all four holes (no copper pad/track/via/pour within
     2.5 mm; only the CAM1 Ø2.2 mm NPTH holes lie inside);
   - H1–H4: four Ø2.8 mm NPTH no-net no-copper pads at (5,5),(91,5),(5,43),
     (91,43), inside the board edge;
   - net membership for `+3V3`, `GND`, `/I2C_SDA`, `/I2C_SCL` matches the
     schematic pin sets; 29 unconnected pin nets; no unexpected connected
     nets; CAM1 and H1–H4 pads have no net;
   - routed nets limited to `+3V3` (0.5 mm), `/I2C_SDA` (0.25 mm),
     `/I2C_SCL` (0.25 mm), `GND` (vias); all **4 vias** 0.6/0.3 mm
     (3 GND stitching + 1 SCL at `(85.15,17.5)`);
   - connectivity / airwires = 0;
   - two GND pours (F.Cu **3752.4 mm²**, B.Cu **3713.7 mm²** filled) and
     **5 rule areas**: `ANTENNA_KEEPOUT` matching JSON bounds (bans pour,
     tracks, vias and pads) plus the four camera rings; no pour at sample
     points in the antenna keep-out; pour present in open areas and under the
     camera body outside the rings; only U1 courtyard overlaps the antenna
     keep-out; no pads/tracks/vias inside it;
   - no copper (tracks/vias/pads/pour) inside H1–H8 holes or their 0.25 mm
     clearance; all copper-to-board-edge clearances ≥0.3 mm; **minimum filled
     GND pour-to-board-edge clearance 0.5000 mm** (required ≥0.3 mm).

5. **Layout/mockup checks** (`python3 electronics/headpiece/layout/check_layout.py`;
   result: **243 PASS checks, `Done; failures: 0`**, exit 0) and
   `python3 electronics/headpiece/layout/generate_mockup.py` (SVG A4 1:1 OK,
   PDF A4 OK via `rsvg-convert`) — details in
   [`layout/headpiece-layout.md`](layout/headpiece-layout.md). The layout
   checks include the camera USB-C rect (x 7.5..11.0, y 19.5..28.5, center
   9.25,24) against the CAM1 footprint Fab rect, the U1 `body_rect`
   (52 × 29, x 40..92, y 9.5..38.5) against the U1 footprint Fab body/USB
   feature (no overlap), and the provisional casing record (shells/walls/
   split, Ø26 aperture + 120° cone arithmetic, USB openings/cable clearance,
   integral strap keepers and symmetry, H1–H4 bosses/bolt holes, M2.5 hex
   fasteners, envelopes, and rejection of stale no-casing text).

6. **Netlist cross-check** via DRC schematic parity = 0 and connectivity
   airwires = 0, plus the exported netlist above; the PCB pad-net map is
   exactly the four connected nets + 29 unconnected pin nets.

No check was marked passing without a command result above. ERC/DRC clean
means the design passes KiCad's rules under the stated footprint assumptions;
it does not prove the physical modules match those footprints (especially the
unmeasured camera dimensions).

## OPEN items and risks

| Item | Status / action |
| --- | --- |
| OV9281 camera dimensions and hole pattern | **ASSUMED** — 25 × 25 mm board, 20 × 20 mm four-corner holes (M2, 2.2 mm), centered lens, USB-C on `-x` edge at footprint rect x 7.5..11.0, y 19.5..28.5 (center 9.25,24), 4.0 mm standoffs, 1.6 mm module board, ~5 mm lens height. Measure the delivered module; update `OV9281_USB_Camera_Module`, H5–H8, blockout and layout JSON if different. The Shopee listing dimensions could not be retrieved. |
| Camera standoff/lens/USB-C blockout (z 5.6..12.2, screw heads -1.5..0) | **ASSUMED** — placeholder for 3D/camera aperture clearance; verify hardware and clearances. |
| Camera mounting hardware / shorts | **OPEN** — verify standoffs/screws do not short the camera PCB or carrier nets, and that there is no continuity from camera contacts to ESP32/`+3V3`/`GND`. |
| ESP32 DevKit V1 physical pinout, `VN`/`VIN` labels, USB feature | **PINOUT VERIFIED from supplied image; footprint/footprint pads corrected and rotated to physical rows** (pad 1 `VIN`, pad 13 `VN`, pad 14 `VP`, pad 21 `RX2`, pad 22 `TX2`; all 30 pad positions/nets/labels checked by `check_pcb.py`). Symbol pin 1 name remains `VN` to preserve the retained `unconnected-(U1-VN-Pad1)` net. **Still verify** the delivered board silkscreen, 2×15 2.54 mm header fit, 22.86 mm row spacing, 52×29 mm body and USB feature at `+x`. |
| Camera-hole copper-free rings (H5–H8) | **IMPLEMENTED** — `CAM_RING_H5`..`H8` rule areas on F.Cu+B.Cu, 48-gon inradius **2.5944 mm** (≥2.5 mm); measured copper clearance 2.5944 mm both layers; GND pour remains under camera body outside rings. Rule areas allow pads so the CAM1 NPTH holes do not violate them; `check_pcb.py` asserts no copper pad/track/via/pour within 2.5 mm. |
| Module header order/body size (U2 8-pin, U3 5-pin) | **OPEN** — assumed from `hardware.md`; verify delivered boards. U2/U3 footprint silkscreen was adjusted only for carrier clearance (pads/ordering unchanged). |
| GY-271 chip identity | **OPEN** — verify HMC5883L `0x1E` (`"H43"`) vs QMC5883L `0x0D`. |
| R1/R2 pull-up population | **DNP by default** — measure GY-521 and GY-271 onboard pull-ups; populate only if effective bus pull-up needs lowering. Footprints/routes are present. |
| C3 100 µF polarity/value | **ASSUMED** — 5 × 7 mm radial electrolytic, pad 1 `+` to `+3V3`, stripe/pad 2 to `GND`; verify chosen capacitor. |
| Casing / strap keepers / head mount | **PROVISIONAL** — the casing record in `layout/headpiece-layout.json` defines Case_Front + Case_Back (102 × 54 mm outer, 2 mm wall, split Z=0.8, Ø26 camera aperture, camera/ESP32 USB wall openings, 4 integral Ø4.4 bosses at H1–H4, 4× M2.5 hex bolts/nuts not printed, and integral Case_Front side strap keepers for a ~20 mm × ≤4 mm elastic strap, strap not modelled). Only Case_Front/Case_Back are intended 3D printed; no separate head fixture is required. Strap fit, keeper strength, camera 120° FOV convention/lens clearance, USB opening/cable clearance, M2.5 bolt length (32.1 mm under head modelled), print material/process/tolerances and physical fit are **OPEN**; cable routing/strain relief are not modelled. |
| Magnetometer placement/calibration | **OPEN** — U3 is on the front below U2, away from U1/antenna and the camera/USB exits as far as the provisional 96 × 48 layout allows. Verify distance from headphones' magnets/drivers and perform hard/soft-iron calibration on the host; U3 axis orientation relative to U2/camera is not decided. |
| Camera UVC formats/bandwidth/latency | **OPEN** — confirm on the delivered module with `v4l2-ctl --list-formats-ext`; 720p120 requires compressed UVC; confirm the two direct USB links enumerate independently on the Pi 5. |
| All height/blockout z values | **ASSUMED** — assumed envelopes for 3D lockstep only; no measurement exists. |
| 3D / dashboard lockstep | **FOLLOW-UP** — the SolidCraft model (under `layout/solidcraft/`, owned by the SolidCraft task) and dashboard Three.js headpiece scenes must be derived from `layout/headpiece-layout.json` + `headpiece.kicad_pcb` (component set/positions/sides, camera mechanical-only isolation, H1–H8, keep-out/camera zones, and the provisional casing record: shells, apertures/openings, integral strap keepers, bosses/fasteners). This PCB record is the electronic geometry source; the layout JSON including `casing` is canonical for 3D lockstep. |
| No dedicated test points | Recommended for a production revision; all nets are probeable at THT pads now. |
| CPU/USB module and USB connectors | Module/USB version not pinned project-wide; this design uses the 30-pin DevKit V1 with its onboard USB-UART connector and an assumed camera USB-C cable. |

## BOM (provisional)

| Qty | Refs | Value / part | Footprint (headpiece.pretty) | Notes |
| --- | --- | --- | --- | --- |
| 1 | U1 | 30-pin ESP32 DevKit V1 (ESP32-WROOM-32 class, CP2102) | `ESP32_DevKit_V1_30pin` | Socketed module on B; USB power/flashing/host link. |
| 1 | U2 | GY-521 MPU6050 breakout | `GY521_MPU6050_Module` | Head IMU; AD0 grounded (0x68). |
| 1 | U3 | GY-271 HMC5883L breakout | `GY271_HMC5883L_Module` | Magnetometer; verify chip address on delivery. |
| 2 | C1, C2 | 100 nF ceramic disc | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | Decoupling at U2/U3. |
| 1 | C3 | 100 µF radial electrolytic (5 × 7 mm class) | `CP_Radial_D5.0mm_P2.00mm` | Bulk at U1 3V3 feed; polarity to verify. |
| 2 | R1, R2 | 4.7 kΩ axial (0.25 W) | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | **DNP by default** (I2C pull-ups). |
| 1 | CAM1 | OV9281 USB camera module | `OV9281_USB_Camera_Module` | **Mechanical only**; own USB cable; not electrically connected to carrier. Dimensions ASSUMED. |
| 4 | H1–H4 | M2.5 clearance mounting holes | `MountingHole_2.8mm_M2_5` | NPTH Ø2.8; casing/board bolt holes for Case_Front/Case_Back bosses (4× M2.5 hex bolts/nuts, not printed; hardware not on carrier BOM). |
| — | — | M2 screws + 4.0 mm standoffs (assumed) | — | For CAM1 H5–H8; hardware not on carrier BOM; verify. |

(Not in BOM: the ear-side headphones and USB audio dongle are part of the
host; the camera's own USB cable is a separate item.)

## Handoff

### To `embedded-firmware`

- Headpiece ESP32 pin map same as pointer: I²C SDA `D21`/GPIO21 (U1 pad 26),
  SCL `D22`/GPIO22 (U1 pad 29), 400 kHz planned. Only these two GPIOs are
  wired; all other U1 pins are no-connect.
- `AD0` is tied to GND on the carrier (U2.7), so the MPU6050 address is
  `0x68`. GY-271 expected at `0x1E` (verify QMC5883L `0x0D` fallback on the
  delivered module).
- There is no button, no ToF XSHUT and no interrupt line on the headpiece;
  both sensors are polled on I²C. Do not route peripherals to TX0/RX0.
- Camera is **not** on the ESP32 at all: CAM1 is a separate UVC device on its
  own Pi USB cable. There is no camera data/power net on the carrier.
- Flash the headpiece over the DevKit's USB-UART (CP2102) connector at the
  `+x` board edge; no external 5 V rail exists on the carrier.

### To `verification-test`

- Continuity/short checks on the assembled carrier: `+3V3` and `GND` rails,
  SDA/SCL continuity to U1.26/U1.29 and both modules, no short between SDA and
  SCL, AD0 at 0 V, `+3V3` only from the DevKit regulator.
- Confirm camera isolation: no continuity between any CAM1 pad/cable contact
  and the carrier `+3V3`/`GND`/ESP32 nets; the four camera holes are NPTH
  (no copper); mounting hardware does not short the camera PCB.
- Measure pull-up resistance per I²C line with R1/R2 unpopulated; decide
  R1/R2 population; I²C scan for `0x68` and `0x1E` (or `0x0D`).
- Verify the two direct USB links enumerate independently on the Pi 5 (UVC
  video device + CP2102 ttyUSB), no hub; measure camera formats/bandwidth and
  camera-to-sound/IMU timing.
- Physical fit checks on the 1:1 mockup: camera lens/USB-C exit, casing dashed
  outer outline and integral side strap-keeper openings (22 × 4 mm for a
  ~20 mm × ≤4 mm strap), H1–H4 casing boss/bolt positions, U1 USB access, and
  the assumed 4.0 mm camera standoff; compare the delivered OV9281
  board/holes/lens/USB connector against the ASSUMED geometry before any
  fixture/drilling. Check the casing camera aperture/cone clearance and the
  camera/ESP32 USB wall openings against the casing record and print fit.
- Assembly polarity/orientation: C3 electrolytic polarity, module header
  orientation, U1 on the head side with USB at `+x`.
