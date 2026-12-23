# Pointer handheld board — provisional SolidCraft 3D mockup

Status: **PROVISIONAL — design-assist visualization, not fabrication authority.**
Derived 1:1 (mm) from [`../handheld-layout.json`](../handheld-layout.json) (the 2D mockup
in the parent folder is the source of truth for placement). Built with the SolidCraft
MCP tools in a headless session.

## Files

| File | Bytes | What |
| --- | --- | --- |
| `pointer-handheld.sc` | 54277 | Native SolidCraft design (16 bodies) |
| `pointer-handheld.step` | 124761 | STEP export of the whole design |
| `pointer-handheld.stl` | 1449884 | Binary STL (tessellated, quick mesh viewing) |
| `views/top.png` | 28564 | Top view = front (F) side, page orientation; no sideways beam |
| `views/bottom-back.png` | 30936 | Bottom view = back (B) side; beam seen head-on as an amber disc |
| `views/back-iso.png` | 70427 | Isometric from below the board: back side, U3 and the −Z beam |
| `views/iso.png` | 75187 | Isometric from above |
| `views/tof-end.png` | 32972 | Left (−X) view: beam profile straight down from U3 |
| `views/usb-end.png` | 32385 | Right (+X) view: USB/grip end |
| `build-pointer-handheld.ts` | — | The exact `run_script` program used to build the design |

All views are 1400 × 900 PNGs rendered on GPU (`renderer: "gpu"`).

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
| `PCB` | board | — | 160 × 55 | 0 … 1.6 | 1.6 mm FR4, 2-layer |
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

The ToF beam cone is a **direction marker only**: it starts at the back-side optical
aperture and expands away from the board along −Z with the JSON's 12.5° half angle and
30 mm length. It is not measured data.

## Check results (real SolidCraft results)

- Build: `run_script`, 24 commands, all `ok`; per-step expectations and the final
  `expect({bodies: 16, volume_mm3: 41149.6})` passed.
- `measure {}`: 16 bodies, total volume **41149.618 mm³**.
  (SolidCraft's `mass_g` 53.08 g uses its default density and is not meaningful for this
  mixed-material mockup.)
- Board bbox measured: min [−80, −27.5, 0], max [80, 27.5, 1.6] → **160 × 55 × 1.6** ✓
- `U1_ESP32` bbox: X [23.725, 76.275], Y [−22.275, 7.275], Z [1.6, 11.7]
  ↔ layout x [103.725, 156.275], y [20.225, 49.775] ✓ (unchanged)
- `SW1_Button` bbox: X [−3, 9], Y [−13.5, −1.5] ↔ layout x [77, 89], y [29, 41]
  (12 mm body; the JSON courtyard is (76.725, 28.725)–(89.275, 41.275));
  `SW1_Cap` Ø6 at (3, −7.5) ↔ layout (83, 35).
- Button-to-ESP32 courtyard gap: SW1 courtyard X max 9.275 → U1 courtyard X min 23.725
  = **14.45 mm** ✓ (matches JSON `button_to_esp32_gap`, horizontal now). Body-to-body gap
  is 14.725 mm because the button body (12 mm) is smaller than its 12.55 mm courtyard
  (button body right X = 9).
- Bottom edge margins: clear board below the button, board Y min −27.5 − SW1 courtyard
  Y min −13.775 = **13.725 mm** ✓ (JSON `bottom_edge_margin`); U1 courtyard to board
  edge = **5.225 mm** ✓ (JSON `u1_bottom_edge_margin`).
- `C4` bbox: X [30.225, 35.775], Y [18.725, 24.275] ↔ layout x [110.225, 115.775],
  y [3.225, 8.775] ✓ (unchanged)
- `R1` bbox: X [30.925, 40.695], Y [13.975, 17.025] ↔ layout x [110.925, 120.695],
  y [10.475, 13.525] ✓ (unchanged)
- `R2` bbox: X [30.925, 40.695], Y [8.975, 12.025] ↔ layout x [110.925, 120.695],
  y [15.475, 18.525] ✓ (unchanged)
- `U2_IMU` bbox: X [−34.275, −12.725], Y [−14.275, 2.275] ↔ layout x [45.725, 67.275],
  y [25.225, 41.775] ✓
- `U4_Mag` bbox: X [−34.275, −12.725], Y [9.725, 25.275] ↔ layout x [45.725, 67.275],
  y [2.225, 17.775] ✓
- `U3_ToF` bbox: X [−67.275, −46.725], Y [−6.275, 7.275], Z [−8, 0]
  ↔ layout x [12.725, 33.275], y [20.225, 33.775], **on the back side** ✓ (13.55 mm in Y,
  equal to the courtyard height, centred on y = 27 → Y = 0.5).
- `U3_Aperture`: Ø5 at layout (23, 27) → SolidCraft (−57, 0.5), Z [−9, −8].
- `ToF_Beam` bbox: X [−64.6508, −49.3492], Y [−7.1508, 8.1508], Z [−39, −9] → axis exactly −Z
  from the aperture at (−57, 0.5), no in-plane component ✓
- Interference: `inspect.interference {}` full check → **count 0**, 16 bodies checked,
  `unchecked: []`, `budget_exceeded: false`, `truncated: false`. No intended overlaps are
  declared because none exist: every component only **touches** its mounting face (no
  shared volume), and the beam starts exactly at the aperture face (Z = −9) without
  entering U3.
- Antenna keep-out (X [21, 30.5], Y [−21.5, 6.5], F side): no body other than `U1_ESP32`
  itself overlaps it (SW1 X ≤ 9, C4/R1/R2 Y ≥ 8.975).
- Clear-below-button region (X [−3.275, 9.275], Y [−27.5, −13.775]) holds no bodies;
  the nearest is `SW1_Button` at Y = −13.5 (0.275 mm clear).
- Ergonomic cues: grip region (x 75–160, y 18–55) maps to X [−5, 80],
  Y [−27.5, 9.5]; thumb-button zone centre maps to (3, −7.5) r 13; U3 sits at
  X ≤ −46.7, far left, outside the grip; the USB block is at the +X edge.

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
```

Results: `.sc` 54277 B, `.step` 124761 B, `.stl` 1449884 B, six PNGs 28564–75187 B.
Paths in the MCP calls are relative to the repository root and resolved inside the
`solidcraft` output folder; all are portable/relative.

## MCP / SolidCraft notes

- `screenshot` accepts a `path` parameter that persists the PNG; without it the image
  only lives in the reply. `grid: false, axes: false` keeps the Z = 0 ground grid from
  cutting through the board.
- The camera convention: `{yaw, pitch, distance}` with a **negative pitch** puts the
  camera below the board (used for `back-iso.png`); the standard `iso` view has a
  positive pitch.
- `file.export` needs `overwrite: true` when the file already exists; `screenshot`
  overwrote existing PNGs without complaint.
- `solid.box` `corner` is the **minimum** corner; `solid.cylinder`/`solid.cone` take
  `base` (bottom centre) plus `axis`, not a centre.
- `run_script` strips TS types and refuses `**`; powers use `Math.pow`.
- No errors were encountered in this session; renderer was `gpu` for every view.

## Open mechanical assumptions / risks

1. **Heights are blockout values**, not datasheet dimensions (headers, module stack,
   button cap). Revisit when the real parts are chosen.
2. **Button reachability:** with U1 at 10.1 mm the ESP32 module top (Z 11.7) is higher
   than the button cap (Z 8.1). If the module is really that tall, the thumb needs a
   taller cap or a lower header stack. The button is now left of the module, so this is
   a comfort issue rather than a blocking one.
3. **ToF geometry:** the aperture is modeled on U3's outer (−Z) face and the beam cone
   starts there along −Z. The current layout JSON gives `direction: [0, 0, -1]`
   (out of the back face); the earlier in-plane −X beam was a historical assumption and
   is not represented in the model.
   The beam's 30 mm length dominates the model's Z extent (−39 … 12.6) and is a
   directional marker, not a field-of-view claim. The aperture centre is at Y = +0.5:
   the layout origin (23, 27) maps to +0.5, so a follow-up note asking for −0.5 was a
   sign slip. U3's actual body is Z −8 … 0, which is why the cone starts at Z = −9 (the
   optical window) rather than at the board back face Z = 0.
4. **USB connector** shape/type is illustrative; the USB version and connector are not
   pinned in the project.
5. **No enclosure, handle, or hand model** is included; grip/thumb zones are only mapped
   in the table above, not modeled as bodies.
6. The 2D layout is provisional and may still change; this model must be rebuilt from
   the updated JSON when it does (the `build-pointer-handheld.ts` script holds the
   mapping and can be re-run on an empty design).
