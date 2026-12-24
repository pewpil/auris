# Pointer electronics

The pointer board carries the time-of-flight sensor, the inertial measurement unit, the magnetometer, the button, and the ESP32 that times them. Pointer wiring diagrams, schematics, PCB layouts, and related board design files live here.

The pointer's previous hardware was removed at commit `c8117ea` (all deleted). Its component set was recovered from commit `1b3d50c` (`pointer/AGENTS.md`, `pointer/firmware/pointer_sensor_node/AGENTS.md`, and the bring-up sketches) and is still the baseline for this directory. The one new component is a **GY-271 HMC5883L 3-axis compass/magnetometer module (3–5 V)**. Full recovered component notes, wiring, and checks are in [`hardware.md`](hardware.md).

## Components

| Component | Part | Notes |
| --- | --- | --- |
| MCU | **30-pin ESP32 DevKit V1** (ESP32-D0WD-V3, ESP32-WROOM-32), CP2102 USB-UART | Silkscreen pin labels are the authority. USB powers it and carries the serial link during provisioning. |
| IMU | **MPU6050 on a GY-521 breakout** | 3-axis accelerometer and gyroscope, plus die temperature; `AD0` to ground selects `0x68`. |
| ToF | **VL53L1X breakout on CJMCU-531**, sold mislabeled "VL53L0X" | Identity `EA CC 10 FF` (`0xEACC`) at 16-bit index `0x010F`; fixed I²C address `0x29`; feed from 3V3 only. |
| Magnetometer (new) | **GY-271 HMC5883L 3-axis compass/magnetometer module (3–5 V)** | Shares the I²C bus; HMC5883L is `0x1E`. Verify the delivered chip and address before relying on it (some GY-271 boards ship a QMC5883L at `0x0D`). |
| Input | **Tactile push button, momentary, 4-leg** | One pair of opposite-side legs: one to `D18` (GPIO18), one to ground; `INPUT_PULLUP`, idle HIGH, pressed LOW. |
| Passives | **2 × 4.7 kΩ** (footprints, **DNP by default**), **3 × 100 nF ceramic**; **100 µF, 50 V electrolytic** (fitted by default) | One 100 nF at each sensor module; pull-up population decided after measuring the GY-521 and GY-271 onboard pull-ups. |
| Common | Carrier PCB with 2.54 mm module headers; USB data cable | The recovered half-size breadboard and jumpers are history only. |
| No laser diode | The "beam" is the VL53L1X invisible IR beam | There is no separate laser output pin. |

Do not carry forward the old **38-pin NodeMCU-32S** ESP-NOW bridge: in the current architecture the pointer connects directly to the Raspberry Pi 5 by USB. The architecture does not pin the ESP32 module or variant, but the current board design uses the **30-pin ESP32 DevKit V1**.

## Pins and bus (30-pin DevKit V1)

Physical pin order (horizontal, antenna at `-x`, USB at `+x`, looking at the module component side; verified from the supplied 30-pin DevKit V1 pinout):
- Top row (`y=23.57` on the carrier), antenna→USB left→right: `D23, D22(SCL), TX0, RX0, D21(SDA), D19, D18, D5, GPIO17/TX2, GPIO16/RX2, D4, D2, D15, GND, 3V3`.
- Bottom row (`y=46.43`), antenna→USB left→right: `EN, GPIO36/VP, GPIO39/VN, D34, D35, D32, D33, D25, D26, D27, D14, D12, D13, GND, VIN`.

| Signal | Pin | Note |
| --- | --- | --- |
| I²C SDA | `D21` (GPIO21), top row, pad 26 at (122.38, 23.57) | Shared by MPU6050, VL53L1X, and GY-271 |
| I²C SCL | `D22` (GPIO22), top row, pad 29 at (114.76, 23.57) | Shared at 400 kHz |
| ToF `XSHUT` | `D27` (GPIO27), bottom row, pad 6 at (135.08, 46.43) | Actively driven; never floated. Hold LOW 10 ms, release HIGH, wait ≥100 ms before I²C traffic. |
| Button | `D18` (GPIO18), top row, pad 24 at (127.46, 23.57) | `INPUT_PULLUP`; pressed reads LOW |
| Onboard LED | `D2` (GPIO2), top row, pad 19 at (140.16, 23.57) | No external wire |
| Power | `3V3` top row near USB end, pad 16 at (147.78, 23.57), next to `GND` pad 17 at (145.24, 23.57) | Feeds all sensor modules; never use `VIN` (pad 1, bottom-right) as ground |

I²C addresses: MPU6050 `0x68` (`AD0` grounded), VL53L1X `0x29`, HMC5883L `0x1E` — no address conflict if the module really carries an HMC5883L.

The footprint pads and labels were corrected 180° to match the supplied physical pinout (pad numbers/nets retained; pad 1 silkscreen is `VIN`, pad 13 `VN`, pad 14 `VP`); verify the delivered board's silkscreen and USB feature on arrival. The `hardware.md` wiring section is the authoritative netlist. KiCad schematic/layout files (`pointer.kicad_pro`, `pointer.kicad_sch`, `pointer.kicad_pcb`, `pointer.kicad_sym`, `pointer.pretty/`), the local symbol/footprint libraries, and the design record [`pcb-design.md`](pcb-design.md) live in this directory.

## Board layout

The current placement follows the provisional handheld layout in `handheld/handheld-layout.json` (explained in `handheld/handheld-layout.md`; re-run `python3 handheld/check_layout.py` after changes). The earlier proportional markup that gave a 313 × 89 mm board was erroneous and is superseded.

- **ToF (U3, CJMCU-531) — back side inside the blue zone** (`x=10..36 mm`, `y=18..36 mm`), optical aperture facing out the back so the beam runs along the board normal away from the user; keep the zone clear of other components, hands, and obstructions.
- **All other components — front side inside the red zone** (`x=38..157 mm`, `y=2..53 mm`), facing the user; SW1 sits directly left of the ESP32 for thumb reach, the strip below the button stays clear for hand support, and the ESP32 USB connector is at the `+x`/right board edge for flashing.
- **Antenna keep-out** (`x=101..110.5 mm`, `y=21..49 mm`) tracks U1's `-x` antenna end: no copper or pour inside.
- **Mounting holes H1-H4** (Ø2.8 NPTH, no net) at (10,10), (150,10), (10,45) and (157.2,52.2) mm take the M2.5 hex bolts of the mating two-shell casing. The casing geometry (envelope, split plane, ToF beam hole, USB/button openings, bosses, hex bolts/nuts) is recorded in `handheld/handheld-layout.json` `casing` and explained in `handheld-layout.md`; the SolidCraft casing model is design assist, not fabrication authority.

## 3D model lockstep

The SolidCraft model/renders under `handheld/solidcraft/` and the dashboard's Three.js pointer scene are views of this electronic design, not independent art. Keep them in lockstep with `handheld/handheld-layout.json`, the wiring/netlist, and the KiCad PCB: component positions, sides, orientations, and connector/aperture locations must reflect the PCB placement that realizes the wiring. Any change to board outline, component placement, side/orientation, ToF aperture/beam axis (normal to the back face), mounting holes or casing geometry, or ergonomic clearances updates the layout data, KiCad PCB, SolidCraft model/renders, and dashboard Three.js scene/design records/tests in the same task. Use `handheld/handheld-layout.json` as the canonical provisional geometry source and report mismatches.

## Working rules

- Hardware work is owned by `embedded-hardware` and uses the KiCad and PCB skills assigned to that role; firmware is owned by `embedded-firmware`.
- Both boards are ESP32s; neither is a Linux-class computer. Tracking, fusion, and binaural rendering stay on the Pi; the pointer keeps sampling on a fixed clock and presents its measurements over USB.
- The pointer is flashed from the Pi over its USB link because the system codebase lives on the Pi.
- Record the actual module variant, pull-up population, and measured behavior as observations; do not present breadboard behavior as verified hardware evidence without the repository's verification process.
