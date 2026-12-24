# Pointer carrier PCB design record

KiCad 10 project for the Auris pointer board: schematic, PCB, and project-local
symbol/footprint libraries. Progress against this record is checked against
`hardware.md` (netlist authority) and the provisional handheld layout record
(`handheld/handheld-layout.json` + `handheld-layout.md`); the older proportional
markup (which mapped 1:1 to a 313 x 89 mm board) is superseded and is history
only. Everything below is an **assumption** unless marked **verified** with a
command result.

## Files in this directory

| File | Role |
| --- | --- |
| `pointer.kicad_pro` | Project, net classes (`Default` 0.25 mm / 0.2 mm clearance, `Power` 0.5 mm for `+3V3` and `GND`), design rules (0.6/0.3 mm vias, 0.3 mm copper-to-edge). Unchanged by the handheld re-layout. |
| `pointer.kicad_sch` | Schematic (A3): 39 symbols (35 electrical/power plus the 4 no-pin `MountingHole` symbols H1-H4), 38 wires, 15 labels, 28 no-connect flags. |
| `pointer.kicad_pcb` | PCB: **160 x 55 mm** outline (provisional handheld layout), 2-layer 1.6 mm FR4, placement, routing, two GND pours, two rule areas, four Ø2.8 mm NPTH mounting holes (H1-H4) |
| `pointer.kicad_sym` | Project-local symbols (custom symbols for the four modules and button, `MountingHole`, plus R, C, CP, `+3V3`, `GND`, `PWR_FLAG`) |
| `pointer.pretty/` | Project-local footprints (`ESP32_DevKit_V1_30pin`, `GY521_MPU6050_Module`, `CJMCU531_VL53L1X_Module`, `GY271_HMC5883L_Module`, `SW_Push_4Leg_12mm`, `MountingHole_2.8mm_M2_5`, plus `C_Disc_D3.8mm_W2.6mm_P2.50mm`, `CP_Radial_D5.0mm_P2.00mm`, `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal`) |
| `sym-lib-table`, `fp-lib-table` | Project library tables using `${KIPRJMOD}` |
| `check_pcb.py` | Reproducible `pcbnew` verification script for outline, placement against the handheld JSON, zones, courtyards, nets, track/via sizes, connectivity, pours, keep-outs, blue-zone copper, the mechanical mounting holes, and the **U1 physical 30-pin pinout** anchored to the U1 Fab body/USB end/courtyard; run `python3 pointer/check_pcb.py` from any directory |
| `handheld/` | Provisional ergonomic layout: canonical `handheld-layout.json`, `handheld-layout.md`, 1:1 mockup (SVG/PDF), generator and geometry checks. Owned separately; the PCB follows it. |

All symbol/footprint libraries are project-local; nothing depends on global
KiCad libraries. The ESP32 30-pin physical pinout and pad rows are verified
from the supplied pinout image and the footprint pads were rotated 180° to
match (pad numbers/nets retained). Module bodies, U2/U3/U4 header ordering,
and USB feature are drawn from the recovered/assumed module descriptions and
remain **assumed**, not measured — see OPEN items.

## Board and zones

- Outline: rectangle `(0,0)`–`(160,55)` mm, four `Edge.Cuts` segments, page
  coordinates equal board coordinates. Board thickness 1.6 mm, two copper
  layers (2-layer FR4, assumed 1 oz copper; copper weight is a fab order choice
  and not recorded in the board file). **Provisional handheld envelope** pending
  a physical fit check (see OPEN items).
- **Blue ToF zone** `x 10..36`, `y 18..36` mm: U3 (CJMCU-531 / VL53L1X) sits on
  **B.Cu** with the optical aperture facing out the back (board front is the
  hand/front side), rotated 180° so its header row is at `y = 33.5`, 2.5 mm
  inside the zone's bottom edge `y = 36`. The ToF beam exits the aperture at
  `(23, 27)` along the **board normal** (`-z`, out of the back face, away from
  the front/hand side); in plan view it is out of the page, not in the board
  plane. The JSON record carries the same `[0, 0, -1]` direction. Rule area
  `TOF_ZONE_KEEPOUT` on F.Cu and B.Cu bans **copper pour only** (tracks, vias,
  pads allowed) so the ToF module's own header stubs can enter. No other
  footprint or pour is inside; there are no vias inside; only U3's five own
  B.Cu header stubs enter (four run 2.5 mm to the bottom edge `y = 36`;
  `TOF_XSHUT` runs 15.5 mm across the zone and leaves at the top edge
  `y = 18`, see Routing).
- **Red zone** `x 38..157`, `y 2..53` mm: all non-ToF components are on
  **F.Cu** with their courtyards fully inside the red zone (no exceptions;
  C2 sits at the red zone's left edge, nearest U3). A 2 mm strip
  (`x 36..38`) separates the red zone from the blue ToF zone. Facing the user;
  ESP32 module horizontal with the USB connector at the `+x` end (courtyard
  ends 3.725 mm before the right board edge, `x = 156.275`), and button SW1
  directly left of U1 (`x = 83`, 14.45 mm courtyard gap) for thumb reach.
- **Antenna keep-out** `x 101..110.5`, `y 21..49` mm: the ESP32 PCB antenna at
  U1's `-x` end. This is the old keep-out translated with U1 (relative to U1:
  `x -29..-19.5`, `y -14..+14`). Rule area `ANTENNA_KEEPOUT` on F.Cu and B.Cu
  bans pour, and contains no tracks, vias, or pads. GND pour is excluded from
  both rule areas by the zone filler.
- The hand-support area directly below SW1 (`x 76.725..89.275`,
  `y 41.275..55`) is kept free of components (13.725 mm of clear board); the
  tracks below U1 are copper under solder mask, not components.
- **Mounting holes** H1-H4: four Ø2.8 mm NPTH holes (no net, no copper) for the
  M2.5 hex bolts of the mating two-shell casing. They are mechanical, not
  components, so they are outside the red/blue zone rules (H2 happens to fall
  inside the red rectangle); the GND pours clear them. The project-local
  footprint `MountingHole_2.8mm_M2_5` has one Ø2.8 NPTH pad and a Ø4.4 boss
  envelope courtyard. The schematic carries four no-pin `MountingHole` symbols
  so ERC and schematic parity stay clean. The casing geometry (envelope,
  openings, bosses, hex-bolt stack) is recorded in `handheld-layout.json` under
  `casing` and explained in `handheld-layout.md`.

## Placement (verified by `check_pcb.py`, origins in mm)

| Ref | Footprint (in `pointer.pretty`) | Side | Origin (x, y) | Rot | Value | DNP | Courtyard (x1,y1)–(x2,y2) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| U1 | `ESP32_DevKit_V1_30pin` | F | 130.0, 35.0 | 0° | ESP32_DevKit_V1_30pin | no | (103.725,20.225)–(156.275,49.775) |
| U2 | `GY521_MPU6050_Module` | F | 56.5, 33.5 | 0° | GY-521 (MPU6050) | no | (45.725,25.225)–(67.275,41.775) |
| U3 | `CJMCU531_VL53L1X_Module` | B | 23.0, 27.0 | 180° | CJMCU-531 (VL53L1X) | no | (12.725,20.225)–(33.275,33.775) |
| U4 | `GY271_HMC5883L_Module` | F | 56.5, 10.0 | 0° | GY-271 (HMC5883L) | no | (45.725,2.225)–(67.275,17.775) |
| SW1 | `SW_Push_4Leg_12mm` | F | 83.0, 35.0 | 0° | SW_Push_4Leg_12mm | no | (76.725,28.725)–(89.275,41.275) |
| C1 | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 47.61, 46.5 | 0° | 100nF | no | (46.535,44.925)–(51.185,48.075) |
| C2 | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 39.2, 38.0 | 0° | 100nF | no | (38.125,36.425)–(42.775,39.575) |
| C3 | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 51.42, 23.0 | 0° | 100nF | no | (50.345,21.425)–(54.995,24.575) |
| C4 | `CP_Radial_D5.0mm_P2.00mm` | F | 112.0, 6.0 | 0° | 100uF 50V | no | (110.225,3.225)–(115.775,8.775) |
| R1 | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 112.0, 12.0 | 0° | 4.7k | **DNP** | (110.925,10.475)–(120.695,13.525) |
| R2 | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 112.0, 17.0 | 0° | 4.7k | **DNP** | (110.925,15.475)–(120.695,18.525) |

Notes:

- U1's header rows are at `y = 23.57` (pads **30..16**) and `y = 46.43`
  (pads **15..1**), `x = 112.22..147.78`, 2.54 mm pitch, 22.86 mm row spacing.
  **The physical pinout is verified from the supplied image** and the footprint
  pads were rotated 180° to the physical rows (pad numbers/nets retained):
  top row left→right antenna→USB is `D23, D22(SCL), TX0, RX0, D21(SDA), D19,
  D18, D5, GPIO17/TX2, GPIO16/RX2, D4, D2, D15, GND, 3V3`; bottom row is
  `EN, GPIO36/VP, GPIO39/VN, D34, D35, D32, D33, D25, D26, D27, D14, D12, D13,
  GND, VIN`. Used pads: pad 16 `3V3` `(147.78, 23.57)`, pad 17 `GND`
  `(145.24, 23.57)`, pad 2 `GND` `(145.24, 46.43)`, pad 26 `D21`/SDA
  `(122.38, 23.57)`, pad 29 `D22`/SCL `(114.76, 23.57)`, pad 6 `D27`/XSHUT
  `(135.08, 46.43)`, pad 24 `D18`/BUTTON `(127.46, 23.57)`. Pad 1 is physically
  `VIN` (retained schematic pin/net name `VN`: `unconnected-(U1-VN-Pad1)`),
  pad 13 `VN`, pad 14 `VP`. Delivered module body/silkscreen/USB feature remain
  to verify.
- C1, C3 have pad 1 (`+3V3`) directly under U2 pin 1 / U4 pin 1 and pad 2
  (`GND`) under pin 2, with pad rows at y = 46.5 (C1) and 23.0 (C3) so the
  decoupling loops to the module pins are short and do not overlap the module
  courtyards.
- `C2` is on **F.Cu inside the red zone** at origin (39.2, 38.0), pad 1
  (`+3V3`) at (39.2, 38.0) and pad 2 (`GND`) at (41.7, 38.0). Its courtyard is
  0.125 mm inside the red zone's left edge and 0.425 mm below the blue zone, so
  it is the closest red-zone position to U3 on the same board side. C2.1 is
  10.83 mm (straight line) from U3.1 (29.35, 33.5); the `+3V3` link between them
  is a B.Cu stub of 14.35 mm (4.5 mm from U3.1 down to (29.35, 38.0), 2.5 mm of
  it inside the blue zone, then 9.85 mm across to C2.1) ending at the C2.1
  through-hole pad (no via needed: the pad is accessible on both layers). U3.2
  reaches GND through a B.Cu stub to the via at (26.81, 37.2), and C2.2 ties
  directly into the F.Cu pour. Every via on the board is outside the blue zone
  (nearest is (26.81, 37.2), 1.2 mm below it).
- R1/R2 are placed and routed but marked DNP (footprint `DNP` flag and value
  `4.7k`); populate only after the pull-up audit in `hardware.md`. They sit in
  the free top-right strip above U1.
- `U1` physical pad map (antenna `-x` to USB `+x`, verified from supplied
  image; pads 30..16 top row, pads 15..1 bottom row): top row =
  `D23, D22/SCL, TX0, RX0, D21/SDA, D19, D18, D5, TX2/GPIO17, RX2/GPIO16, D4,
  D2, D15, GND, 3V3`; bottom row = `EN, GPIO36/VP, GPIO39/VN, D34, D35, D32,
  D33, D25, D26, D27, D14, D12, D13, GND, VIN`. Pad 1 is physically `VIN`
  (retained net name `unconnected-(U1-VN-Pad1)`), pad 13 `VN`, pad 14 `VP`.
- Module header orders (assumed, supported by silk labels on each carrier):
  - U2 GY-521: `VCC, GND, SCL, SDA, XDA, XCL, AD0, INT`
  - U3 CJMCU-531: `VCC, GND, SCL, SDA, XSHUT, GPIO1`
  - U4 GY-271: `VCC, GND, SCL, SDA, DRDY`
- Button SW1: generic 12 mm 4-leg tactile footprint with pads 1–2 (one side,
  x = 79.5) and pads 3–4 (opposite side, x = 86.5). Pad 1–2 pair → `BUTTON`,
  pad 3–4 pair → `GND`, matching `INPUT_PULLUP`/active-low firmware. The
  `BUTTON` pads are joined by the F.Cu route to U1.24, and both `GND` pads by
  an explicit 5 mm F.Cu track.
- Tracks may pass under the modules: the carriers are elevated on 2.54 mm
  headers, so copper under a module body is a normal 2-layer carrier choice.
  The only no-copper regions are the antenna keep-out and (for non-ToF nets)
  the blue zone.

### Mounting holes (mechanical NPTH)

| Ref | Footprint | Side | Origin (x, y) | Rot | Value | Hole |
| --- | --- | --- | --- | --- | --- | --- |
| H1 | `MountingHole_2.8mm_M2_5` | F (through) | 10.0, 10.0 | 0° | MountingHole | Ø2.8 NPTH, no net |
| H2 | `MountingHole_2.8mm_M2_5` | F (through) | 150.0, 10.0 | 0° | MountingHole | Ø2.8 NPTH, no net |
| H3 | `MountingHole_2.8mm_M2_5` | F (through) | 10.0, 45.0 | 0° | MountingHole | Ø2.8 NPTH, no net |
| H4 | `MountingHole_2.8mm_M2_5` | F (through) | 157.2, 52.2 | 0° | MountingHole | Ø2.8 NPTH, no net |

The side column is the footprint layer; the hole passes through the whole board.
H4 is 1.4 mm (hole edge) from the +x and bottom board edges and 2.595 mm from the
U1 courtyard. Boss envelopes (Ø4.4) clear every component courtyard. All four
positions come from `handheld-layout.json` `mounting_holes` and are cross-checked
by `check_pcb.py`.

## Netlist and pin map (matches schematic exactly — verified)

| Net | Pins |
| --- | --- |
| `+3V3` | U1.16 (`3V3`), U2.1, U3.1, U4.1, C1.1, C2.1, C3.1, C4.1, R1.1, R2.1 |
| `GND` | U1.2, U1.17, U2.2, U2.7 (`AD0` grounded), U3.2, U4.2, SW1.3, SW1.4, C1.2, C2.2, C3.2, C4.2 |
| `I2C_SDA` | U1.26 (`D21`/GPIO21), U2.4, U3.4, U4.4, R1.2 |
| `I2C_SCL` | U1.29 (`D22`/GPIO22), U2.3, U3.3, U4.3, R2.2 |
| `TOF_XSHUT` | U1.6 (`D27`/GPIO27), U3.5 |
| `BUTTON` | U1.24 (`D18`/GPIO18), SW1.1, SW1.2 |

No-connect (schematic no-connect flags; each has its own KiCad
`unconnected-(...)` net in the PCB so schematic parity is clean): all unused
ESP32 pins (23 pads, including onboard-LED `D2`, physically `VIN` pad 1 whose
retained net name is `unconnected-(U1-VN-Pad1)`, `VN` pad 13 and `VP` pad 14);
U2 `XDA`, `XCL`, `INT`; U3 `GPIO1`; U4 `DRDY`. No power flag errors (ERC
clean) and no external 5 V rail on the board: `+3V3` comes only from the
DevKit's onboard regulator at U1.16.

## Routing

Signal tracks 0.25 mm, `+3V3` 0.5 mm, vias 0.6 mm diameter / 0.3 mm drill
(through 1–16, the only allowed via type), clearance 0.2 mm, copper-to-edge
0.3 mm. All module/header pads are through-hole, so a THT pad is also a layer
transition; the routed board uses **19 vias** (5 `I2C_SCL`, 2 `BUTTON`,
12 `GND`, none on `+3V3`).

| Net | F.Cu (mm) | B.Cu (mm) | Vias | Route summary |
| --- | --- | --- | --- | --- |
| `+3V3` | 244.74 | 14.35 | 0 | U3.1 B.Cu stub (29.35,33.5)→(29.35,38.0) (4.5 mm; 2.5 mm inside the blue zone, exits at `y = 36`) then B.Cu (29.35,38.0)→C2.1 (39.2,38.0) (9.85 mm). F.Cu from C2.1 branches: up `x = 39.2` to `y = 23` then to C3.1 (51.42,23) and U4.1 (51.42,17.5); down `x = 39.2` to `y = 41.5`, across to U2.1/C1.1 at `x = 47.61`, down to `y = 52.5`, trunk `y ≈ 52.5` from `x = 47.61` to `x = 150`, up `x = 150` to `y = 19.5`, across to `x = 112`, up `x = 112` through R2.1 (112,17) and R1.1 (112,12) to C4.1 (112,6); U1.16 (147.78,23.57) connects east to the `x = 150` vertical at `y = 23.57` (the vertical is split at that junction; no `x = 112.22` vertical). |
| `I2C_SCL` | 135.08 | 144.16 | 5 | U3.3 B.Cu stub (24.27,33.5)→(24.27,38.5) (5.0 mm) → via (24.27,38.5) → F.Cu down `x = 24.27` to via (24.27,51.3) → B.Cu trunk `y = 51.3` from `x = 24.27` to `x = 152`. Taps: via (52.69,51.3) F.Cu up to U2.3 (52.69,41.5); via (68.5,51.3) F.Cu up `x = 68.5` to `y = 39.5`, left to `x = 56.5`, up to U4.3 (56.5,17.5); via (152.0,51.3) F.Cu up `x = 152` to `y = 17`, left `y = 17` to R2.2 (119.62,17). U1.29 (114.76,23.57) connects F.Cu up `x = 114.76` to `y = 17`, east to R2.2 (119.62,17); the old U1.29/via branch at `x = 145.24` was removed. |
| `I2C_SDA` | 0 | 309.46 | 0 | All B.Cu, 14 segments: U3.4 (21.73,33.5) down `x = 21.73` to `y = 50.2`; trunk `y = 50.2` from `x = 21.73` to `x = 150`; tap to U2.4 by way of (55.23,50.2)→(55.23,41.5); to U4.4 by way of `x = 68.5` up from `y = 50.2` to `y = 19.2`, left to `x = 59.04`, up to U4.4 (59.04,17.5); to R1.2 by way of `x = 150` up to `y = 20`, left to `x = 124`, up to `y = 9`, left to `x = 119.62`, up to R1.2 (119.62,12); to U1.26 by way of U1.26 (122.38,23.57) down `x = 122.38` to `y = 35`, east to `x = 150` joining the existing `x = 150` SDA vertical (split at `y = 35`). |
| `TOF_XSHUT` | 0 | 168.36 | 0 | All B.Cu, 5 segments: U3.5 (19.19,33.5) up `x = 19.19` to `y = 15.5` (crossing the blue zone to its top edge `y = 18`); across `y = 15.5` to `x = 121.11`; down `x = 121.11` through a pad gap to `y = 48.2`; across to `x = 135.08`; up to U1.6 (135.08,46.43). |
| `BUTTON` | 90.29 | 2.60 | 2 | SW1.1 (79.5,32.5)–SW1.2 (79.5,37.5) (5 mm); down `x = 79.5` to `y = 50.5`; across `y = 50.5` to `x = 111.2`; up to `y = 49.4`; via (111.2,49.4); B.Cu hop to via (113.8,49.4) (2.6 mm); F.Cu across `y = 49.4` to `x = 126.19`, up `x = 126.19` through a pad gap to `y = 28`, east to `x = 127.46`, then up to U1.24 (127.46,23.57). |
| `GND` | 5.0 | 3.7 | 12 | F.Cu/B.Cu pours + 12 GND vias (11 stitching plus the U3.2 exit via at (26.81,37.2)); explicit short tracks: SW1.3–SW1.4 pair (F.Cu, 5 mm at `x = 86.5`), U3.2 B.Cu stub (26.81,33.5)→(26.81,37.2). |

Total routed track length **1117.74 mm** (F.Cu 475.11 mm, B.Cu 642.63 mm,
excluding pour), **56 track segments**, **19 vias**.

- **I²C pair:** SDA and SCL leave U3 as adjacent B.Cu stubs (SCL `x = 24.27`,
  SDA `x = 21.73`) and run on B.Cu trunks toward the U1 end (SCL `y = 51.3`,
  SDA `y = 50.2`), tapping the U2/U4 module pins and the R1/R2 and U1 pads.
  SDA stays on B.Cu for its whole 309.46 mm (0 vias); SCL uses 5 vias (B.Cu
  from U3.3 to the via at (24.27,38.5), F.Cu down to the via at (24.27,51.3),
  then F.Cu taps from the B.Cu trunk at x = 52.69 for U2.3, x = 68.5 for U4.3,
  and x = 152 for R2.2; U1.29 connects F.Cu up x = 114.76 to R2.2 at y = 17).
- **GND:** full-board pours on F.Cu (**7191.2 mm²** filled) and B.Cu
  (**7110.6 mm²** filled), 0.25 mm clearance/min-thickness, thermal relief on
  pads, always-remove-islands, clipped by the two rule areas. **19 vias**
  total, all 0.6/0.3: 12 GND vias (11 stitching vias at (5,5), (10,50), (40,10),
  (75,23), (80,8), (90,54), (95,45), (100,8), (135,10), (155,10), (155,48) plus
  the U3.2 exit via at (26.81,37.2)), 5 `I2C_SCL` vias, and 2 `BUTTON` vias;
  no `+3V3` vias. C2.2 and the other GND pads are through-hole pads inside the
  pours.
- **Copper in the blue zone (verified):** only U3's own five B.Cu header stubs
  (`+3V3`, `GND`, `I2C_SCL`, `I2C_SDA`, `TOF_XSHUT`) run from the pads at
  `y = 33.5`. `+3V3` (x = 29.35), `GND` (x = 26.81), `I2C_SDA` (x = 21.73) and
  `I2C_SCL` (x = 24.27) run down, 2.5 mm inside the zone to its bottom edge
  `y = 36`, then continue outside it (to y = 38.0, 37.2, 50.2 and 38.5). The
  `TOF_XSHUT` stub (x = 19.19) runs up across the zone and leaves at its top
  edge `y = 18` (15.5 mm inside), continuing to `y = 15.5` and across to
  `x = 121.11` before dropping to U1.6 (135.08,46.43). There are no vias
  inside the zone (nearest is the GND via (26.81,37.2), 1.2 mm below; the SCL
  via (24.27,38.5) is 2.5 mm below), no non-U3 pads, no F.Cu tracks, no
  foreign-net tracks, and no pour. U3 pad 6 (`GPIO1`) is unconnected and out of
  the way. In the antenna keep-out: no tracks, vias, pads, or pour.
- **C2 transition:** C2 is on F.Cu; its `+3V3` pad is a through-hole pad, so
  the B.Cu ToF stub terminates directly on it with no via. The GND side uses
  the U3.2 exit via at (26.81, 37.2) and the pours. All vias are at least 1 mm
  outside the blue zone (nearest 1.2 mm).
- **Current capacity (estimate, not measured):** the 0.5 mm `+3V3` trace with
  1 oz outer copper is about 1.4 A at 10 °C rise by IPC-2221
  (`I = 0.048·ΔT^0.44·A^0.725`, `A = 19.7 mil × 1.38 mil`), well above the
  expected load (three sensor breakouts at a few tens of mA total plus ESP32
  peaks). The GND return is the pour, much wider. The bring-up load check is
  the verification-test owner's board acceptance item.
- Silk: reference designators moved off pads/pin labels; module pin functions
  are printed on the carrier footprints; notes mark the ToF zone, antenna
  keep-out, DNP pull-ups, and the red-zone rule. Board title/rev in the title
  block; silk notes updated to 160 x 55 mm.

### Layout assumptions and design-for-manufacture

- 2-layer, 1.6 mm, all through-hole/compatible footprints; hand-solderable
  module headers (2.54 mm pitch), disc capacitor, radial electrolytic, axial
  resistors (lying down, 7.62 mm pitch), 12 mm 4-leg button.
- Pad/drill descriptors (from `pointer.pretty/*.kicad_mod`): U1–U4 module
  headers use 1.0 mm drill with 1.7 mm pads; SW1 uses 1.1 mm drill with 1.8 mm
  pads; C1–C4 and R1/R2 use 0.8 mm drill with 1.6 mm pads. U1 has two
  rectangular pads (pads 1 and 16), U2–U4 and SW1 have a rectangular pad 1,
  and the remaining pads are round. C4 pad 1 (`+`/positive) is a roundrect
  pad and pad 2 (negative, stripe side to GND) is round; the other passives
  have round pads. Verify electrolytic polarity and footprint orientation on
  the physical part before assembly.
- No dedicated test points in this revision: all six nets are reachable at
  through-hole module/header pads, the DNP pull-up pads, and SW1 pads. A
  later revision can add labelled test pads for `+3V3`, `GND`, and I²C before
  production if required by verification-test.
- Mounting: four Ø2.8 mm NPTH holes (H1-H4) for M2.5 hex bolts, no enclosure
  edge treatment on the board itself. The mating two-shell casing is modelled in
  SolidCraft (design assist) and recorded provisionally in `handheld-layout.json`
  `casing`; only the two shells (`Case_Front`, `Case_Back`) are intended to be
  3D printed. The button cap (`Case_Button`) is not printed — it is a separate
  purchased/actuator part TBD with placeholder geometry — and the bolts/nuts
  are hardware, not printed (see print notes in the JSON and OPEN items); it is
  not fabrication authority. The 160 x 55 mm rectangle is still provisional.

## Verification (exact commands and results)

Run from `electronics/pointer/` with KiCad 10.0.9 (`kicad-cli`), Python 3 with
`pcbnew` 10.0.9. Output files went to a temp directory so the repository keeps
only design files.

1. **ERC**

   ```sh
   kicad-cli sch erc --format json --severity-all -o "${TMPDIR:-/tmp}/auris-pointer-erc.json" pointer.kicad_sch
   ```

   Result: `Found 0 violations` (exit 0). JSON report has 1 sheet, 0
   violations across all severities (39 symbols including the four no-pin
   `MountingHole` symbols H1-H4).

2. **DRC with zone refill and schematic parity**

   ```sh
   kicad-cli pcb drc --format json --severity-all --refill-zones --schematic-parity \
     -o "${TMPDIR:-/tmp}/auris-pointer-drc.json" pointer.kicad_pcb
   ```

   Result: `Found 0 violations`, `Found 0 unconnected items`,
   `Found 0 schematic parity issues` (exit 0). JSON: `violations=0`,
   `unconnected_items=0`, `schematic_parity=0`. No severity-filtered items
   (warnings included). The H1-H4 mounting-hole footprints match their
   schematic symbols in reference, value, footprint and description fields.

3. **Netlist cross-check (schematic → PCB)**

   The schematic netlist was exported and checked against the PCB pad-net map:
   the six connected nets above and 23/3/1/1 unconnected-pin nets match exactly;
   DRC schematic parity is 0 and the PCB connectivity object reports
   unconnected count 0 (no airwires).

4. **Python board checks** (retained script `check_pcb.py`, using the `pcbnew`
   API; run from any directory as `python3 electronics/pointer/check_pcb.py`;
   result: **43 PASS checks, `Done; failures: 0`**, exit 0)

   - outline 160.00 × 55.00 mm at (0,0), matching `handheld-layout.json`;
     2 copper layers, thickness 1.6 mm;
   - every footprint's origin, side, and rotation matches `handheld-layout.json`
     and the footprint set matches it exactly (11 electrical components plus the
     mechanical mounting holes H1-H4);
   - **U1 physical 30-pin pinout check** anchored independently to U1's Fab
     body, +X USB feature and courtyard: all 30 pad coordinates match the
     verified board view (F.Cu top row `y = 23.57` pads 30..16; bottom row
     `y = 46.43` pads 15..1), used pad nets match (`16=+3V3`, `2/17=GND`,
     `26=SDA`, `29=SCL`, `6=TOF_XSHUT`, `24=BUTTON`), and all 30 silkscreen
     labels are at the physical row positions (pad 1 `VIN`, pad 13 `VN`,
     pad 14 `VP`, pad 21 `RX2`, pad 22 `TX2`);
   - U3 on B.Cu; U3 courtyard `(12.73,20.23)–(33.27,33.77)` inside blue zone
     (10..36, 18..36); C2 on F.Cu with courtyard
     `(38.12,36.42)–(42.77,39.58)` inside red zone (38..157, 2..53); **all**
     non-ToF component footprints on F.Cu with courtyards inside the red zone
     (no exceptions; mounting holes excluded from the component zone rule); no
     non-U3 pads inside the blue zone;
   - no same-side courtyard overlaps (including the Ø4.4 boss envelopes of
     H1-H4 against component courtyards);
   - mounting holes H1-H4: exactly four in the JSON, one Ø2.8 NPTH pad each,
     no net and no pad copper, exact recorded positions, inside the board edge
     (minimum edge margin 1.40 mm), and no track, via, pad or pour copper inside
     the hole or its 0.25 mm clearance;
   - net membership for all six connected nets matches the schematic pin sets
     and U3 pads 1–5 carry `+3V3`, `GND`, `I2C_SCL`, `I2C_SDA`, `TOF_XSHUT`;
     no unexpected connected nets;
   - track widths: signals 0.25 mm, `+3V3` 0.5 mm; all **19 vias** 0.6/0.3 mm
     (5 SCL, 2 BUTTON, 12 GND);
   - unconnected items / airwires = 0;
   - GND pours exist on F.Cu and B.Cu; two rule areas (ToF zone, antenna
     keep-out) ban pour only; pour absent inside the blue zone and antenna
     keep-out at sample points ((14,22), (32,32); (105,35)) and present in open
     board areas ((80,8), (80,45), (140,52));
   - no vias inside the blue zone; the only copper tracks inside the zone are
     B.Cu stubs with one endpoint at a U3 pad of the matching net; no tracks or
     vias in the antenna keep-out.

No check was marked passing without a command result above. ERC/DRC clean
means the design passes KiCad's electrical/geometry rules under the stated
footprint assumptions; it does not prove the physical modules match those
footprints.

## OPEN items and risks

| Item | Status / action |
| --- | --- |
| Mechanical envelope 160 x 55 mm, grip and button reach | **PROVISIONAL** — from the handheld layout record and 1:1 mockup; needs a physical fit check (and the separate SolidCraft 3D model, kept in lockstep by its owner). Four Ø2.8 NPTH mounting holes (H1-H4) are on the board; the mating two-shell casing is modelled in SolidCraft and recorded in `handheld-layout.json` `casing`. The two shells (`Case_Front`, `Case_Back`) are intended to be 3D printed; the button cap (`Case_Button`) is not printed (separate purchased/actuator part TBD, placeholder geometry) and the M2.5 bolts/nuts are standard hardware, not printed. |
| Casing fastening (4× M2.5 hex bolts + hex nuts) | **PROVISIONAL** — Ø2.8 holes clear a Ø2.5 shank; Ø4.4 bosses and 4.0 mm across-flats head/nut (4.619 across corners), 1.6 mm head and 2.0 mm nut heights, ~30 mm bolt are assumptions. No recess/counterbore; head and nut protrude from the outer faces. The bosses seat on the PCB faces and only the Ø2.8 hole/0.25 mm copper clearance is enforced — no separate copper keep-out under the Ø4.4 boss envelope. Verify hardware, tolerances and fit. |
| Casing 3D printing (shells only) | **OPEN** — only the two shells are intended to be 3D printed (polymer; material/process TBD). `Case_Button` is not printed: it is separate placeholder geometry for a purchased button cap/switch actuator (part TBD — verify Ø5.5 placeholder/Ø7 opening, 0.75 mm radial clearance and 2.0 mm protrusion when chosen). Bolts/nuts are not printed. `casing.print_notes` records: print only `Case_Front`/`Case_Back`; open trays printed outer-face-down; USB slot (8 × 3.6 mm) bridge may need support; clearances/shrink unadjusted (2.0 mm walls, Ø4.4 boss with Ø2.8 hole = 0.8 mm radial wall, 0.75 mm radial button clearance); Ø2.8 holes may need reaming; no fillets/draft/lip/gasket/thread inserts. Test-print and fit check required. |
| ToF beam normal to the board | **ASSUMPTION** — the aperture faces out the back (`-z` board normal), per U3's back-side mounting. Confirm the module's optical centre and aperture geometry on the delivered part. |
| Module header order (U2 8-pin, U3 6-pin, U4 5-pin) | **OPEN** — assumed from `hardware.md`; verify against delivered physical boards before assembly. Silk labels every header pin by function; if an order differs, the footprint pad positions/nets must be corrected (schematic symbols stay per-function). |
| ESP32 DevKit V1 header order and silk `VN`/`VIN` duplicate | **PINOUT RESOLVED from supplied image; footprint pads rotated 180° to physical rows** — top row pads 30..16 = `D23..3V3`, bottom row pads 15..1 = `EN..VIN`; pad 1 physically `VIN` (retained `unconnected-(U1-VN-Pad1)`), pad 13 `VN`, pad 14 `VP`; all 30 pads/nets/labels checked by `check_pcb.py`. **Still verify** delivered board silkscreen, header spacing (assumed 22.86 mm rows, 1×15, body 52×29 mm) and USB feature at `+x`. |
| Button body/leg pitch | **OPEN** — 12 mm 4-leg generic footprint; verify delivered part leg spacing and contact pairing (assumed pads 1–2 / 3–4 joined). |
| Module body outlines / mounting holes | **OPEN** — courtyard/body sizes are assumed (GY-521 21×16, CJMCU-531 20×13, GY-271 21×15, DevKit 52×29 mm); the U1 physical pinout is verified/corrected but the delivered DevKit body/silkscreen/USB feature and the other module bodies still need measurement; adjust footprints if mechanical supports/enclosure need changes. The board's H1-H4 mounting holes and the shell bosses are provisional. |
| R1/R2 pull-up population | **DNP** — fit only after measuring GY-521 and GY-271 onboard pull-ups (see `hardware.md` audit). Both footprints are placed in the top-right strip and remain DNP/value 4.7k in the PCB. |
| GY-271 chip identity (HMC5883L `0x1E` vs QMC5883L `0x0D`) | **OPEN** — verify on delivery; same footprint/wiring either way. |
| Copper weight / stackup | **ASSUMPTION** — 1 oz outer described in the current estimate; set at fab order. |
| Mechanical: ToF field of view, enclosure cutouts, USB access | **OPEN** — U3 on B inside the blue zone, its aperture normal to the board, and USB at the `+x` end follow the layout record. The provisional casing has a Ø5.0 ToF beam hole at (23,27) through the back wall, a USB opening in the front +x wall, and a Ø7.0 button opening with a Ø5.5 button cap/plunger that protrudes 2.0 mm beyond the outer front face; all must be checked against final mechanics and the physical fit. |
| C2 remote decoupling | C2 stays on F.Cu at the red zone's left edge, 10.83 mm (straight line) from U3.1, tied by a 14.35 mm B.Cu stub into the C2.1 through-hole pad; GND via at U3.2 (26.81,37.2). Verify VL53L1X supply integrity during board bring-up if decoupling proves marginal. |
| No dedicated test points | Recommended for a production revision; all nets are probeable at THT pads now. |
| Audio/USB power architecture | USB link and connector are unpinned project-level choices; this board uses the covered micro-USB of the DevKit for power and flashing. |

## Handoff

### To `embedded-firmware`

- Pin map for each board symbol/footprint: I²C SDA `D21`/GPIO21 (U1 pad 26),
  SCL `D22`/GPIO22 (U1 pad 29), ToF XSHUT `D27`/GPIO27 (U1 pad 6), button
  `D18`/GPIO18 (U1 pad 24, active low with `INPUT_PULLUP`).
- `AD0` is tied to GND on the carrier, so MPU6050 address is `0x68`; VL53L1X
  `0x29`; HMC5883L expected `0x1E` (verify QMC5883L `0x0D` fallback).
- XSHUT is driven by GPIO27 only — do not leave it floating; hold low ≥10 ms,
  release high, wait ≥100 ms before I²C traffic (`hardware.md`).
- Flashing is over the DevKit's USB-UART (CP2102) with the USB connector at
  the `+x` board end; no external 5 V rail exists on the carrier.

### To `verification-test`

- Board acceptance checks to run on the assembled pointer: continuity of the
  six nets, `+3V3`/`GND` shorts check, pull-up resistance measurement per
  line with R1/R2 unpopulated, button press/release logic levels, ToF XSHUT
  startup timing, I²C scans for `0x68`, `0x29`, `0x1E` (or `0x0D`), a current
  draw check against the 0.5 mm `+3V3` route estimate, and a VL53L1X
  supply-noise check with C2 at its red-zone location.
- Physical checks on the printed 1:1 mockup: thumb reaches SW1, the ToF
  aperture is unobstructed and points out the back, and the clear area below
  the button supports the hand.
- Casing fit: the four Ø2.8 NPTH holes take M2.5 hex bolts; check the bolt/nut
  stack (hex head on the outer back face, hex nut on the outer front face),
  boss alignment, ToF beam-hole alignment with the U3 aperture, and USB/button
  opening alignment. Test-print the two printed shells (`Case_Front`,
  `Case_Back`) and check print clearances/shrink, the USB-slot bridge, and ream
  the Ø2.8 holes if needed; the button cap is a purchased part (placeholder
  Ø5.5 geometry), so verify its fit and 2.0 mm protrusion when chosen.
- Open mechanical checks listed above belong with enclosure bring-up.
