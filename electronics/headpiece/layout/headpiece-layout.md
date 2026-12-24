# Headpiece carrier layout (provisional)

Canonical provisional mechanical layout record for the Auris headpiece carrier
PCB. The machine-readable source is [`headpiece-layout.json`](headpiece-layout.json);
the audio/HCI record is in [`../hardware.md`](../hardware.md) and
[`../architecture.md`](../architecture.md). Everything here is **PROVISIONAL –
not fabrication authority**. Dimensions marked ASSUMED are unmeasured; check
them on the delivered parts.

Source markers: `[U]` user brief, `[CALC]` derived from stated values,
`[ASSUME]` explicit assumption, `[OPEN]` to verify or decide.

## Coordinate frame and board

- Board frame (KiCad plan view): origin at the upper-left outline corner,
  `+x` right (USB end), `+y` down the page, `+z` out of the front (`F.Cu`)
  face. Outline **x 0..96, y 0..48 mm** (`96 × 48 mm`) [DECIDED provisional carrier envelope; not a user-measured dimension].
- **Front = `F.Cu` = camera/outward side.** **Back = `B.Cu` = head side.**
- 2-layer FR4, **1.6 mm** thick (provisional); 1 oz copper assumed (fab order
  choice).
- For heights/blockouts: `z = 0` is the back face, `z = 1.6` is the front face.
  Fitted front parts project toward `+z`; the back-side ESP32 projects toward
  `-z` (toward the head).

## Zones

| Zone | Bounds (mm) | Side / layers | Rule |
| --- | --- | --- | --- |
| `camera_mount` | x 7.5..32.5, y 11.5..36.5 | F (copper on both layers; GND pour outside the rings only) | Camera **mechanical** mount only: CAM1 25 × 25 mm outline and NPTH holes H5–H8. No electrical component pads or nets; **no tracks or vias**. Four KiCad rule areas `CAM_RING_H5`..`CAM_RING_H8` on F.Cu+B.Cu enforce a **2.5 mm copper-free ring** around each hole (48-gon vertex radius 2.6 mm, actual inradius **2.5944 mm**; M2 screw head Ø3.8/standoff Ø4.0 clearance). Only the four NPTH holes lie inside the rings. GND pour is allowed and present under the camera body outside the rings. |
| `antenna_keepout` | x 37.0..46.5, y 10.0..38.0 | F.Cu + B.Cu (KiCad rule area) | ESP32 antenna keep-out at U1's `-x` end. Bans copper pour, tracks, vias and pads on both layers; blank copper. Only U1's own footprint/courtyard overlaps it (the antenna end of the module is the reason for the zone); U1's nearest pad is outside the zone and every other component is clear. |
| `front_rule` | F.Cu outside the above | F | CAM1 (mechanical), U2 head IMU, U3 magnetometer, C1/C2/C3, R1/R2 (DNP). |
| `back_rule` | B.Cu | B | U1 ESP32 DevKit V1 only. |

The **camera zone and the antenna keep-out do not overlap.** The camera looks
out `+z` from the front face; U1's USB connector and the camera's USB cable are
at opposite ends (`+x` and `-x` respectively) [ASSUME for the camera edge].

## Components (electrical, front side except U1)

All origins in board mm. Courtyards are the embedded KiCad courtyard extents
(including the 0.05 mm courtyard line width). Heights are ASSUMED envelopes for
3D lockstep, not measurements.

| Ref | Value | Footprint (headpiece.pretty) | Side | Origin (x, y) | Rot | DNP | Courtyard (x1,y1)–(x2,y2) | Height z range (mm) | Role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| U1 | ESP32_DevKit_V1_30pin | `ESP32_DevKit_V1_30pin` | **B** | 66.0, 24.0 | 0° | no | (39.725, 9.225)–(92.275, 38.775) | -11.0..0.0 [ASSUME] | 30-pin ESP32 DevKit V1; USB feature drawn x 92..94, y 20..28, board edge x 96; I2C master; antenna over keep-out at `-x` end. |
| U2 | GY-521 (MPU6050) | `GY521_MPU6050_Module` | F | 58.0, 13.5 | 0° | no | (47.225, 5.225)–(68.775, 21.775) | 1.6..13.1 [ASSUME] | Head IMU; AD0 (pad 7) grounded → 0x68. Decoupled by C1. |
| U3 | GY-271 (HMC5883L) | `GY271_HMC5883L_Module` | F | 58.0, 34.5 | 0° | no | (47.225, 26.725)–(68.775, 42.275) | 1.6..12.1 [ASSUME] | Magnetometer; DRDY no-connect. Decoupled by C2. |
| C1 | 100nF | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 49.11, 24.25 | 0° | no | (48.035, 22.675)–(52.685, 25.825) | 1.6..5.6 [ASSUME] | U2 VCC/GND decoupling, in the U2–U3 gap; pad 1 (+3V3) at x=49.11, pad 2 GND. |
| C2 | 100nF | `C_Disc_D3.8mm_W2.6mm_P2.50mm` | F | 52.92, 45.5 | 0° | no | (51.845, 43.925)–(56.495, 47.075) | 1.6..5.6 [ASSUME] | U3 VCC/GND decoupling, just below U3; pad 1 (+3V3) aligned with U3.1. |
| C3 | 100uF | `CP_Radial_D5.0mm_P2.00mm` | F | 41.0, 6.0 | 0° | no | (39.225, 3.225)–(44.775, 8.775) | 1.6..8.6 [ASSUME] | Bulk electrolytic near the U1 3V3 feed, above the keep-out; pad 1 (+) to +3V3, pad 2 stripe to GND. |
| R1 | 4.7k | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 72.0, 3.5 | 0° | **yes** | (70.925, 1.975)–(80.695, 5.025) | 1.6..4.9 [ASSUME] | I2C_SDA pull-up +3V3 (pad 1) to SDA (pad 2); DNP by default. |
| R2 | 4.7k | `R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal` | F | 72.0, 7.5 | 0° | **yes** | (70.925, 5.975)–(80.695, 9.025) | 1.6..4.9 [ASSUME] | I2C_SCL pull-up +3V3 (pad 1) to SCL (pad 2); DNP by default. |

No same-side courtyards overlap. U1 (back) overlaps the front components only in
plan projection, which is allowed on a two-sided board. R1/R2 are **DNP** until
the module onboard pull-ups are measured; they are **not** on GND.

**U1 3D blockout body vs courtyard:** `body_rect` is the ESP32 DevKit F.Fab
body **52 × 29 mm** centered on U1's origin: layout **x 40.0..92.0,
y 9.5..38.5, z -11.0..0.0**. It is the canonical box for 3D/SolidCraft
blockouts; the 52.55 × 29.55 mm courtyard (39.725..92.275, 9.225..38.775) is
unchanged and remains the placement/courtyard-clearance envelope. The Fab body
ends at x=92.0 and **does not overlap the U1 USB footprint feature** (x 92..94,
y 20..28).

## Camera (CAM1) — mechanical mounting only, electrically isolated

- **Ref/side:** `CAM1`, front (`F.Cu`), origin/center **(20, 24)**, rotation 0°.
- **Outline / courtyard:** **25 × 25 mm** [ASSUME] → x 7.5..32.5, y 11.5..36.5,
  equal to the `camera_mount` zone. The footprint `OV9281_USB_Camera_Module`
  contains **no electrical pads**, only four NPTH holes and mechanical/fab
  outline graphics (lens circle, assumed USB-C connector on the `-x` edge).
- **Mounting holes H5–H8** (Ø **2.2 mm NPTH**, M2 clearance, no net, through the
  carrier):
  - H5 (10, 14), H6 (30, 14), H7 (10, 34), H8 (30, 34) — a **20 × 20 mm**
    corner grid centered on (20, 24), 2.5 mm from the module outline edges.
  - In KiCad H5–H8 are the four NPTH pads of the single CAM1 footprint (not
    separate footprints), so the holes do not create a courtyard overlap with
    the camera outline. The layout JSON and mockup name them H5–H8.
- **Electrical isolation (hard requirement):**
  - **Copper-free rings around H5–H8 (implemented):** four KiCad rule areas
    `CAM_RING_H5`..`CAM_RING_H8` on both `F.Cu` and `B.Cu` ban pour, tracks
    and vias within a **≥2.5 mm radius** around each camera hole centre. Each
    ring is a 48-gon of vertex radius 2.6 mm with minimum inscribed edge
    distance **2.5944 mm**; measured minimum copper clearance is **2.5944 mm**
    on both layers for all four holes. Only the CAM1 Ø2.2 mm NPTH holes lie
    inside (non-copper; no electrical pads/nets). Pads are allowed in the rule
    area at KiCad level so the NPTH holes do not violate it, and
    `check_pcb.py` asserts no copper pad/track/via/pour lies within 2.5 mm.
    The rings clear the assumed M2 screw head Ø3.8 mm (radius 1.9 mm) and
    standoff Ø4.0 mm (radius 2.0 mm). The GND pour remains under the camera
    body outside the rings.
  - CAM1 has **no electrical pads or nets** on the carrier and no connection to
    the ESP32, +3V3 or GND.
  - Its own USB-C cable carries UVC data and 5 V **directly to a Raspberry Pi 5
    USB port**. The headpiece has exactly **two direct USB links**: camera USB
    cable + ESP32 DevKit USB cable. There is **no hub** and no camera net on
    the PCB.
  - Screws/standoffs only; verify at bring-up that mounting hardware does not
    short the camera PCB and that there is no continuity between camera
    contacts/cable conductors and the ESP32 rails.
- **Assumed mechanics** (`[ASSUME]`, verify on the delivered module):
  - Module board 25 × 25 mm, 1.6 mm thick; four corner holes at 20 × 20 mm
    (M2, 2.2 mm clearance); lens centered; USB-C connector on the module `-x`
    edge at footprint rectangle **x 7.5..11.0, y 19.5..28.5** (3.5 mm deep ×
    9 mm wide, center **(9.25, 24)**, height 3.2 mm; matches the KiCad
    `OV9281_USB_Camera_Module` F.Fab rect). The Shopee listing dimensions
    could not be retrieved; these are the common module-class assumptions, not
    measurements.
  - Standoff height **4.0 mm** above the carrier front face.
  - Lens barrel Ø10 mm, ~5 mm above the module board; camera looks along `+z`.
  - Blockout for 3D: module board z 5.6..7.2, lens top z 12.2, USB-C rect
    x 7.5..11.0 / y 19.5..28.5 / z 7.2..10.4, camera assembly z **5.6..12.2**;
    assumed M2 screw heads on the back face z -1.5..0.

## Board mounting holes H1–H4

Ø **2.8 mm NPTH** (M2.5 clearance), no net, through the carrier, same footprint
`MountingHole_2.8mm_M2_5` as the pointer (courtyard Ø4.4 casing-boss envelope):

| Ref | Origin (x, y) | Use |
| --- | --- | --- |
| H1 | 5.0, 5.0 | Casing bolt: Case_Front/Case_Back Ø4.4 boss, M2.5 hex bolt + nut |
| H2 | 91.0, 5.0 | Casing bolt near U1 USB end |
| H3 | 5.0, 43.0 | Casing bolt |
| H4 | 91.0, 43.0 | Casing bolt near U1 USB end |

All four are inside the board (minimum hole-edge margin 3.6 mm), clear of all
component courtyards and of the camera holes, and outside the camera zone. They
are the casing/board bolt holes for the provisional casing (Case_Front and
Case_Back Ø4.4 bosses, 4× M2.5 hex bolts/nuts; fasteners not printed). **No
separate head fixture is now required** — the casing's integral side strap
keepers attach the head strap.

## Casing (provisional)

The authoritative provisional casing geometry is the `casing` record in
[`headpiece-layout.json`](headpiece-layout.json); a SolidCraft model is built
under `layout/solidcraft/` in parallel (do not edit it from this record). This
is design-assist, **not fabrication authority**. Frame: board layout
`x 0..96, y 0..48, +z` out of the front face; board `Z 0..1.6`; split plane
`Z=0.8`; SolidCraft `X=x-48, Y=24-y, Z=z` (Z up). `[U]` exact geometry supplied
by the user; `[CALC]/[ASSUME]` noted below.

### Outer shells and cavity

- **Outer shells:** layout **x -3..99, y -3..51** (102 × 54 mm outer footprint),
  **Z -14.0..16.1** (30.1 mm deep); SolidCraft `X[-51,51], Y[-27,27]`. Wall
  **2.0 mm**; board edge clearance **1.0 mm**.
- **Inner cavity:** layout **x -1..97, y -1..49**, **Z -12.0..14.1** (98 × 50 ×
  26.1 mm); SolidCraft `X[-49,49], Y[-25,25]`.
- **`Case_Front`** (front/camera shell): outer `Z[0.8,16.1]`, cavity cut
  `Z[0.8,14.1]`, outer front wall `Z[14.1,16.1]` (2.0 mm).
- **`Case_Back`** (back/head shell): outer `Z[-14.0,0.8]`, cavity cut
  `Z[-12.0,0.8]`, outer back wall `Z[-14.0,-12.0]` (2.0 mm).
- The two shells mate at the PCB midplane `Z=0.8` (inside the 1.6 mm board).
- Clearance envelopes: front cavity top `Z14.1` is 1.9 mm above the assumed
  CAM1 lens top `Z12.2`; back cavity bottom `Z-12.0` is 1.0 mm below the
  assumed U1 blockout bottom `Z-11.0` [ASSUME].
- Envelopes: printed outer `x[-3,99], y[-3,51], Z[-14,16.1]`; with integral
  strap lugs `x[-9,105], y[-6,51], Z[-14,16.1]`; with fasteners `Z[-15.6,18.1]`.

### Camera aperture and 120° cone check

- **Ø26 mm** through the front wall at layout centre **(20, 24)** = SolidCraft
  **(-28, 0)**, `Z[14.1,16.1]`.
- FOV arithmetic assumes the **120° FOV as a 60° half-angle** about the optical
  axis, and the assumed lens **Ø10 (radius 5 mm), lens top Z12.2** [ASSUME]:
  - inner face `Z14.1`: radius `5 + (14.1-12.2)·tan60° = 8.291 mm` < 13 mm
    → radial clearance **4.709 mm**;
  - outer face `Z16.1`: radius `5 + (16.1-12.2)·tan60° = 11.755 mm` < 13 mm
    → radial clearance **1.245 mm**.
  - `[OPEN]` verify the actual OV9281 FOV convention and lens/barrel geometry on
    the delivered module before relying on the ~1.245 mm outer-wall clearance.

### Cable openings

- **Camera USB-C opening** through the left `-X` wall: layout **x[-3,-1]**,
  **y[19,29]**, **Z[6.5,11.0]** = SolidCraft `X[-51,-49], Y[-5,5]`. Clears the
  assumed camera USB-C cable Ø3.2 centred `Z8.8` (`Z7.2..10.4`) by 0.7 mm below
  and 0.6 mm above, and the assumed 9 mm wide plug (`y19.5..28.5`) by 0.5 mm
  each side if it reaches the wall [ASSUME].
- **ESP32 USB opening** through the right `+X` wall: layout **x[97,99]**,
  **y[19,29]**, **Z[-10.8,-6.5]** = SolidCraft `X[49,51], Y[-5,5]`. Clears the
  assumed ESP32 USB cable Ø3.2 centred `Z-8.6` (`Z-10.2..-7.0`) by 0.6 mm below
  and 0.5 mm above, and the U1 USB feature `y20..28` by 1.0 mm each side.

### Integrated strap keepers (Case_Front)

Four **integral** C-shaped keepers (left and right), part of `Case_Front`, no
separate printed strap hardware, in the upper region at **Z[2,6]** (4 mm thick
along Z). Intended for a standard **~20 mm wide × ≤4 mm thick elastic head
strap** (not modelled; fit **OPEN**). SolidCraft (SC) and layout boxes:

| Side | Part | SolidCraft X, Y, Z | Layout x, y, Z |
| --- | --- | --- | --- |
| Left | outer bar | X[-57,-55], Y[4,30], Z[2,6] | x[-9,-7], y[-6,20], Z[2,6] |
| Left | top strut | X[-57,-51], Y[28,30], Z[2,6] | x[-9,-3], y[-6,-4], Z[2,6] |
| Left | bottom strut | X[-57,-51], Y[4,6], Z[2,6] | x[-9,-3], y[18,20], Z[2,6] |
| Left | opening | X[-55,-51], Y[6,28], Z[2,6] | **x[-7,-3], y[-4,18], Z[2,6]** |
| Right | outer bar | X[55,57], Y[4,30], Z[2,6] | x[103,105], y[-6,20], Z[2,6] |
| Right | top strut | X[51,57], Y[28,30], Z[2,6] | x[99,105], y[-6,-4], Z[2,6] |
| Right | bottom strut | X[51,57], Y[4,6], Z[2,6] | x[99,105], y[18,20], Z[2,6] |
| Right | opening | X[51,55], Y[6,28], Z[2,6] | **x[99,103], y[-4,18], Z[2,6]** |

- Opening size **4 mm deep (X) × 22 mm tall (Y) × 4 mm (Z)**; tunnel along Z.
  The 22 × 4 mm opening is meant for a ~20 × ≤4 mm strap; keeper strength,
  strap fit and tolerances are **OPEN** [ASSUME/OPEN].
- The lugs extend **6 mm beyond each casing side** (layout x[-9,-3] and
  [99,105]; overall x[-9,105]) and **3 mm above the outer top** (layout y=-6 vs
  outer y=-3; SolidCraft Y=30 vs outer Y=27); lug y range -6..20 (SC Y4..30).
- Left/right keepers are mirror-symmetric about layout x=48 / SolidCraft X=0.

### Bosses and fasteners

- **Bosses:** 4 integral **Ø4.4 mm** bosses at H1–H4 — layout (5,5), (91,5),
  (5,43), (91,43) = SolidCraft (-43,19), (43,19), (-43,-19), (43,-19).
  - Case_Front bosses join **Z1.6..14.1**; Ø2.8 bolt holes through
    **Z1.6..16.1**.
  - Case_Back bosses join **Z-12.0..0**; Ø2.8 bolt holes through
    **Z-14.0..0**.
- **Fasteners (standard hardware, NOT printed):** 4× M2.5 hex bolts (head
  across-flats 4.0 mm, head height 1.6 mm at **Z[-15.6,-14.0]** on the outer
  back face; shank Ø2.5 from **Z[-14.0,18.1]**, 32.1 mm under head, modelled
  flush with the nut top) and 4× M2.5 hex nuts (AF4.0, height 2.0 mm, bore
  Ø2.6, at **Z[16.1,18.1]** on the outer front face). Verify a standard M2.5
  bolt length for the 32.1 mm under-head stack [OPEN].
- Bosses seat on the PCB faces; only the Ø2.8 hole + 0.25 mm copper clearance
  is enforced, not the full Ø4.4 boss envelope.

### Printing

Only **`Case_Front`** and **`Case_Back`** are intended to be 3D printed
(polymer; material/process/tolerances TBD). The strap keepers are integral with
`Case_Front` (no separate printed strap hardware). Fasteners and the ~20 mm
elastic head strap are standard/purchased, not printed. No fillets/draft/lip/
gasket/thread inserts are modelled. Print orientation, clearances/shrink, hole
reaming, strap fit and physical fit are **OPEN/unverified**.

## Netlist (authoritative wiring is `../hardware.md`)

| Net | Pins |
| --- | --- |
| `+3V3` | U1.16 (`3V3`), U2.1, U3.1, C1.1, C2.1, C3.1, R1.1, R2.1 |
| `GND` | U1.2, U1.17, U2.2, U2.7 (`AD0`), U3.2, C1.2, C2.2, C3.2 |
| `I2C_SDA` | U1.26 (GPIO21), U2.4, U3.4, R1.2 |
| `I2C_SCL` | U1.29 (GPIO22), U2.3, U3.3, R2.2 |

R1/R2 are **not** on GND (pull-ups from `+3V3` to SDA/SCL only). All other
U1/U2/U3 pins are no-connect (25 U1 + 3 U2 + 1 U3 = 29 unconnected pin nets).
Schematic local labels appear as `/I2C_SDA` and `/I2C_SCL` in the KiCad PCB net
names (root-sheet prefix, same convention as the pointer). CAM1 and H1–H8 have
no nets.

## Printable 1:1 mockup

- Files: [`headpiece-mockup.svg`](headpiece-mockup.svg),
  [`headpiece-mockup.pdf`](headpiece-mockup.pdf), generated by
  [`generate_mockup.py`](generate_mockup.py) from the layout JSON (standard
  library only; PDF via `rsvg-convert`).
- A4 portrait, viewBox `0 0 210 297`, **1 unit = 1 mm**. **Print at 100% /
  actual size** (no fit-to-page). Verify the 50 mm scale bar measures 50 mm.
- Views: front (camera/outward side, CAM1 outline + assumed lens/USB-C, U2/U3,
  passives, camera zone, keep-out, H1–H8, **dashed provisional casing outer
  outline, Ø26 camera aperture circle, integral Case_Front strap-keeper
  footprints with the 22 × 4 mm openings and the camera USB-C wall opening**),
  back (U1 on the head side with USB feature at `+x`, keep-out, dashed casing
  outline and ESP32 USB wall opening, H1–H8), and a 1:2 side profile showing the assumed
  camera standoff/lens blockout and U1 back protrusion. Page notes list the
  casing outer dims, 22 × 4 mm strap openings, Ø26 camera aperture and the
  camera/ESP32 USB cable openings. H1–H8 are drawn on both views; zones and
  coordinates are tabulated.

## Checks run for this record

All results are from commands actually run; no check is marked passing
without an output.

1. `python3 electronics/headpiece/layout/generate_mockup.py`
   → SVG A4 1:1 OK (board 96 × 48 mm, 50 mm scale bar), PDF A4 OK
   (`rsvg-convert`).
2. `python3 electronics/headpiece/layout/check_layout.py`
   → **243 PASS, 0 FAIL** (exit 0): outline/zones, courtyard extents, sides, no
   same-side overlaps, camera outline/holes/isolation record, H1–H4, netlist,
   height/blockout consistency, camera USB-C rect x 7.5..11.0 / y 19.5..28.5
   with center (9.25,24) matching the footprint Fab rect, U1 body_rect
   52 × 29 mm (x 40..92, y 9.5..38.5) vs courtyard and USB feature, **casing
   checks** (outer 102 × 54 × 30.1 mm envelope, 2 mm walls, 1 mm board
   clearance, split Z=0.8, Case_Front/Case_Back z ranges and 2 mm walls, Ø26
   camera aperture and 120° cone arithmetic/clearance, camera/ESP32 USB
   openings and Ø3.2 cable clearance arithmetic, left/right integral strap
   keepers solid/opening bounds and mirror symmetry, H1–H4 bosses/bolt holes,
   M2.5 hex bolt/nut geometry, printed/lug/fastener envelopes, no stale
   no-casing text), mockup SVG geometry (A4, outlines, camera outline 25 × 25,
   USB-C connector rect, dashed casing outer outlines both views, Ø26 camera
   aperture circle, camera/ESP32 wall opening footprints, strap-keeper
   bar/strut/opening footprints, keep-out both views, holes H1–H8 both views,
   48 × 0.8 side profile, 50 mm scale bar), PDF A4, headless PDF scale
   measurement (`pdftoppm`: board 96.25 × 48.28 mm rendered at 254 dpi within
   tolerance), and courtyard + Fab-rect cross-checks against
   `headpiece.kicad_pcb`.
3. `python3 electronics/headpiece/check_pcb.py`
   → **59 PASS, 0 FAIL** (exit 0): includes the independent U1 physical 30-pin
   pinout check (all 30 pad coordinates/nets/silkscreen labels anchored to the
   U1 Fab body, +X USB feature and courtyard), the four `CAM_RING_H5`..`H8`
   2.5 mm copper-free ring checks on F.Cu+B.Cu (measured minimum copper
   clearance 2.5944 mm), and the filled GND pour-to-board-edge check
   (minimum 0.5000 mm); see [`../pcb-design.md`](../pcb-design.md) for the PCB
   verification record.

## Assumptions and open items

- `[ASSUME]` Camera module is the common 25 × 25 mm class with four corner
  holes on a 20 × 20 mm grid (M2, 2.2 mm), lens centered, USB-C on one edge,
  4.0 mm standoffs, 1.6 mm module PCB, ~5 mm lens height. **Measure the
  delivered OV9281 module** before drilling/cutting or committing a fixture;
  update the footprint, H5–H8 positions and blockout if different.
- `[PINOUT VERIFIED]` ESP32 DevKit V1 physical pinout and pad rows are verified
  from the supplied 30-pin pinout image and the footprint pads are corrected
  180° to match (pad numbers/nets retained): B.Cu board top row `y = 12.57 mm`
  is pads **15..1** left→right (`EN..VIN`) and bottom row `y = 35.43 mm` is
  pads **30..16** left→right (`D23..3V3`); pad 1 is physically `VIN` (retained
  net `unconnected-(U1-VN-Pad1)`), pad 13 `VN`, pad 14 `VP`. `[OPEN]` still
  confirm the delivered board's silkscreen, 52 × 29 mm body, 22.86 mm row
  spacing and USB feature at `+x`.
- `[OPEN]` GY-521/GY-271 body sizes and header order are assumed; confirm the
  delivered modules and the GY-271 chip (HMC5883L 0x1E vs QMC5883L 0x0D).
- `[OPEN]` R1/R2 pull-up population: DNP by default; measure module pull-ups.
- `[OPEN]` All component/blockout heights are assumed for 3D; no physical
  measurement exists.
- `[OPEN]` **Casing:** only Case_Front and Case_Back are intended to be 3D
  printed (material/process/tolerances TBD; print fit and clearances
  unverified). Integral strap keeper fit for a ~20 mm × ≤4 mm elastic strap,
  keeper strength, camera aperture 120° FOV convention/lens clearance, USB
  opening/cable clearance and M2.5 bolt length (32.1 mm under head modelled)
  are **OPEN**. A separate head fixture is superseded by the integral strap
  keepers; cable routing/strain relief, camera/IMU extrinsics, magnetometer
  orientation and calibration remain OPEN.
- `[OPEN]` Camera UVC formats/bandwidth/latency and independent enumeration of
  the two direct USB links on the Pi 5.
- **Lockstep:** this JSON (including the `casing` record) + the KiCad project
  are the canonical geometry for the headpiece. SolidCraft/Three.js models and
  design records must be updated from it (component set/positions, sides,
  U1 physical pinout/row geometry, H1–H8, camera/keep-out zones and the
  `CAM_RING_H5..H8` copper-free rings, casing shells/openings/strap keepers) in
  the parallel lockstep task; the SolidCraft model under `layout/solidcraft/`
  is design-assist and was not edited by this record.
