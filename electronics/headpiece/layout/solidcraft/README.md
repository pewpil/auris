# Headpiece carrier, camera, casing, and cased assembly — provisional SolidCraft 3D mockups

Status: **PROVISIONAL — design-assist visualizations only, not fabrication authority.**
Derived 1:1 (mm) from [`../headpiece-layout.json`](../headpiece-layout.json) (source of truth
for placement) and the KiCad footprints in [`../../headpiece.pretty/`](../../headpiece.pretty/).
Built and checked with the SolidCraft MCP tools in a headless session.

Three related designs live in this folder:

| Design | Bodies | Purpose |
| --- | --- | --- |
| `headpiece-assembly.sc` | 23 | Uncased electronics: carrier PCB, U1, U2/U3, passives, camera on standoffs, illustrative USB tails |
| `headpiece-casing.sc` | 10 | Two-shell casing + integral strap keepers + M2.5 bolts/nuts (no electronics) |
| `headpiece-cased-assembly.sc` | 33 | Both together in identical coordinates, separate named bodies; closed casing by default |

All heights, camera module dimensions, standoff/screw hardware, cable tails, casing/strap
fit and fastener lengths are assumed blockouts for 3D lockstep; nothing here is a
measurement of a delivered part.

## Files

| File | Bytes | What |
| --- | --- | --- |
| `headpiece-assembly.sc` | 117849 | Uncased electronics (23 bodies) |
| `headpiece-assembly.step` | 234571 | STEP export (23 `MANIFOLD_SOLID_BREP` solids) |
| `headpiece-assembly.stl` | 7119184 | Binary STL (142382 triangles) |
| `build-headpiece-assembly.ts` | 7294 | `run_script` program for the 23-body uncased model (50 commands) |
| `headpiece-casing.sc` | 239632 | Casing-only design (10 bodies) |
| `headpiece-casing.step` | 226451 | STEP export (10 `MANIFOLD_SOLID_BREP` solids) |
| `headpiece-casing.stl` | 7356484 | Binary STL (147128 triangles) |
| `build-headpiece-casing.ts` | 7891 | `run_script` program for the casing (64 commands) |
| `headpiece-cased-assembly.sc` | 309099 | Combined cased assembly (33 bodies, closed default) |
| `headpiece-cased-assembly.step` | 459591 | STEP export (33 `MANIFOLD_SOLID_BREP` solids) |
| `headpiece-cased-assembly.stl` | 14475584 | Binary STL (289510 triangles) |
| `build-headpiece-cased-assembly.ts` | 11494 | `run_script` program for the 33-body combined model (114 commands) |
| `views/front.png` | 32802 | Uncased top view = front (`F.Cu`, +Z) camera side |
| `views/back.png` | 32234 | Uncased bottom view = back (`B.Cu`, −Z) head side |
| `views/iso-front.png` | 78100 | Uncased isometric from above |
| `views/iso-back.png` | 74694 | Uncased isometric from below |
| `views/camera-detail.png` | 83642 | Uncased close-up: lens, PCB, standoffs, four screw heads, USB-C plug and cable exiting −X |
| `views/usb-left.png` | 81646 | Uncased elevated view from the left (−X) |
| `views/usb-right.png` | 70785 | Uncased view from the right/front (+X) |
| `views/casing-iso-front.png` | 68965 | Casing isometric from the front/+Z side |
| `views/casing-iso-back.png` | 68922 | Casing isometric from the back/−Z side |
| `views/casing-front-top.png` | 38866 | Casing top view = front side: aperture, four nuts, both strap keepers |
| `views/casing-back-bottom.png` | 30528 | Casing bottom view = back side: four bolt heads, both keepers |
| `views/casing-strap-detail.png` | 93797 | Close-up of the left strap keeper and its 22 × 4 mm opening (camera wall slot also visible) |
| `views/casing-camera-aperture.png` | 108265 | Close-up of the Ø26 camera aperture in the front wall |
| `views/casing-cable-openings.png` | 81499 | Left (−X) wall view: camera USB-C opening (Z 6.5..11.0) and keeper |
| `views/casing-esp32-usb-opening.png` | 81211 | Right (+X) wall view: ESP32 USB opening (Z −10.8..−6.5) in `Case_Back` |
| `views/cased-iso-front.png` | 68333 | Closed combined assembly from the front: aperture shows lens, left cable exits its opening, keepers/nuts |
| `views/cased-iso-back.png` | 69001 | Closed combined assembly from below: Case_Back, bolt heads, both tails, keepers |
| `views/cased-front-shell-open.png` | 97871 | `Case_Front` hidden: uncased electronics sitting in `Case_Back` (bolts/nuts remain) |
| `views/cased-back-shell-open.png` | 84780 | `Case_Back` + bolts/nuts hidden: electronics inside the `Case_Front` tray |

Every render is a 1400 × 900 GPU PNG (`renderer: "gpu"`), `grid: false`, `axes: false`;
all were visually inspected and validated as PNGs (signature, IHDR 1400 × 900, IEND).
The casing and combined files save all 8 hex sketches hidden; the uncased model creates no
sketches.

## Coordinate mapping

Layout JSON is the KiCad board frame (`+x` right/USB end, `+y` down the page, `+z` out of
the front `F.Cu` camera face). SolidCraft is Y-up, Z-up:

```
SolidCraft X = layout x - 48        (board centre at X = 0, +X = USB/ESP32 end)
SolidCraft Y = 24 - layout y        (+Y = layout page top)
SolidCraft Z = 0 at the board BACK face, +1.6 at the FRONT face
```

- Board slab: X ∈ [−48, 48], Y ∈ [−24, 24], Z ∈ [0, 1.6] (96 × 48 × 1.6 mm).
- **Front (KiCad F.Cu) = +Z**, camera/outward side: CAM1, U2, U3, C1–C3, R1/R2.
- **Back (KiCad B.Cu) = −Z**, head side: U1 ESP32 and the camera screw heads.
- Casing split plane **Z = 0.8**; casing outer envelope **X [−51, 51], Y [−27, 27],
  Z [−14.0, 16.1]** before the strap keepers (which reach X ±57, Y 30).
- This is a y-down → Y-up conversion, not a mirror; `front.png` reproduces the layout page.

## Electronics (23 bodies, uncased)

- **CAM1 is mechanically mounted only.** Its 25 × 25 mm board sits on four Ø4.0 × 4.0 mm
  standoffs (Z 1.6 → 5.6) over the carrier and is held by four back-side M2 pan-head
  screws through H5–H8. It has **no electrical pads, nets, traces, or body connecting it to
  the carrier, U1, +3V3 or GND**.
- **Two independent direct host USB links, no hub.** The camera's USB-C plug/cable exits the
  module's −x edge and leaves the assembly at **X = −64** (`CAM1_USB` + `CAM1_USB_Cable`).
  The ESP32 DevKit's USB connector and cable exit the opposite `+x` board end and leave at
  **X = +64** (`U1_USB` + `U1_USB_Cable`). The two cable-tail bodies are separate named
  bodies, exit on opposite sides, never touch each other or the other device (86.5 mm
  apart at their nearest plug faces), and no hub body exists. Each link goes directly to
  its own Raspberry Pi 5 USB port (camera UVC; ESP32 USB-UART).
- **Illustrative cable tails (assumed blockout, not mechanical design):** each tail is a
  plug block plus a Ø3.2 mm straight cylinder segment ending at X = ±64. They show exit
  side/direction and the two-link separation only; connector type, bend radius, strain
  relief, and cable routing are open. The Ø3.2 mm cable is slightly larger than the plug
  block height on both tails.

| Body | Layout ref | Side | Layout footprint (mm) | Z extent (mm) | Volume (mm³) |
| --- | --- | --- | --- | --- | --- |
| `PCB` | board | — | x 0..96, y 0..48; H1–H4 Ø2.8, H5–H8 Ø2.2 through | 0 … 1.6 | 7309.063368 |
| `U1_ESP32` | U1 | B | x 40.0..92.0, y 9.5..38.5 (DevKit Fab body 52 × 29) | −11.0 … 0 | 16588.000000 |
| `U1_USB` | U1 USB | B | x 92..94, y 20..28 (footprint USB feature) | −9.9 … −7.3 | 41.600000 |
| `U1_USB_Cable` | U1 USB tail | B | plug x 94..96, y 20.5..27.5; Ø3.2 to X = +64 | plug −9.5 … −7.8; cable −10.2 … −7.0 (centre Z −8.6) | 152.479635 |
| `U2_IMU` | U2 | F | x 47.225..68.775, y 5.225..21.775 | 1.6 … 13.1 | 4101.503750 |
| `U3_Mag` | U3 | F | x 47.225..68.775, y 26.725..42.275 | 1.6 … 12.1 | 3518.576250 |
| `C1` | C1 | F | x 48.035..52.685, y 22.675..25.825 | 1.6 … 5.6 | 58.590000 |
| `C2` | C2 | F | x 51.845..56.495, y 43.925..47.075 | 1.6 … 5.6 | 58.590000 |
| `C3` | C3 | F | x 39.225..44.775, y 3.225..8.775 | 1.6 … 8.6 | 215.617500 |
| `R1` | R1 (**DNP**) | F | x 70.925..80.695, y 1.975..5.025 | 1.6 … 4.9 | 98.335050 |
| `R2` | R2 (**DNP**) | F | x 70.925..80.695, y 5.975..9.025 | 1.6 … 4.9 | 98.335050 |
| `CAM1_PCB` | CAM1 | F (standoff) | x 7.5..32.5, y 11.5..36.5; H5–H8 Ø2.2 through | 5.6 … 7.2 | 975.671506 |
| `CAM1_Lens` | CAM1 lens | F | Ø10.0 at layout (20, 24) = SC (−28, 0) | 7.2 … 12.2 | 392.699082 |
| `CAM1_USB` | CAM1 USB-C | F | x 7.5..11.0, y 19.5..28.5 (footprint rect; centre 9.25, 24) | 7.2 … 10.4 | 100.800000 |
| `CAM1_USB_Cable` | CAM1 USB tail | F | plug x 3.5..7.5, y 20..28; Ø3.2 to X = −64 | plug 7.4 … 10.2; cable 7.2 … 10.4 (centre Z 8.8) | 246.428305 |
| `CAM1_Standoff_H5` | H5 | F | Ø4.0 at SC (−38, 10) | 1.6 … 5.6 | 50.265482 |
| `CAM1_Standoff_H6` | H6 | F | Ø4.0 at SC (−18, 10) | 1.6 … 5.6 | 50.265482 |
| `CAM1_Standoff_H7` | H7 | F | Ø4.0 at SC (−38, −10) | 1.6 … 5.6 | 50.265482 |
| `CAM1_Standoff_H8` | H8 | F | Ø4.0 at SC (−18, −10) | 1.6 … 5.6 | 50.265482 |
| `CAM1_Screw_H5` | H5 | B | head Ø3.8, shank Ø2.0 at SC (−38, 10) | −1.5 … 1.6 (head −1.5..0, shank 0..1.6) | 22.038272 |
| `CAM1_Screw_H6` | H6 | B | head Ø3.8, shank Ø2.0 at SC (−18, 10) | −1.5 … 1.6 | 22.038272 |
| `CAM1_Screw_H7` | H7 | B | head Ø3.8, shank Ø2.0 at SC (−38, −10) | −1.5 … 1.6 | 22.038272 |
| `CAM1_Screw_H8` | H8 | B | head Ø3.8, shank Ø2.0 at SC (−18, −10) | −1.5 … 1.6 | 22.038272 |

**Uncased total: 23 bodies, 34245.504516 mm³** (measured 34245.504516481). Uncased bbox
X [−64, 64], Y [−24, 24], Z [−11.0, 13.1]; board-only bbox X [−48, 48], Y [−24, 24],
Z [0, 1.6]. `U1_ESP32` is the 52 × 29 mm Fab body (courtyard adds 0.275 mm margin);
`U1_USB` starts at its body edge (shared face X = 44.0, no overlap). R1/R2 are DNP by
default (modeled as muted passive bodies, not fitted parts). Camera USB-C uses the
KiCad footprint rect centre **(9.25, 24)** (reconciled with the layout JSON).

## Casing design (10 bodies: two printed shells + hardware reference)

The casing is a two-shell clamshell bolted through the carrier at H1–H4, split at the PCB
mid-plane **Z = 0.8**:

- **Outer envelope** X [−51, 51], Y [−27, 27] (102 × 54 mm), Z [−14.0, 16.1] (30.1 mm
  tall). **Wall 2.0 mm**; **inner cavity** X [−49, 49], Y [−25, 25], Z [−12.0, 14.1].
  The carrier (96 × 48 × 1.6 mm) sits inside with 1.0 mm side clearance; the front
  components reach Z 13.1 and the camera lens 12.2 against the 14.1 inner roof (1.0 mm
  and 1.9 mm clearance), and U1 reaches Z −11.0 against the −12.0 inner back face
  (1.0 mm clearance).
- **`Case_Front`** (camera/outward shell, dark `#2f353d`): outer box Z [0.8, 16.1]; cavity
  cut X [−49, 49], Y [−25, 25], Z [0.8, 14.1] (open at the split; 2 mm top wall
  14.1..16.1, 2 mm side walls). Features:
  1. **Camera aperture Ø26** through the front wall at SC (−28, 0), Z [14.1, 16.1]
     (cut cylinder; verified Ø26, depth 2, through). `[CALC]` assumed 120° FOV cone with
     half-angle 60° from the Ø10 lens top (Z 12.2, radius 5): at the inner face
     (Z 14.1, ΔZ 1.9) cone radius = 5 + 1.9·tan60° = **8.290897 mm < 13 mm** → **4.709103 mm**
     radial clearance; at the outer face (Z 16.1, ΔZ 3.9) cone radius =
     5 + 3.9·tan60° = **11.754998 mm < 13 mm** → **1.245002 mm** radial clearance
     (≈ 1.246 mm with the radius rounded to 11.754). FOV/aperture/lens are assumptions
     until measured.
  2. **Camera USB-C opening** through the left (−X) wall: X [−51, −49], Y [−5, 5],
     Z [6.5, 11.0] (10 × 4.5 mm slot). The Ø3.2 mm camera cable cylinder (centred
     Y 0, Z 8.8 → Y ±1.6, Z 7.2..10.4) passes through with 3.4 mm Y margin and
     0.7/0.6 mm Z margins below/above; the plug block (X −44.5..−40.5) stays inside
     the cavity. Disjoint from the left strap keeper (keeper Z 2..6 vs opening 6.5..11,
     0.5 mm gap).
  3. **Four front bosses** Ø4.4 at H1..H4 SC (−43, 19), (43, 19), (−43, −19), (43, −19),
     Z [1.6, 14.1], joined into `Case_Front` (bosses rest on the PCB front face and reach
     the inner top wall). **Bolt holes Ø2.8** cut through Z [1.6, 16.1] (depth 14.5;
     0.8 mm radial boss wall around each hole).
  4. **Two integral strap keepers** on the left/right outer side walls, upper region,
     Z [2, 6] (4 mm keeper length), boolean-joined into `Case_Front` (one integral body;
     join succeeded — casing has 10 bodies, no loose keeper bodies):
     - **Left:** outer bar X [−57, −55], Y [4, 30]; top strut X [−57, −51], Y [28, 30];
       bottom strut X [−57, −51], Y [4, 6]; all Z [2, 6]. Opening **X [−55, −51] (4 mm
       deep) × Y [6, 28] (22 mm tall), through along Z over Z [2, 6] (4 mm)**.
     - **Right mirror:** outer bar X [55, 57], Y [4, 30]; top strut X [51, 57],
       Y [28, 30]; bottom strut X [51, 57], Y [4, 6]; all Z [2, 6]. Opening
       **X [51, 55] × Y [6, 28], through Z [2, 6]**.
     - The keepers extend 6 mm beyond each side (to X ±57) and 3 mm above the casing
       top (to Y 30). They do not intrude into the cavity (all keeper X ≤ −51 or ≥ 51
       against cavity X ±49) and are disjoint from both wall cable openings. The bottom
       struts contact the side walls at X = ±51; the outer bars join the struts and the
       top struts join via the outer bars (the top struts sit at Y 28..30, 1 mm beyond
       the outer shell top Y 27, so they are carried by the outer bar). Intended for a
       ~20 mm-wide × ≤ 4 mm-thick elastic head strap; **the strap is not modeled**.
- **`Case_Back`** (head-side shell, light grey `#9aa3ad`): outer box Z [−14.0, 0.8];
  cavity cut X [−49, 49], Y [−25, 25], Z [−12.0, 0.8] (2 mm back wall −14..−12, open at
  split). Features:
  1. **ESP32 USB-cable opening** through the right (+X) wall: X [49, 51], Y [−5, 5],
     Z [−10.8, −6.5] (10 × 4.3 mm slot). The Ø3.2 mm ESP32 cable cylinder (centred
     Y 0, Z −8.6 → Y ±1.6, Z −10.2..−7.0) passes through with 3.4 mm Y margin and
     0.6/0.5 mm Z margins below/above; the plug block stays inside.
  2. **Four back bosses** Ø4.4 at H1..H4, Z [−12.0, 0], joined into `Case_Back`.
     **Bolt holes Ø2.8** cut through Z [−14.0, 0] (depth 14; 0.8 mm radial boss wall).
- **Fasteners (standard hardware reference, NOT printed):** 4 × M2.5 hex bolts and 4 ×
  M2.5 hex nuts, modeled as separate bodies:
  - Bolt head: hex across-flats 4.0 mm (`polygon.circumscribed` diameter 4.0, measured
    4.619 mm across corners), height 1.6 mm, Z [−15.6, −14.0] on the back outer face.
  - Bolt shank: Ø2.5, Z [−14.0, 18.1] (32.1 mm under the head, modeled flush with the
    nut top; an equivalent standard M2.5 bolt length is to verify). Radial clearance
    0.15 mm in the Ø2.8 casing/PCB holes.
  - Nut: hex AF 4.0, height 2.0 mm, Z [16.1, 18.1] on the front outer face, with a
    Ø2.6 through bore cut (0.05 mm radial clearance around the Ø2.5 shank; thread not
    modeled).

| Body | Qty | Extent (SolidCraft mm) | Volume each (mm³) |
| --- | --- | --- | --- |
| `Case_Front` | 1 | X −57…57, Y −27…30, Z 0.8…16.1 | 18897.670852 |
| `Case_Back` | 1 | X −51…51, Y −27…27, Z −14.0…0.8 | 19097.433596 |
| `Bolt_H1` … `Bolt_H4` | 4 | hex head 4.619 across corners, Z −15.6…18.1, at H1–H4 | 179.740757 |
| `Nut_H1` … `Nut_H4` | 4 | hex AF 4.0, Z 16.1…18.1, at H1–H4, Ø2.6 bore | 17.094230 |

**Casing-only total: 10 bodies, 38782.444395 mm³** (measured 38782.444394501). Casing-only
bbox **X [−57, 57], Y [−27, 30], Z [−15.6, 18.1]** (X from the strap keepers, Y max from
the keepers, Z from bolt heads to nut tops).

## Combined cased assembly (33 bodies)

`headpiece-cased-assembly.sc` holds the 23 electronics bodies and the 10 casing bodies in
**identical coordinates as 33 separate named bodies** — no bodies are merged or
booleaned. The saved default is the **closed casing** with all 33 bodies visible and the
8 hex sketches hidden. Hide `Case_Front` to see the electronics sitting in `Case_Back`;
hide `Case_Back` plus `Bolt_H1..H4`/`Nut_H1..H4` to see the electronics inside the
`Case_Front` tray.

- The camera cable tail (X −64) exits through the left wall opening and the ESP32 cable
  tail (X +64) exits through the right wall opening; the tails are independent direct
  host links, with no hub and no connection between the two sides.
- **Combined volume:** 34245.504516 + 38782.444395 = **73027.948911 mm³** (measured
  73027.948910982), exact sum of the two source models.
- **Combined bbox:** X [−64, 64] (the uncased cable tails still set X ±64), Y [−27, 30]
  (casing bottom Y −27, strap keepers top Y 30), Z [−15.6, 18.1] (bolt head bottoms to
  nut tops). Casing-only bbox remains X [−57, 57], Y [−27, 30], Z [−15.6, 18.1].

## 3D printing notes

- **Printed parts:** only `Case_Front` (including its two integral strap keepers) and
  `Case_Back`. `Bolt_H1`–`Bolt_H4` and `Nut_H1`–`Nut_H4` are standard M2.5 hardware
  reference bodies, not printed. The elastic head strap is **not modeled** and not a
  printed part.
- **Material/process:** not selected (PLA, PETG or resin are options only). Print
  shrinkage, tolerances, strength of the integral keepers and physical fit are
  unverified; no tolerance test prints or strap fit tests have been done.
- **Geometry cautions:** walls are 2.0 mm and the Ø4.4 bosses leave only a **0.8 mm
  radial wall** around the Ø2.8 bolt holes, so printed holes may come out undersized and
  need drilling/reaming. The camera aperture is Ø26 through a 2 mm front wall; the cable
  openings are 10 × 4.5 mm (camera, left) and 10 × 4.3 mm (ESP32, right) slots through
  2 mm walls. The strap keepers are 4 mm long in Z, 6 mm proud of the side walls and
  reach 3 mm above the casing top at Y 30; their top/bottom struts and outer bars are
  thin overhangs/stand-offs whose print orientation, supports/overhang and bridging are
  unverified. There are no fillets, draft, lip/register, gasket relief or thread inserts;
  the split is a plain butt joint. Printed bolt holes align with the carrier H1–H4
  holes and must stay at the agreed centres.
- **Strap fit (OPEN):** keeper openings are 4 mm (X) × 22 mm (Y) through Z [2, 6] for an
  assumed ~20 mm-wide × ≤ 4 mm-thick elastic strap. Strap material, thickness, width,
  tension, retention and comfort are unverified, and the keepers' attachment via the
  bottom strut / outer bar should be checked for strength in the chosen process.

## Check results (actual SolidCraft outputs)

### Uncased electronics (23 bodies)

- Build: 50 commands, 23 bodies, analytic = measured 34245.504516481 mm³; bbox
  [−64,−24,−11] … [64,24,13.1]. Raw interference count 0 (no exclusions). Holes: PCB 4 ×
  Ø2.8 + 4 × Ø2.2 through; CAM1_PCB 4 × Ø2.2 through. Reopen gives the same 23 bodies and
  volume; no sketches. Existing 7 uncased renders remain valid.

### Casing (10 bodies)

- **Build (`run_script`, 64 commands, all `ok`):** console
  `front/back/bolt/nut/casing: 18897.670852 / 19097.433596 / 179.740757 / 17.094230 / 38782.444395`;
  final `expect({bodies:10, volume_mm3:38782.444394, tol:0.002, bbox:{min:[-57,-27,-15.6],
  max:[57,30,18.1]}})` **passed**. Box/cylinder joins fused the bosses and strap keepers
  into `Case_Front`/`Case_Back` (no loose bodies, no join errors).
- **Measure (`summary`):** **10 bodies, total 38782.444394501 mm³**, all closed.
  `Case_Front` 18897.670852 (bbox [−57,−27,0.8]…[57,30,16.1]), `Case_Back` 19097.433596
  ([−51,−27,−14]…[51,27,0.8]), 4 × `Bolt_H*` 179.740757 each, 4 × `Nut_H*` 17.094230 each.
- **`inspect.holes {body:"Case_Front"}`:** 5 holes, 2 groups — **4 × Ø2.8 depth 14.5
  `through:true`** at (−43,19), (43,19), (−43,−19), (43,−19) (entry Z 16.1, axis −Z) and
  **1 × Ø26 depth 2 `through:true`** at (−28, 0) (entry Z 16.1, axis −Z); `unchecked: []`.
- **`inspect.holes {body:"Case_Back"}`:** **4 × Ø2.8 depth 14 `through:true`** at the
  same H1–H4 centres (entry Z 0, axis −Z); `unchecked: []`.
- **Raw `inspect.interference {}` (no exclusions):** **checked 10, count 0**,
  `pairs_candidate` 17, `pairs_excluded` 0, `pairs_cleared` 4, `pairs_intersected` 13,
  `unchecked: []`, `truncated: false`, `budget_exceeded: false`.
- **Camera aperture / FOV [CALC]:** Ø26 hole at (−28, 0) verified; cone radii 8.290897 mm
  (inner face, 4.709103 mm radial clearance) and 11.754998 mm (outer face, 1.245002 mm
  radial clearance) for the assumed 120° FOV from the Ø10 lens top at Z 12.2.
- **Save/reopen:** `browser.visibility {visible:false, folder:"sketches"}` hid the 8
  bolt/nut hex sketches (`hidden_sketches: [30,33,36,39,42,45,48,51]`). `file.save`
  239632 B; STEP 226451 B (10 `MANIFOLD_SOLID_BREP`, 1 `PRODUCT`); STL 7356484 B
  (147128 triangles, length exact, bbox [−57,−27,−15.6]…[57,30,18.1]). Reopen
  `doc.open`: errors 0, 53 features, 10 bodies, 38782.444394501 mm³, 8 sketches all
  `visible:false`, raw interference count 0, same hole groups.

### Cased assembly (33 bodies)

- **Build (`run_script`, 114 commands, all `ok`):** console
  `electronics/casing/total: 34245.504516 / 38782.444395 / 73027.948911 mm3`; final
  `expect({bodies:33, volume_mm3: total, tol:0.002, bbox:{min:[-64,-27,-15.6],
  max:[64,30,18.1]}})` **passed**.
- **Measure:** **33 bodies** (all 23 electronics + 10 casing names present, all closed),
  total **73027.948910982 mm³**, bbox **X [−64, 64], Y [−27, 30], Z [−15.6, 18.1]**;
  `U1_ESP32` 16588, `Case_Front` 18897.670852 (bbox [−57,−27,0.8]…[57,30,16.1]),
  `Case_Back` 19097.433596 (bbox [−51,−27,−14]…[51,27,0.8]).
- **Raw `inspect.interference {}` (no exclusions):** **checked 33, count 0**,
  `pairs_candidate` 79, `pairs_excluded` 0, `pairs_cleared` 35, `pairs_intersected` 44,
  `pairs_not_checked` 0, `unchecked: []`, `truncated: false`, `budget_exceeded: false`.
  Both cable tails pass through their wall openings (camera left Z 6.5..11.0, ESP32 right
  Z −10.8..−6.5) with clearance; electronics clear the inner walls and the camera lens
  clears the front wall. All remaining pairs are flat/face contacts (shells at Z 0.8,
  bosses on the PCB faces, bolts/nuts on the casing faces and in their holes, cable plugs
  meeting connectors).
- **Holes in the combined model:** `Case_Front` 4 × Ø2.8 depth 14.5 + 1 × Ø26 depth 2
  (both `through:true`); `Case_Back` 4 × Ø2.8 depth 14 (`through:true`).
- **Save/reopen:** 8 hex sketches hidden (`changed: 8`, ids 71,74,77,80,83,86,89,92);
  `file.save` 309099 B; STEP 459591 B (33 `MANIFOLD_SOLID_BREP`, 1 `PRODUCT`); STL
  14475584 B (289510 triangles, length exact, bbox [−64,−27,−15.6]…[64,30,18.1]).
  Reopen `doc.open`: errors 0, 94 features, 33 bodies, 73027.948910982 mm³, raw
  interference count 0 (checked 33, pairs_excluded 0, unchecked []), all 8 sketches
  `visible:false`. `browser.visibility {visible:true, folder:"bodies"}` changed 0 (all
  33 bodies shown); hiding sketches changed 0.
- **Assembly views:** render visibility hide/restore was verified as 1 body hidden/restored
  for `cased-front-shell-open.png` (`Case_Front`) and 9 bodies for
  `cased-back-shell-open.png` (`Case_Back` + 4 bolts + 4 nuts), then all restored and
  saved.

## Exact commands used

Run through the `solidcraft` MCP server headlessly (paths relative to repository root,
resolved inside its `electronics/` allowed folder):

```
# Uncased electronics
call_command file.new   {name: "headpiece-assembly"}
run_script              {source: build-headpiece-assembly.ts}
call_command inspect.interference {}                    # -> count 0
call_command file.save  {path: ".../headpiece-assembly.sc", overwrite: true}
call_command file.export {path: ".../headpiece-assembly.step", overwrite: true}
call_command file.export {path: ".../headpiece-assembly.stl",  overwrite: true}

# Casing (no electronics)
call_command file.new   {name: "headpiece-casing"}
run_script              {source: build-headpiece-casing.ts}
call_command inspect.holes          {body: "Case_Front"}
call_command inspect.holes          {body: "Case_Back"}
call_command inspect.interference   {}                  # -> count 0
call_command browser.visibility     {visible: false, folder: "sketches"}
call_command file.save  {path: ".../headpiece-casing.sc", overwrite: true}
call_command file.export {path: ".../headpiece-casing.step", overwrite: true}
call_command file.export {path: ".../headpiece-casing.stl",  overwrite: true}
screenshot {source:"model", view:"top"}     -> views/casing-front-top.png
screenshot {source:"model", view:"bottom"}  -> views/casing-back-bottom.png
screenshot {camera:{target:[0,1.5,1], yaw:0.7, pitch:0.55,  distance:200}} -> views/casing-iso-front.png
screenshot {camera:{target:[0,1.5,1], yaw:0.7, pitch:-0.55, distance:200}} -> views/casing-iso-back.png
screenshot {camera:{target:[-53,15,4],  yaw:1.0,  pitch:0.55, distance:55}}  -> views/casing-strap-detail.png
screenshot {camera:{target:[-28,0,15],  yaw:0.6,  pitch:0.75, distance:55}}  -> views/casing-camera-aperture.png
screenshot {camera:{target:[-49,0,8.5], yaw:1.35, pitch:0.25, distance:65}}  -> views/casing-cable-openings.png
screenshot {camera:{target:[49,0,-8.6], yaw:-1.35, pitch:-0.2, distance:65}} -> views/casing-esp32-usb-opening.png
call_command doc.open   {path: ".../headpiece-casing.sc"}   # reopen verification

# Combined cased assembly (33 bodies)
call_command file.new   {name: "headpiece-cased-assembly"}
run_script              {source: build-headpiece-cased-assembly.ts}
call_command inspect.interference {}                    # -> count 0
call_command browser.visibility {visible: false, folder: "sketches"}
call_command file.save  {path: ".../headpiece-cased-assembly.sc", overwrite: true}
call_command file.export {path: ".../headpiece-cased-assembly.step", overwrite: true}
call_command file.export {path: ".../headpiece-cased-assembly.stl",  overwrite: true}
screenshot {camera:{target:[0,1.5,0], yaw:0.7, pitch:0.52, distance:210}}    -> views/cased-iso-front.png
screenshot {camera:{target:[0,1.5,0], yaw:0.7, pitch:-0.52, distance:210}}   -> views/cased-iso-back.png
browser.visibility {visible:false, items:["Case_Front"]}
screenshot {camera:{target:[0,1.5,2], yaw:0.65, pitch:0.55, distance:200}}   -> views/cased-front-shell-open.png
browser.visibility {visible:true,  items:["Case_Front"]}
browser.visibility {visible:false, items:["Case_Back","Bolt_H1","Bolt_H2","Bolt_H3","Bolt_H4","Nut_H1","Nut_H2","Nut_H3","Nut_H4"]}
screenshot {camera:{target:[0,1.5,-1], yaw:0.65, pitch:-0.55, distance:200}} -> views/cased-back-shell-open.png
browser.visibility {visible:true,  items:["Case_Back","Bolt_H1","Bolt_H2","Bolt_H3","Bolt_H4","Nut_H1","Nut_H2","Nut_H3","Nut_H4"]}
call_command file.save  {path: ".../headpiece-cased-assembly.sc", overwrite: true}
call_command doc.open   {path: ".../headpiece-cased-assembly.sc"}  # reopen verification
```

All screenshots use `source:"model"`, `grid:false`, `axes:false`, `width:1400`,
`height:900`. `casing-cable-openings.png` shows the left (camera) wall opening; the
second required opening is on the opposite wall and is shown in the companion
`casing-esp32-usb-opening.png`.

## Open assumptions and open items (for the orchestrator)

1. **Camera module, standoff, screw, lens, and connector dimensions are unmeasured
   assumptions.** 25 × 25 × 1.6 mm module, 20 × 20 mm M2 hole grid (Ø2.2), 4.0 mm
   standoffs (Ø4.0), lens Ø10 × 5 mm, USB-C 3.5 × 9 × 3.2 mm, screw head Ø3.8 × 1.5 mm
   with Ø2.0 shank. Measure the delivered OV9281 module and hardware before fabrication;
   the casing aperture and CAM1 blockouts depend on these.
2. **Cable tails are illustrative.** The Ø3.2 mm cable cylinder is larger than the plug
   block height on both tails (ESP32 tail Z −10.2..−7.0 vs plug −9.5..−7.8; camera tail
   Z 7.2..10.4 vs plug 7.4..10.2). Connector type, cable diameter, bend radius, strain
   relief, and routing remain open; the tails only prove exit side and the two
   independent direct host links. The casing wall openings clear the Ø3.2 cylinders by
   0.5–0.7 mm in Z and 3.4 mm in Y; cable entry/strain relief at the shell is not
   designed.
3. **Strap and keeper fit are OPEN/unverified.** The elastic head strap is not modeled.
   The keepers assume a ~20 mm-wide × ≤ 4 mm-thick strap in the 4 × 22 mm opening through
   Z 2..6; strap retention, tension, material, thickness tolerance, wear and the
   structural adequacy of the keeper attachment (bottom strut wall contact / outer bar
   bridging) are unverified. Keepers extend 6 mm outboard and 3 mm above the casing top
   and may interfere with the head contour or strap routing.
4. **Casing fit and dimensions are provisional.** 102 × 54 × 30.1 mm outer envelope,
   2.0 mm walls, 1.0 mm nominal clearances around the carrier, 2 mm top/back walls, the
   120° FOV cone assumption, camera/aperture alignment and clearances were checked only
   in the CAD blockout; no physical fit, tolerance stack, drop/strength or print test
   exists. The casing is a box with no ergonomic head curvature; the strap is not
   modeled and the worn orientation/head curvature/comfort are not designed.
5. **R1/R2 are DNP** (modeled as muted passive bodies; not populated). Do not treat the
   bodies as fitted parts in any BOM or render-based count.
6. **Heights/blockouts are assumed, not measured** (U1 −11.0..0 over its 52 × 29 mm Fab
   body, U2 1.6..13.1, U3 1.6..12.1, passives, camera stack 5.6..12.2). Verify on the
   assembled headpiece.
7. **Fasteners are standard hardware reference only.** M2.5 hex head AF 4.0 × 1.6 mm
   (4.619 mm across corners), shank Ø2.5 × 32.1 mm under the head modeled flush with
   the nut top (an appropriate standard M2.5 bolt length must be selected and verified;
   32.1 mm is the exact modeled under-head length), nut AF 4.0 × 2.0 mm with Ø2.6 bore,
   no thread modeled. Bolts/nuts are not printed.
8. **No woven/fabric strap, no audio, no electronics in the casing file.** The casing
   `.sc` is shell + hardware only; the 33-body combined file is the viewing/fit-check
   aid. There is no USB hub or camera-to-ESP32 connection in any model.
9. **Dashboard / Three.js lockstep.** The headpiece Three.js scene and design source
   should be updated from the same layout/casing data: 23-body electronics (board 96 × 48,
   U1 52 × 29 mm Fab body on back, U2/U3/C1–C3/R1–R2 front, CAM1 on 4 mm standoffs with
   lens + USB-C tail −X, U1 USB tail +X), casing (two shells, split 0.8, Ø26 aperture,
   left/right cable openings, integral 22 × 4 mm strap keepers to X ±57/Y 30, M2.5
   bolts/nuts, bbox [−57,−27,−15.6]…[57,30,18.1]), and the 33-body combined extents
   (X ±64 from tails). Readouts must retain the same provisional/assumed status.
10. **Mixed-material masses are not meaningful.** SolidCraft's default density `mass_g`
    is not used; volumes are geometric only. Colors are visual only.
