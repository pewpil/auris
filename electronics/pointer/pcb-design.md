# Pointer carrier PCB design record

KiCad 10 project for the Auris pointer board: schematic, PCB, and project-local
symbol/footprint libraries. Progress against this record is checked against
`hardware.md` (netlist authority) and `AGENTS.md` (placement constraints).
Everything below is an **assumption** unless marked **verified** with a command
result.

## Files in this directory

| File | Role |
| --- | --- |
| `pointer.kicad_pro` | Project, net classes (`Default` 0.25 mm / 0.2 mm clearance, `Power` 0.5 mm for `+3V3` and `GND`), design rules (0.6/0.3 mm vias, 0.3 mm copper-to-edge) |
| `pointer.kicad_sch` | Schematic (A3): 35 symbols, 38 wires, 15 labels, 28 no-connect flags |
| `pointer.kicad_pcb` | PCB: 313 × 89 mm outline, 2-layer 1.6 mm FR4, placement, routing, two GND pours, two rule areas |
| `pointer.kicad_sym` | Project-local symbols (custom symbols for the four modules and button, plus R, C, CP, `+3V3`, `GND`, `PWR_FLAG`) |
| `pointer.pretty/` | Project-local footprints (`ESP32_DevKit_V1_30pin`, `GY521_MPU6050_Module`, `CJMCU531_VL53L1X_Module`, `GY271_HMC5883L_Module`, `SW_Push_4Leg_12mm`, plus `C_Disc_D3.8mm_W2.6mm_P2.50mm`, `CP_Radial_D5.0mm_P2.00mm`, `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal`, `SW_Push_4Leg_12mm`) |
| `sym-lib-table`, `fp-lib-table` | Project library tables using `${KIPRJMOD}` |
| `check_pcb.py` | Reproducible `pcbnew` verification script for outline, placement zones, courtyards, nets, track/via sizes, connectivity, pours, keep-outs, and blue-zone copper; run `python3 check_pcb.py` |

All symbol/footprint libraries are project-local; nothing depends on global
KiCad libraries. Footprint bodies, header ordering, and silk labels are drawn
from the recovered module descriptions and are **assumed**, not measured — see
OPEN items.

## Board and zones

- Outline: rectangle `(0,0)`–`(313,89)` mm, four `Edge.Cuts` segments, page
  coordinates equal board coordinates. Board thickness 1.6 mm, two copper
  layers (2-layer FR4, assumed 1 oz copper; copper weight is a fab order choice
  and not recorded in the board file).
- **Blue ToF zone** `x 43..76`, `y 30..59` mm: U3 (CJMCU-531 / VL53L1X) sits on
  **B.Cu** with the optical sensor facing out the back (board top is the
  front/hand side; U3 rotated 180° on B so its header row is at the zone's
  bottom edge, `y = 57.5`). Rule area `TOF_ZONE_KEEPOUT` on F.Cu and B.Cu bans
  **copper pour only** (tracks, vias, pads allowed) so the ToF module's own
  header stubs can enter. No other footprint or pour is inside; there are no
  vias inside; only U3's five own B.Cu header stubs enter the zone.
- **Red zone** `x 86..305`, `y 2..87` mm: all non-ToF components are on
  **F.Cu** with their courtyards fully inside the red zone (no exceptions;
  C2 sits at the red zone's left edge, nearest U3). Facing the user;
  ESP32 module horizontal with USB connector at the `+x` end (`x ≈ 300`),
  button SW1 at the bottom right for thumb reach.
- **Antenna keep-out** `x 245..254.5`, `y 8..36` mm (ESP32 PCB antenna at the
  `-x` end of U1): rule area `ANTENNA_KEEPOUT` on F.Cu and B.Cu bans pour, and
  contains no tracks or vias. GND pour is excluded from both rule areas by the
  zone filler.

## Placement (verified by `check_pcb.py`, origins in mm)

| Ref | Footprint (in `pointer.pretty`) | Side | Origin (x, y) | Rot | Value | DNP | Courtyard (x1,y1)–(x2,y2) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| U1 | `ESP32_DevKit_V1_30pin` | F | 274.0, 22.0 | 0° | ESP32_DevKit_V1_30pin | no | (247.72,7.22)–(300.27,36.77) |
| U2 | `GY521_MPU6050_Module` | F | 105.0, 45.0 | 0° | GY-521 (MPU6050) | no | (94.22,36.73)–(115.78,53.27) |
| U3 | `CJMCU531_VL53L1X_Module` | B | 59.5, 51.0 | 180° | CJMCU-531 (VL53L1X) | no | (49.23,44.23)–(69.78,57.77) |
| U4 | `GY271_HMC5883L_Module` | F | 105.0, 16.0 | 0° | GY-271 (HMC5883L) | no | (94.22,8.22)–(115.78,23.77) |
| SW1 | `SW_Push_4Leg_12mm` | F | 288.0, 72.0 | 0° | SW_Push_4Leg_12mm | no | (281.73,65.72)–(294.27,78.28) |
| C1 | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 96.11, 58.0 | 0° | 100nF | no | (95.03,56.42)–(99.69,59.58) |
| C2 | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 87.2, 60.0 | 0° | 100nF | no | (86.12,58.42)–(90.78,61.58) |
| C3 | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 99.92, 29.0 | 0° | 100nF | no | (98.84,27.43)–(103.50,30.57) |
| C4 | `CP_Radial_D5.0mm_P2.00mm` | F | 256.0, 41.0 | 0° | 100uF 50V | no | (254.22,38.23)–(259.77,43.77) |
| R1 | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 262.0, 42.0 | 0° | 4.7k | **DNP** | (260.93,40.48)–(270.69,43.52) |
| R2 | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 262.0, 48.0 | 0° | 4.7k | **DNP** | (260.93,46.48)–(270.69,49.52) |

Notes:

- C1, C3 have pad 1 (`+3V3`) directly under U2 pin 1 / U4 pin 1 and pad 2
  (`GND`) under pin 2, with pad rows at y = 58.0 (C1) and 29.0 (C3) so the
  decoupling loops to the module pins are short and do not overlap the module
  courtyards.
- `C2` is on **F.Cu inside the red zone** at origin (87.2, 60.0), pad 1
  (`+3V3`) at (87.2, 60.0) and pad 2 (`GND`) at (89.7, 60.0). It is placed at
  the left edge of the red zone (courtyard left edge 86.12) just below the
  blue zone (courtyard top 58.42) so it is the closest red-zone position to
  U3 on the same board side. Its `+3V3` route reaches U3.1 through a via at
  (65.85, 62.0), and U3.2 reaches GND through a via at (63.31, 62.0); both
  vias are outside the blue zone (`y = 62.0 > 59`). The decoupling pair is
  therefore ~21.5 mm from U3 rather than the ~4 mm a back-side placement
  would give, because only the ToF is allowed on the back inside the blue
  zone. C2's `GND` pad ties directly into the F.Cu pour.
- R1/R2 are placed and routed but marked DNP (footprint `DNP` flag and value
  `4.7k`); populate only after the pull-up audit in `hardware.md`.
- `U1` pad map: pads 1–15 = top silk row left→right (`VN,GND,D13,D12,D14,D27,
  D26,D25,D33,D32,D35,D34,VN,VP,EN`), pads 16–30 = bottom row (`3V3,GND,D15,
  D2,D4,RX2,TX2,D5,D18,D19,D21,RX0,TX0,D22,D23`). Header rows are at
  `y = 10.57` and `33.43`; 22.86 mm row spacing. **The header order is an
  assumption** pending physical check.
- Module header orders (assumed, supported by silk labels on each carrier):
  - U2 GY-521: `VCC, GND, SCL, SDA, XDA, XCL, AD0, INT`
  - U3 CJMCU-531: `VCC, GND, SCL, SDA, XSHUT, GPIO1`
  - U4 GY-271: `VCC, GND, SCL, SDA, DRDY`
- Button SW1: generic 12 mm 4-leg tactile footprint with pads 1–2 (one side,
  x = 284.5) internally joined and pads 3–4 (opposite side, x = 291.5) joined;
  pad 1–2 pair → `BUTTON`, pad 3–4 pair → `GND`, matching
  `INPUT_PULLUP`/active-low firmware. Both `BUTTON` pads are joined by the
  F.Cu track (not by a library-internal pad join), and both `GND` pads by an
  explicit F.Cu track.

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
ESP32 pins (23 pads, including onboard-LED `D2`, both `VN` pads and `VP`);
U2 `XDA`, `XCL`, `INT`; U3 `GPIO1`; U4 `DRDY`. No power flag errors (ERC
clean) and no external 5 V rail on the board: `+3V3` comes only from the
DevKit's onboard regulator at U1.16.

## Routing

Signal tracks 0.25 mm, `+3V3` 0.5 mm, vias 0.6 mm diameter / 0.3 mm drill
(through 1–16, the only allowed via type), clearance 0.2 mm, copper-to-edge
0.3 mm. All module/header pads are through-hole, so layer changes only occur
where a route needs to cross.

| Net | F.Cu (mm) | B.Cu (mm) | Vias | Route summary |
| --- | --- | --- | --- | --- |
| `+3V3` | 309.5 | 4.5 | 1 | U1.16 → C4.1 → R1.1/R2.1 → trunk down to y = 72 and west along y = 72 to x = 87.2; down x = 87.2 through C2.1 at (87.2, 60.0), with a branch at (87.2, 62.0) west along y = 62.0 to via at (65.85, 62.0) → B.Cu stub (65.85, 62.0)→(65.85, 57.5) to U3.1. Left cluster branch from (96.11, 72.0) up x = 96.11 to y = 32.5, across to x = 99.92, up to U4.1; C1.1, C3.1 sit on that branch |
| `I2C_SCL` | 74.9 | 251.0 | 2 | From U3.3 on B.Cu south out of zone to y = 64.0, then the B.Cu corridor east along y = 64.0 to x = 289.24; via to F.Cu up x = 289.24 to U1.29. U2/U4 branch: via at (101.19, 64) → F.Cu up x = 101.19 → y = 32 → U4.3, with U2.3 tapped at x = 101.19. R2.2 drops straight on B.Cu at x = 269.62 to the y = 64 trunk |
| `I2C_SDA` | 107.3 | 232.4 | 3 | From U3.4 on B.Cu south to y = 66.5, B.Cu corridor east along y = 66.5 to x = 281.62; via to F.Cu up x = 281.62 to U1.26. Branch via at (103.73, 66.5) → F.Cu up x = 103.73 → y = 34 → U4.4, with U2.4 tapped at x = 103.73. R1.2 goes F.Cu east from (269.62, 42.0) to (272.5, 42.0), down x = 272.5 to via at (272.5, 66.5), then joins the B.Cu corridor along y = 66.5 |
| `TOF_XSHUT` | 275.8 | 2.5 | 1 | U1.6 up x = 268.92 to y = 4.0, west along the top edge y = 4.0 to x = 80.0, down x = 80.0 to y = 60.0, west to x = 55.69; via at (55.69, 60) → B.Cu stub up into zone to U3.5 |
| `BUTTON` | 49.0 | 0 | 0 | U1.24 down x = 276.54 to y = 67.5, east to x = 284.5, then straight down x = 284.5 from y = 67.5 through SW1.1 at (284.5, 69.5) and ending at SW1.2 at (284.5, 74.5); this single F.Cu track connects both button pads |
| `GND` | 5.0 | 4.5 | 21 | F.Cu/B.Cu pours + 20 stitching vias plus the U3.2 exit via at (63.31, 62.0); explicit short tracks: SW1.3–SW1.4 pair (F.Cu), U3.2 B.Cu stub (63.31, 57.5)→(63.31, 62.0); C2.2 ties directly to the F.Cu pour |

- **I²C pair:** SDA and SCL run as a parallel pair on the B.Cu corridor south of
  the blue zone (`y = 64.0` SCL, `y = 66.5` SDA, 2.5 mm pitch) from the left
  cluster to the ESP32 side, then short F.Cu rises to U1.26/U1.29. The
  branch-to-U2/U4 runs are also paired (`x = 101.19` SCL, `x = 103.73` SDA,
  2.54 mm pitch) and terminate at the module pins.
- **GND:** full-board pours on F.Cu (25337.3 mm² filled) and B.Cu
  (25635.7 mm² filled), 0.25 mm clearance/min-thickness, thermal relief on
  pads, always-remove-islands, clipped by the two rule areas. 20 stitching
  vias plus the U3.2 exit via at (63.31, 62.0) (21 GND vias in total, 0.6/0.3)
  tie the pours together outside keep-outs. C2.2 is a through-hole pad inside
  the F.Cu pour.
- **Copper in the blue zone (verified):** only U3's own five B.Cu header stubs
  (`+3V3`, `GND`, `I2C_SCL`, `I2C_SDA`, `TOF_XSHUT`) cross the zone boundary
  at `y = 59` to reach the module pads at `y = 57.5`; only the last 1.5 mm of
  each stub lies inside the zone. There are no vias inside the zone, no
  non-U3 pads, no F.Cu tracks, no foreign-net tracks, and no pour. U3 pad 6
  (`GPIO1`) is unconnected and out of the way. In the antenna keep-out: no
  tracks, vias, or pour.
- **C2 transition:** C2 is on F.Cu; to reach the B-side U3 header on the other
  side of the blue zone, `+3V3` uses via (65.85, 62.0) and `GND` uses via
  (63.31, 62.0). Both are 3 mm below the blue zone, and their B.Cu tracks run
  vertically to U3 pads 1 and 2. The F.Cu `+3V3` branch runs at y = 62.0,
  clear of the `/TOF_XSHUT` F.Cu run at y = 60.0 (2.0 mm centre spacing,
  1.625 mm edge-to-edge for a 0.5 mm and a 0.25 mm track).
- **Current capacity (estimate, not measured):** the 0.5 mm `+3V3` trace with
  1 oz outer copper is about 1.4 A at 10 °C rise by IPC-2221
  (`I = 0.048·ΔT^0.44·A^0.725`, `A = 19.7 mil × 1.38 mil`), well above the
  expected load (three sensor breakouts at a few tens of mA total plus ESP32
  peaks). The GND return is the pour, much wider. The bring-up load check is
  the verification-test owner's board acceptance item.
- Silk: reference designators moved off pads/pin labels; module pin functions
  are printed on the carrier footprints; notes mark the ToF zone, antenna
  keep-out, DNP pull-ups, and red-zone rule. Board title/rev in the title block.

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

## Verification (exact commands and results)

Run from `electronics/pointer/` with KiCad 10.0.9 (`kicad-cli`), Python 3 with
`pcbnew` 10.0.9. Output files went to a temp directory so the repository keeps
only design files.

1. **ERC**

   ```sh
   kicad-cli sch erc --format json --severity-all -o "${TMPDIR:-/tmp}/auris-pointer-erc.json" pointer.kicad_sch
   ```

   Result: `Found 0 violations` (exit 0). JSON report has 1 sheet, 0
   violations across all severities.

2. **DRC with zone refill and schematic parity**

   ```sh
   kicad-cli pcb drc --format json --severity-all --refill-zones --schematic-parity \
     -o "${TMPDIR:-/tmp}/auris-pointer-drc.json" pointer.kicad_pcb
   ```

   Result: `Found 0 violations`, `Found 0 unconnected items`,
   `Found 0 schematic parity issues` (exit 0). JSON: `violations=0`,
   `unconnected_items=0`, `schematic_parity=0`. No severity-filtered items
   (warnings included).

3. **Netlist cross-check (schematic → PCB)**

   The schematic netlist was exported and checked against the PCB pad-net map:
   the six connected nets above and 23/3/1/1 unconnected-pin nets match exactly;
   DRC schematic parity is 0 and the PCB connectivity object reports
   unconnected count 0 (no airwires).

4. **Python board checks** (retained script `check_pcb.py`, using the `pcbnew`
   API; run from `electronics/pointer/` as `python3 check_pcb.py`; result:
   `Done; failures: 0`)

   - outline 313.00 × 89.00 mm at (0,0), 2 copper layers, thickness 1.6 mm;
   - U3 on B.Cu; U3 courtyard `(49.23,44.23)–(69.78,57.77)` inside blue zone
     (43..76, 30..59); C2 on F.Cu with courtyard
     `(86.12,58.42)–(90.78,61.58)` inside red zone (86..305, 2..87); **all**
     non-ToF footprints on F.Cu with courtyards inside the red zone (no
     exceptions); no non-U3 pads inside the blue zone;
   - no same-side courtyard overlaps;
   - net membership for all six connected nets matches the schematic pin sets
     and U3 pads 1–5 carry `+3V3`, `GND`, `I2C_SCL`, `I2C_SDA`, `TOF_XSHUT`;
     no unexpected connected nets;
   - track widths: signals 0.25 mm, `+3V3` 0.5 mm; all 28 vias 0.6/0.3 mm;
   - unconnected items / airwires = 0;
   - GND pours exist on F.Cu and B.Cu; two rule areas (ToF zone, antenna
     keep-out) ban pour only; pour absent inside the blue zone and antenna
     keep-out at sample points and present in open board areas;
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
| Module header order (U2 8-pin, U3 6-pin, U4 5-pin) | **OPEN** — assumed from `hardware.md`; verify against delivered physical boards before assembly. Silk labels every header pin by function; if an order differs, the footprint pad positions/nets must be corrected (schematic symbols stay per-function). |
| ESP32 DevKit V1 header order and silk `VN`/`VIN` duplicate | **OPEN** — recovered pin map has `VN` twice; both are NC here, and the used pins (`3V3, GND, D18, D21, D22, D27`) are unambiguous. Check physical silkscreen and header spacing (assumed 22.86 mm rows, 1×15, body 52×29 mm, USB at `+x`). |
| Button body/leg pitch | **OPEN** — 12 mm 4-leg generic footprint; verify delivered part leg spacing and contact pairing (assumed pads 1–2 / 3–4 joined). |
| Module body outlines / mounting holes | **OPEN** — courtyard/body sizes are assumed (GY-521 21×16, CJMCU-531 20×13, GY-271 21×15, DevKit 52×29 mm); measure delivered modules and adjust footprints if mechanical supports/enclosure need mounting holes (none designed here). |
| R1/R2 pull-up population | **DNP** — fit only after measuring GY-521 and GY-271 onboard pull-ups (see `hardware.md` audit). |
| GY-271 chip identity (HMC5883L `0x1E` vs QMC5883L `0x0D`) | **OPEN** — verify on delivery; same footprint/wiring either way. |
| Copper weight / stackup | **ASSUMPTION** — 1 oz outer described in the current estimate; set at fab order. |
| Mechanical: ToF field of view, enclosure cutouts, USB access | **OPEN** — U3 on B inside blue zone and USB at +x end are placed per the red/blue markup; enclosure and ToF window must be checked against final mechanics. |
| C2 remote decoupling | C2 must stay on F.Cu inside the red zone; it sits at the red zone's left edge, ~21.5 mm from U3, with `+3V3` and `GND` via transitions at y = 62.0 outside the blue zone. Verify VL53L1X supply integrity during board bring-up if decoupling proves marginal. |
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
  startup timing, I²C scans for `0x68`, `0x29`, `0x1E` (or `0x0D`), and a
  current draw check against the 0.5 mm `+3V3` route estimate, and a
  VL53L1X supply-noise check with C2 at its red-zone location.
- Open mechanical checks listed above belong with enclosure bring-up.
