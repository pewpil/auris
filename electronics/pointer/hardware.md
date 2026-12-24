# Pointer hardware reference

This is the hardware record and current wiring reference for the Auris pointer. The component set was recovered from git history at commit `1b3d50c` (the last commit that carried the built pointer); the GY-271 magnetometer is new. Items marked **OPEN** have not been checked on physical hardware.

> **Architecture note.** History had the pointer's ESP32 sending to an ESP-NOW bridge (the old 38-pin NodeMCU-32S) that relayed to the Raspberry Pi. The current architecture has both boards connect directly to the host by USB. The NodeMCU-32S and the ESP-NOW link are history, **not** pointer components. The pointer board is a USB device of the Pi and is flashed from the Pi over that USB link.

Source markers used below: **[H]** recovered from history, **[DS]** datasheet/general published fact, **[CALC]** arithmetic from stated values, **[ASSUME]** an assumption, **[OPEN]** to be verified on the physical build.

## Current pointer components

The current board design uses the recovered **30-pin ESP32 DevKit V1** for now (the architecture itself does not depend on a particular ESP32 module). The carrier PCB is two-sided: the ToF is on the back (away from the user), with its optical aperture facing out the back so the beam runs along the board normal away from the user, and the remaining components are on the front (toward the user). The carrier is the provisional **160 x 55 mm** handheld board recorded in [`handheld/handheld-layout.json`](handheld/handheld-layout.json) and [`handheld-layout.md`](handheld/handheld-layout.md).

| Ref | Component | Part | Notes |
|---|---|---|---|
| U1 | MCU | **30-pin ESP32 DevKit V1** (ESP32-D0WD-V3, ESP32-WROOM-32, CP2102 USB-UART) | Silkscreen pin labels are the authority. USB supplies power and the flashing/serial path. |
| U2 | IMU | **MPU6050 on a GY-521 breakout** | 3-axis accelerometer and gyroscope plus die temperature; `AD0` grounded selects I²C `0x68`. Its raw accelerometer has a large zero-g offset; calibration is required. |
| U3 | ToF | **VL53L1X breakout on CJMCU-531**, sold mislabeled "VL53L0X" | Identity `EA CC 10 FF` (`0xEACC`) at 16-bit index `0x010F`; fixed I²C `0x29`; feed from 3V3 only. |
| U4 | Magnetometer (new) | **GY-271 HMC5883L 3-axis compass/magnetometer module (3–5 V)** | Shares the I²C bus; HMC5883L is `0x1E`. Verify the delivered chip/address: some GY-271 boards ship a QMC5883L at `0x0D`. |
| SW1 | Input | **Tactile push button, momentary, 4-leg** | One internally connected contact side to `BUTTON` (GPIO18), the other side to `GND`; `INPUT_PULLUP`, idle HIGH, pressed LOW. |
| R1, R2 | I²C pull-ups | **2 × 4.7 kΩ** | SDA/SCL pull-ups to `+3V3`. Footprints fitted on the PCB; **DNP by default** pending the pull-up audit of the GY-521 and GY-271 onboard pull-ups. |
| C1–C3 | Decoupling | **3 × 100 nF ceramic** | One at each sensor module (`VCC`–`GND`), non-polarized. |
| C4 | Bulk decoupling | **100 µF, 50 V electrolytic** (recovered optional part) | Across `+3V3`/`GND` near the ESP32; `+` to `+3V3`, stripe to `GND`. Fitted by default in the current board design (only R1/R2 are DNP). |
| — | Laser diode | **None** | The "beam" is the VL53L1X invisible IR beam; there is no separate laser output pin. |
| — | Historical common parts | Half-size breadboard, jumper wires, USB **data** cable | Recovered breadboard-era items; not fitted on the carrier PCB. |

Do not carry forward the old **38-pin NodeMCU-32S** ESP-NOW bridge: the current pointer connects directly to the Raspberry Pi 5 by USB, and both the USB version/connector and the ESP32 module or variant are not pinned.

## ESP32 DevKit V1 pin map (30-pin) [H]

The printed silkscreen labels are the authority; there is no row/column numbering. The physical pinout and row map below are verified from the supplied 30-pin DevKit V1 pinout image (horizontal, antenna at the `-x` / left end, USB at the `+x` / right end, looking at the module component side); the footprint pads/labels were rotated 180° to match (pad numbers and nets retained).

| Row | Labels, antenna → USB (left to right) |
|---|---|
| Top (carrier `y = 23.57 mm`, pads 30..16) | `D23`, `D22` (`SCL`), `TX0`, `RX0`, `D21` (`SDA`), `D19`, `D18`, `D5`, `GPIO17`/`TX2`, `GPIO16`/`RX2`, `D4`, `D2`, `D15`, `GND`, `3V3` (`VCC`) |
| Bottom (carrier `y = 46.43 mm`, pads 15..1) | `EN`, `GPIO36`/`VP`, `GPIO39`/`VN`, `D34`, `D35`, `D32`, `D33`, `D25`, `D26`, `D27`, `D14`, `D12`, `D13`, `GND`, `VIN` |

Pad 1 is physically `VIN` (5 V input/output to the DevKit regulator), pad 13 `VN`, pad 14 `VP`; the schematic symbol pin 1 name was retained as `VN` so its unconnected net remains `unconnected-(U1-VN-Pad1)`. On the pointer carrier (F.Cu, 0°), pads 30..16 run left→right on the top row at `y = 23.57` and pads 15..1 left→right on the bottom row at `y = 46.43`, `x = 112.22..147.78`; used pads are pad 16 `3V3` (147.78, 23.57), pad 17 `GND` (145.24, 23.57), pad 2 `GND` (145.24, 46.43), pad 26 `D21`/SDA (122.38, 23.57), pad 29 `D22`/SCL (114.76, 23.57), pad 6 `D27`/XSHUT (135.08, 46.43) and pad 24 `D18`/BUTTON (127.46, 23.57). The recovered-history `VN`-at-both-ends caveat is resolved: the end pins are `VIN` (pad 1) and `VN` (pad 13).

Used pins:

| Signal | Pin | Note |
|---|---|---|
| I²C SDA | `D21` (GPIO21) | Top row, between `RX0` and `D19`; U1 pad 26 at (122.38, 23.57) |
| I²C SCL | `D22` (GPIO22) | Top row, between `D23` and `TX0`; U1 pad 29 at (114.76, 23.57) |
| ToF `XSHUT` | `D27` (GPIO27) | Bottom row, between `D26` and `D14`; U1 pad 6 at (135.08, 46.43); driven, never floated |
| Button | `D18` (GPIO18) | Top row, between `D19` and `D5`; U1 pad 24 at (127.46, 23.57); `INPUT_PULLUP`, pressed LOW |
| Onboard LED | `D2` (GPIO2) | Top row, between `D4` and `D15`; no external wire |
| 3V3 rail | `3V3` | Top row, next to `GND`; U1 pad 16 at (147.78, 23.57) |
| Ground rail | `GND` | Top row, next to `3V3` (pad 17 at 145.24, 23.57); bottom row also exposes `GND` (pad 2 at 145.24, 46.43) |

Use the top-row `GND` next to the `3V3` feed and keep sensor returns on the same rail. **Never use the `VIN`/5 V pin as a ground.** The 30-pin board does not break out the SPI-flash pins.

## Current wiring connections (authoritative)

The pointer uses one 400 kHz I²C bus shared by three sensor modules and one button input. The connections below are the complete netlist for the pointer board.

| Net | Connected pins |
|---|---|
| `+3V3` | U1 `3V3`; U2 `VCC`; U3 `VCC`; U4 `VCC`; R1 pull-up end; R2 pull-up end; C1/C2/C3 each one end (non-polarized); C4 positive (`+`) end |
| `GND` | U1 bottom-row `GND` and top-row `GND`; U2 `GND` and `AD0`; U3 `GND`; U4 `GND`; SW1 ground-side contact pair; C1/C2/C3 other ends; C4 negative/stripe end |
| `I2C_SDA` | U1 `D21`/GPIO21; U2 `SDA`; U3 `SDA`; U4 `SDA`; R1 other end |
| `I2C_SCL` | U1 `D22`/GPIO22; U2 `SCL`; U3 `SCL`; U4 `SCL`; R2 other end |
| `TOF_XSHUT` | U1 `D27`/GPIO27; U3 `XSHUT` |
| `BUTTON` | U1 `D18`/GPIO18; SW1 button-side contact pair |

Unconnected/no-connect pins:
- U1: all pins not listed above (including `D2`/GPIO2 onboard LED — no external wire).
- U2 GY-521: `XDA`, `XCL`, `INT`.
- U3 CJMCU-531: `GPIO1`.
- U4 GY-271: `DRDY` (leave unconnected when polling status/reading on a fixed cadence; wire only if an interrupt-driven read is later chosen).

Module pin-order assumptions for the PCB header footprints (**verify physically before assembly**):
- U2 GY-521: `VCC, GND, SCL, SDA, XDA, XCL, AD0, INT`
- U3 CJMCU-531: `VCC, GND, SCL, SDA, XSHUT, GPIO1`
- U4 GY-271: `VCC, GND, SCL, SDA, DRDY`

The carrier board silkscreen labels each header pin by function so the wiring is still legible if a module's physical header order differs.

## I²C bus and pull-ups

All three sensors share the bus at **400 kHz** with no address conflict:

| Device | 7-bit address | 8-bit write/read | Identity |
|---|---|---|---|
| MPU6050 (U2) | `0x68` | `0xD0`/`0xD1` | `WHO_AM_I` `0x68` (`AD0` grounded) |
| VL53L1X (U3) | `0x29` | `0x52`/`0x53` | `0xEACC` at 16-bit index `0x010F` |
| HMC5883L (U4, new) | `0x1E` | `0x3C`/`0x3D` | `0x0A`–`0x0C` = `"H43"` |

If U4 turns out to be a QMC5883L clone, it answers at `0x0D`, which also does not conflict. Verify the chip on arrival.

Pull-up audit **[CALC] + [OPEN]**: three sets can sit in parallel per line — the external R1/R2 pair (4.7 kΩ), the GY-521 onboard pair (≈4.7 kΩ each), and the GY-271 onboard pair (value varies; commonly ≈10 kΩ):

| Sets fitted (per line) | Effective resistance |
|---|---|
| GY-521 onboard only | **4.7 kΩ** |
| GY-521 + external 4.7 kΩ | 4.7 ‖ 4.7 = **2.35 kΩ** |
| GY-521 + external + GY-271 at 4.7 kΩ | 4.7 / 3 = **1.57 kΩ** |
| GY-521 + external + GY-271 at 10 kΩ | 1 / (1/4.7 + 1/4.7 + 1/10) = **1.90 kΩ** |

Design target at 3.3 V and 400 kHz on short board runs is a few kΩ per line (roughly 2–4.7 kΩ). **Do not blindly fit all three sets.** R1/R2 footprints are present on the board but **DNP by default**; measure the GY-271's onboard pull-ups on arrival and populate R1/R2 only if the effective resistance needs lowering. Keep SDA and SCL short and routed as a pair where practical.

## Power, protection, and wiring cautions

- **XSHUT is driven, never floated.** Hold it **LOW for 10 ms**, release **HIGH**, wait **at least 100 ms** before any I²C traffic, and keep it driven HIGH for the run. A floated XSHUT has historically made every device on the shared bus unreadable; a marginal XSHUT connection is a prime suspect for intermittent ToF resets.
- **CJMCU-531 is fed from 3V3 only.** It regulates its own 2.8 V core; never put 5 V on its `VCC`, and do not substitute a bare VL53L1X die without its regulator.
- **AD0 must sit on ground.** Floating `AD0` puts the MPU6050 at `0x69`, which nothing probes for.
- **SW1 contact pairs must be on opposite sides.** The two legs on one side are internally joined; the other pair is the other contact side. Wire one side to `BUTTON` and the other to `GND`. Wiring across one side reads pressed permanently; a missing connection reads unpressed.
- **Common ground is required.** U1, U2, U3, U4, SW1, and C1–C4 returns all share the `GND` rail. I²C needs a real common ground, not a shared 3V3.
- **Power sources [H].** Laptop USB (power and data), a USB power bank (power only, plugged into the USB port), or a LiPo through a charger/booster producing a regulated 5 V into the USB port or `5V` pin. The **3V3 rail is an output, not a battery input**: a fresh LiPo is 4.2 V and must never connect directly to `3V3` or the `+` rail. Never feed the `5V` pin and a USB cable simultaneously without checking the board's back-feed protection. A sagging supply shows as a brownout reset.
- **Decoupling placement.** Place C1, C2, C3 at their respective module `VCC`/`GND` pins, not stretched across the board. On the current carrier PCB, the red-zone placement rule puts C2 (ToF decoupling) on the front side at the red zone's left edge, 10.83 mm (straight line) from U3.1, with the `+3V3` link as a B.Cu stub into C2's through-hole pad and the GND side through the U3.2 via at (26.81, 37.2) and the pours; verify VL53L1X supply integrity at bring-up (see [`pcb-design.md`](pcb-design.md)). C4 is bulk decoupling near the ESP32 supply entry, with correct polarity.
- **Power budget.** The three sensor modules draw a few tens of milliamps at most between them (the magnetometer is the smallest load), well within the DevKit's 3V3 regulator.

## GY-271 HMC5883L magnetometer (new component)

Purchased module: Shopee listing "GY-271 HMC5883L 3-Axis Compass Magnetometer Sensor Module 3V-5V Three-axis Magnetic Field Sensor". This is **new** relative to history and has not been wired or tested on hardware.

### Electrical facts [DS]

- **Chip:** HMC5883L, a 3-axis magnetometer (Earth's field is roughly 25–65 µT).
- **I²C address:** 7-bit **`0x1E`** (8-bit write `0x3C`, read `0x3D`).
- **Identity:** registers **`0x0A`–`0x0C`** read **`'H'`, `'4'`, `'3'`** ("H43"). Read these first to confirm the chip.
- **Interface:** I²C, fast mode up to **400 kHz**.
- **Data rate:** continuous-measurement output rate configurable up to **75 Hz**; a data-ready bit in status (`0x09`) or the `DRDY` pin signals a new sample. Single-measurement mode is available for on-demand reads.
- **Registers of interest:** config A `0x00`, config B `0x01` (gain), mode `0x02`, data output `0x03`–`0x08` (16-bit, MSB first, in **X, Z, Y** order), status `0x09`.

### Clone caveat [DS] + [OPEN]

Many "GY-271" boards are populated with a **QMC5883L** instead of the HMC5883L. The QMC5883L answers at **`0x0D`**, so an I²C scan that finds `0x0D` but not `0x1E` is the quickest tell. Confirm the chip identity on arrival (HMC5883L: `0x0A`–`0x0C` = `"H43"`; check a QMC5883L's chip-ID register against its own datasheet before assuming a value) before writing any driver.

### Module and power [ASSUME] + [OPEN]

- **Pinout:** the common GY-271 carries **`VCC`, `GND`, `SCL`, `SDA`, `DRDY`** (some boards omit `DRDY`). Verify the purchased board's silkscreen before wiring.
- **Supply:** listed 3 V–5 V with an onboard regulator typical. Feed **`VCC` from the 3V3 rail** so I²C logic stays at 3.3 V (the ESP32 is not 5 V tolerant); `GND` to the `GND` rail.
- **DRDY:** leave unconnected when polling status or reading at a fixed cadence; wire it only if an interrupt-driven read is later wanted.

### Bus traffic and decoupling

At its 75 Hz maximum ODR, a status read plus a 6-byte data read is a few hundred bytes per second, negligible against the 400 kHz bus serving the IMU (200 Hz in the recovered firmware) and the ToF (50 ms measurement budget). Use the data-ready bit (`0x09`) or `DRDY` to read only fresh samples. C3 (100 nF) is fitted at the module `VCC`/`GND` following the per-module decoupling pattern.

### Placement and calibration [DS] + [ASSUME]

- **Keep the magnetometer away from ferromagnetic parts and current paths:** the USB cable, button metal, battery/regulator, ToF and IMU modules, and especially headphones' magnets and speakers. Nearby current (including ESP32 radio spikes) disturbs the field.
- **Hard-iron calibration** (offset) and **soft-iron calibration** (scale/skew) are required for a usable heading; raw output is not a heading.
- The magnetometer supplies an absolute heading reference the MPU6050 alone cannot, addressing the historical "yaw is unobservable" limitation. **Whether and how the firmware fuses it is a firmware decision and is not made here**; on the hardware side the sensor is connected to the shared I²C bus.

## Board layout zones (handheld layout)

The board follows the provisional handheld layout in [`handheld/handheld-layout.json`](handheld/handheld-layout.json) (explained in [`handheld-layout.md`](handheld/handheld-layout.md)): a **160 x 55 mm** board. The earlier proportional markup (mapped 1:1 from SVG units to mm, which gave a 313 x 89 mm board) was erroneous for a hand-held device and is superseded.

- **Blue ToF zone:** x = 10–36 mm, y = 18–36 mm (26 x 18 mm) on the **back** side. U3 (CJMCU-531) mounts inside it with its optical aperture facing out the back, so the ToF beam runs along the board normal (`-z`, out of the back face, away from the user) rather than in the board plane. Keep this zone clear of other components and obstructions, and keep hands out of the beam.
- **Red user-side zone:** x = 38–157 mm, y = 2–53 mm on the **front** side. All other components mount inside it; the front side faces the user. SW1 sits directly left of the ESP32 (14.45 mm courtyard gap) for thumb reach, the 13.725 mm strip below the button is clear board for hand support, and the ESP32 USB connector is at the `+x` (right) board edge for flashing.
- **Antenna keep-out:** x = 101–110.5 mm, y = 21–49 mm, at U1's `-x` antenna end. No copper or pour inside.

The KiCad project and detailed placement/routing record live in this directory: `pointer.kicad_pro`, `pointer.kicad_sch`, `pointer.kicad_pcb`, `pointer.kicad_sym`, `pointer.pretty/`, and [`pcb-design.md`](pcb-design.md).

## Mounting holes and casing (provisional)

The carrier has four Ø2.8 mm NPTH mounting holes (H1-H4 at (10,10), (150,10), (10,45) and (157.2,52.2) mm) with no net, for M2.5 hex bolts. A mating two-shell casing is modelled in SolidCraft (`handheld/solidcraft/`, design assist) and recorded in `handheld/handheld-layout.json` under `casing`: 2.0 mm walls, shells split at the PCB midplane, a Ø5.0 ToF beam hole through the back wall at (23, 27), a USB opening in the front +x wall, a Ø7.0 button opening with a Ø5.5 button cap/plunger that protrudes 2.0 mm beyond the outer front face (level with the hex-nut tops), and Ø4.4 bosses at H1-H4. Fastening is 4× M2.5 hex-head bolts + 4× M2.5 hex nuts (hex bolts, not screws; head on the outer back face, nut on the outer front face), which are standard hardware, not printed. The two shells (`Case_Front`, `Case_Back`) are **intended to be 3D printed** (polymer; material/process TBD; print notes in `casing.print_notes`: open trays printed outer-face-down, a short USB-slot bridge, Ø2.8 hole reaming, no fillets/draft/lip/gasket/inserts). The button cap/plunger (`Case_Button`) is **not printed**: it is a separate purchased/actuator part TBD with Ø5.5 placeholder geometry (verify the Ø7 opening clearance and 2.0 mm protrusion when a part is chosen). Everything is provisional and not fabrication authority: hardware dimensions, print tolerances/finish, recess/counterbore and physical fit are open.

## Open items / verification checks

- [ ] Inspect the physical 30-pin ESP32 DevKit V1 silkscreen and USB feature. The physical pinout and pad rows are verified from the supplied image and the footprint is corrected (`VIN` at pad 1, `VN` at pad 13, `VP` at pad 14; top row pads 30..16, bottom row pads 15..1); confirm the delivered board's markings, header spacing and connector position.
- [ ] Verify physical module header pin orders and board dimensions against the footprints (U2, U3, U4, SW1).
- [ ] Confirm U4 is an HMC5883L at `0x1E` (identity `"H43"`) and not a QMC5883L at `0x0D`.
- [ ] Measure U2 and U4 onboard pull-ups; decide whether to populate or leave DNP R1/R2.
- [ ] Confirm the module powers cleanly from 3V3 and SDA/SCL never exceed 3.3 V.
- [ ] Physical fit check of the provisional 160 x 55 mm handheld board: button reach, clear hand-support area below the button, ToF aperture normal to the board, and USB access. The KiCad layout itself is complete and verified (ERC/DRC/parity 0, `check_pcb.py` 43 PASS / 0 failures; see [`pcb-design.md`](pcb-design.md)).
- [ ] Physical fit check of the two-shell casing (SolidCraft model, provisional): M2.5 hex bolts/nuts, boss alignment at H1-H4, ToF beam hole over the U3 aperture, USB and button openings, the 2.0 mm button-cap protrusion, and wall/tolerance clearances. Recess/counterbore and finish are not designed. The two shells are intended to be 3D printed (bolts/nuts are hardware, and the button cap is not printed): test-print `Case_Front` and `Case_Back` to verify clearances/shrink, USB-slot bridging and Ø2.8 hole size (ream if needed), and verify the chosen button cap fits the Ø7 opening and protrudes 2.0 mm.
- [ ] Plan magnetometer placement away from ferromagnetic parts, cable, and battery; perform hard/soft-iron calibration.
- [ ] Firmware integration (how magnetometer data is read, timestamped, and fused; whether DRDY is used) is **not** covered here.
- [ ] Verify C1–C4 assembly/polarity and pull-up population on the built board.

## Recovered history (commit `1b3d50c`)

The previous build was a breadboard pointer using the same U1, U2, U3, SW1, R1/R2, and C1/C2/C4 components (without the magnetometer). Its recovered connection list is preserved here for provenance:

| From | To | Function |
|---|---|---|
| `D21` — GPIO21 | MPU6050 `SDA` and VL53L1X `SDA` | I²C data, shared |
| `D22` — GPIO22 | MPU6050 `SCL` and VL53L1X `SCL` | I²C clock, shared |
| `D27` — GPIO27 | VL53L1X `XSHUT` | ToF enable, actively driven — never floated |
| `D18` — GPIO18 | Button leg A | Button input, internal pull-up |
| `3V3` (bottom, next to `GND`) | breadboard `+` rail, then both `VCC` pins | 3.3 V power |
| `GND` (bottom, next to `3V3`) | breadboard `−` rail | Common ground |
| `Button.leg B` | breadboard `−` rail | Closes GPIO18 to ground when held |
| `MPU6050.AD0` | `−` rail | Selects address `0x68` (`0x69` if floating, not probed) |
| `MPU6050.XDA`, `XCL`, `INT` | no connection | Auxiliary bus and interrupt, unused |
| `VL53L1X.GPIO1` | no connection | Interrupt output, unused |
| `4.7 kΩ` #1 / #2 | SDA / SCL net to `+` rail | I²C pull-ups |
| `100 nF` #1 / #2 | across MPU6050 / VL53L1X `VCC`–`GND` | Decoupling at each module |

Recovered breadboard notes: the GY-521 carries its own 4.7 kΩ pull-ups in parallel with the external pair (≈2.3 kΩ per line, allowed at 400 kHz); the DevKit is wider than a breadboard centre channel, so male-to-female jumpers are used; and the CJMCU-531 was proven to regulate its own 2.8 V core from 3V3. See the provenance table below for exact history sources.

### Provenance

| Source in history | What it supplied |
|---|---|
| `1b3d50c:pointer/AGENTS.md` | Connection list, pin map, I²C bus, XSHUT rule, breadboard notes, power budget |
| `1b3d50c:pointer/firmware/pointer_sensor_node/AGENTS.md` | Authoritative wiring table, parts table, power sources, module detail |
| `1b3d50c:pointer/firmware/pointer_sensor_node/src/config.h` | Pin and address constants, 400 kHz bus |
| `1b3d50c:pointer/firmware/tof_test_l1x/AGENTS.md` | CJMCU-531 mislabel (VL53L1X sold as VL53L0X), XSHUT sequence |
| `1b3d50c:pointer/firmware/imu_test/AGENTS.md` | MPU6050 bring-up, GY-521 onboard pull-ups |
| `ef12700^:pointer/README.md` | Earlier MPU6050 wiring and the reason the ToF was removed from that bench |

A duplicate `auris/pointer/` tree also exists at `1b3d50c`; these citations use the top-level `pointer/` paths, which were read directly.
