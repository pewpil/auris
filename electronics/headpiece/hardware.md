# Headpiece hardware reference

This is the provisional hardware design record and current wiring reference for the Auris headpiece. It is **design intent only**: a provisional KiCad project and design-only checks exist, but no physical board has been fabricated, built, or measured yet, and none of the hardware bring-up checks below have been run. Items marked **OPEN** are undecided or unverified.

The headpiece carries the ESP32, head inertial measurement unit (GY-521 / MPU6050), magnetometer (GY-271 / HMC5883L), and the OV9281 USB camera module. It carries **no audio hardware** and **no external 5 V rail**. The camera looks forward and sees the ArUco marker on the pointer; the inertial unit measures head orientation; the magnetometer provides a heading reference for the head. Processing stays on the Raspberry Pi 5 host.

The IMU and magnetometer are the **same parts as the pointer board** (GY-521 MPU6050 and GY-271 HMC5883L, confirmed by the user on the same address/pull-up assumptions as the pointer). Chip identity on the delivered modules is still verified on arrival (the GY-271 may ship a QMC5883L clone).

> **Architecture note.** The headpiece's ESP32 samples the head IMU and magnetometer on a fixed schedule and sends timestamped samples to the host over its USB-UART serial link. The OV9281 is a USB UVC camera module and **cannot** be read by the ESP32; it is mechanically mounted on the carrier PCB but has **no electrical connection to the ESP32 or its power rails** — its own USB cable carries data and 5 V directly to the host. The USB topology is two direct host USB connections: the camera's USB cable and the ESP32 DevKit's USB-UART cable, each to a Pi 5 USB port (no hub). The headpiece is not a Linux-class computer.

Source markers used below: **[U]** supplied by the user in the headpiece design brief, **[H]** carried over from the pointer reference (same board/module practice), **[DS]** datasheet/general published fact, **[CALC]** arithmetic from stated values, **[ASSUME]** an assumption, **[OPEN]** to be verified or decided.

## Components (provisional carrier layout and KiCad PCB exist; nothing fabricated or measured)

A provisional 96 × 48 mm carrier layout, 1:1 printable mockup, KiCad 10 schematic/PCB and checks now exist in this directory (`layout/`, `headpiece.kicad_*`, `pcb-design.md`), with a SolidCraft model under `layout/solidcraft/`; the design is still provisional and nothing has been fabricated, assembled, or measured. The reference designators below (`U1`, `U2`, `U3`, `R1`, `R2`, `C1`–`C3`, `CAM1`) are bound in those design files.

| Ref | Role | Part | Notes / rationale | Data / interface |
|---|---|---|---|---|
| U1 | MCU | **30-pin ESP32 DevKit V1** (ESP32-WROOM-32 form factor; ESP32-D0WD-V3, CP2102 USB-UART) [U] | Same module and pinout as the pointer board. USB supplies power and the flashing/serial path. Silkscreen pin labels are the authority. | USB (to onboard USB-UART bridge), I²C master |
| U2 | Head IMU | **MPU6050 on a GY-521 breakout** (same part as pointer) [U] | Confirmed same-as-pointer selection for commonality and reuse of known bring-up/calibration practice. `AD0` grounded selects `0x68`. Raw accelerometer has a large zero-g offset; calibration required. | I²C, 400 kHz planned |
| U3 | Magnetometer | **GY-271 HMC5883L 3-axis compass/magnetometer module (3–5 V)** (same part as pointer) [U] | Confirmed same-as-pointer selection. HMC5883L is `0x1E`; verify the delivered chip, since some GY-271 boards ship a QMC5883L at `0x0D`. Fed from `+3V3` so I²C logic stays at 3.3 V. | I²C, 400 kHz planned |
| CAM1 | Camera | **OV9281 USB camera module** — 1 MP, 1280 × 720, 120 fps, global shutter, 120° FOV [U] | A **USB UVC device**; enumerates directly on the host through its own USB cable (data + 5 V). **Mechanically screwed onto the carrier PCB only** (screws/standoffs); **no electrical connection** to the ESP32 (no data, no GPIO, no power from ESP32 rails). Global shutter avoids motion distortion; 120° FOV widens the tracking cone. | USB UVC (direct to host) |
| R1, R2 | I²C pull-ups | **2 × 4.7 kΩ** [U] | SDA (R1) / SCL (R2) pull-ups to `+3V3`. Footprints present on the carrier; **DNP by default** pending the pull-up audit of the GY-521 and GY-271 onboard pull-ups. | Pull-up to `+3V3` |
| C1, C2 | Decoupling | **2 × 100 nF ceramic** [U] | One at each I²C sensor module (`VCC`–`GND`), non-polarized. C1 at U2, C2 at U3. | Power decoupling |
| C3 | Bulk decoupling | **100 µF** across `+3V3`/`GND` near the ESP32 [U] | Fitted by default, per pointer practice. Polarity to be confirmed for the chosen capacitor (electrolytic: `+` to `+3V3`). | Bulk decoupling |
| Casing (provisional) | **Two-shell 102 × 54 mm casing** with integral side strap keepers (front shell) | See [`layout/headpiece-layout.md`](layout/headpiece-layout.md) and [`layout/solidcraft/README.md`](layout/solidcraft/README.md). `Case_Front` has the Ø26 camera aperture, left camera-USB opening, and two integral strap keepers with **22 × 4 mm slots** for a ~20 mm elastic head strap (strap not modeled); `Case_Back` has the right ESP32-USB opening. H1–H4 M2.5 bolts/nuts close the shells; only the two shells are intended to print. Fit/process/tolerances OPEN. |
| — | Audio | **None** [U] | The headphones are passive and driven by the host through the USB audio dongle. | — |
| — | External 5 V / laser | **None** [U] | No external 5 V rail and no laser. Do not feed the camera's 5 V from the ESP32's `3V3`. | — |

## ESP32 DevKit V1 pin map (30-pin) [U]

The printed silkscreen labels are the authority; there is no row/column numbering. Transcribed from the supplied pinout image, both rows listed **top to bottom** with the antenna at the top and the USB connector at the bottom:

| Row | Position | Labels, top (antenna) → bottom (USB) |
|---|---|---|
| Left | 1–15 | `EN`, `GPIO36`, `GPIO39`, `GPIO34`, `GPIO35`, `GPIO32`, `GPIO33`, `GPIO25`, `GPIO26`, `GPIO27`, `GPIO14`, `GPIO12`, `GPIO13`, `GND`, `VIN` |
| Right | 1–15 | `GPIO23`, `GPIO22` (marked `SCL`), `TX0`, `RX0`, `GPIO21` (marked `SDA`), `GPIO19`, `GPIO18`, `GPIO5`, `GPIO17`, `GPIO16`, `GPIO4`, `GPIO2`, `GPIO15`, `GND` (marked `GND`), `3V3` (marked `VCC`) |

Top edge: antenna. Bottom edge: USB data + power connector. **The DevKit's USB connector goes to its onboard USB-to-UART bridge (CP2102 class); it is not a native USB peripheral or host** [U]. The silkscreen on this board labels GPIO22 as `SCL` and GPIO21 as `SDA`, matching the wiring below.

**KiCad / U1 physical pad mapping (verified from the supplied image; footprint pads rotated 180° to physical rows, pad numbers and nets retained):** on the B.Cu headpiece board at 0° the rows are mirrored on the board: board top row `y = 12.57 mm` is pads **15..1** left→right (antenna→USB: `EN, GPIO36/VP, GPIO39/VN, D34, D35, D32, D33, D25, D26, D27, D14, D12, D13, GND, VIN`) and board bottom row `y = 35.43 mm` is pads **30..16** left→right (`D23, D22/SCL, TX0, RX0, D21/SDA, D19, D18, D5, TX2/GPIO17, RX2/GPIO16, D4, D2, D15, GND, 3V3`), `x = 48.22..83.78 mm`, 2.54 mm pitch. Physical component-side rows (antenna `-x` to USB `+x`) are top row pads 30..16 and bottom row pads 15..1. Used pads on this board: pad 16 `3V3` `(83.78, 35.43)`, pad 17 `GND` `(81.24, 35.43)`, pad 2 `GND` `(81.24, 12.57)`, pad 26 `D21`/`SDA` `(58.38, 35.43)`, pad 29 `D22`/`SCL` `(50.76, 35.43)`. Pad 1 is physically `VIN`; its schematic pin/net name was retained as `VN` (`unconnected-(U1-VN-Pad1)`). Pad 13 is `VN`, pad 14 `VP`.

Used pins:

| Signal | Pin | Row / position | Note |
|---|---|---|---|
| I²C SDA | GPIO21 (silkscreen `SDA`) | Right row, position 5 (between `RX0` and `GPIO19`); U1 pad 26 at (58.38, 35.43) | Shared by U2 and U3 [U] |
| I²C SCL | GPIO22 (silkscreen `SCL`) | Right row, position 2 (between `GPIO23` and `TX0`); U1 pad 29 at (50.76, 35.43) | Shared at 400 kHz planned [U] |
| 3V3 rail | `3V3` (`VCC`) | Right row, position 15 (bottom, next to `GND`); U1 pad 16 at (83.78, 35.43) | Feeds U2, U3, pull-up footprints, C1–C3 only [U] |
| Ground rail | `GND` | Right row, position 14 (next to `3V3`), U1 pad 17 at (81.24, 35.43); left-row `GND` at pad 2 (81.24, 12.57) also connected | Use the bottom-row `GND` next to the `3V3` feed; keep sensor returns on one rail. Never use `VIN` as ground. [U] |

Pin assignment rationale and constraints:

- **Only GPIO21 and GPIO22 are signal pins on the ESP32.** Everything else on U1 is unused/no-connect [U]. There is no ToF `XSHUT`, no button, and no interrupt line on the headpiece; both sensors are polled on I²C.
- **Do not route peripherals to `TX0`/`RX0`** (right row positions 3–4). They belong to the onboard USB-to-UART bridge and carry flashing and serial telemetry [U].
- **GPIO2 is the onboard LED only** (right row position 12); no external wire [U].
- **Unused / no-connect on U1:** `EN`, `GPIO36`, `GPIO39`, `GPIO34`, `GPIO35`, `GPIO32`, `GPIO33`, `GPIO25`, `GPIO26`, `GPIO27`, `GPIO14`, `GPIO12`, `GPIO13`, `VIN`, `GPIO23`, `TX0`, `RX0`, `GPIO19`, `GPIO18`, `GPIO5`, `GPIO17`, `GPIO16`, `GPIO4`, `GPIO15` [U].
- **Strapping / boot pins [DS]:** the exposed strapping pins on a DevKit V1 are GPIO2, GPIO5, GPIO12, and GPIO15 (GPIO0 is not broken out on the 30-pin header; it is the onboard boot/USB-UART button). All of them are unconnected on this carrier, so nothing external loads them at reset. Keep it that way: an external pull on GPIO12 (must be low at boot for the 3.3 V flash supply) or GPIO15 (boot log) can prevent boot. GPIO34–39 are input-only and are unused here.
- **`VIN`/5 V [OPEN]:** the left-row bottom pin is `VIN` (5 V input/output to the DevKit regulator). The design does not use it. Never feed 3V3 from a battery or from `VIN`; the 3V3 rail is an output of the DevKit regulator.
- **Caveat [OPEN]:** the physical pinout and row/position mapping are verified from the supplied 30-pin DevKit V1 pinout image, and the footprint pads/labels were corrected 180° to match (pad 1 physically `VIN`; pad 13 `VN`; pad 14 `VP`; pad 21 `RX2`; pad 22 `TX2`). Still confirm the delivered board's silkscreen (`VIN`, `VN`, `VP`, `VCC`/`3V3`, `SDA`/`SCL`), header spacing and USB connector position/body on arrival.

## Power and wiring connections (provisional netlist)

The headpiece uses one 400 kHz I²C bus shared by the head IMU and the magnetometer. The connections below are the complete provisional netlist for the ESP32 sensor carrier.

| Net | From | To | Function |
|---|---|---|---|
| `+3V3` | U1 `3V3` (right row, pos. 15) | U2 `VCC`; U3 `VCC`; C1.1; C2.1; C3.1 (or `+`); R1.1; R2.1 (DNP) | 3.3 V sensor supply, from the DevKit regulator only [U] |
| `GND` | U1 `GND` (right row, pos. 14) | U2 `GND`; U2 `AD0`; U3 `GND`; C1.2; C2.2; C3.2 (or stripe) | Common ground [U] (R1/R2 are not on `GND` — see note) |
| `I2C_SDA` | U1 GPIO21 (`SDA`) | U2 `SDA`; U3 `SDA`; R1.2 | I²C data, shared [U] |
| `I2C_SCL` | U1 GPIO22 (`SCL`) | U2 `SCL`; U3 `SCL`; R2.2 | I²C clock, shared [U] |

> **Correction to the supplied wiring list (confirmed).** The brief listed `R1.2/R2.2` both under `GND` and again as the signal-side terminals of R1/R2 on `I2C_SDA`/`I2C_SCL`. A pull-up must sit **between the signal line and `+3V3`**, not to ground; tying `R1.2`/`R2.2` to `GND` would short SDA/SCL to ground and make the bus dead. This record therefore places R1.2 on `I2C_SDA`, R2.2 on `I2C_SCL`, and R1.1/R2.1 on `+3V3` (matching the pointer board's pull-up topology). The `GND` net does **not** include R1/R2. Confirmed by the user: the `R1.2/R2.2` entries under `GND` in the original list are superseded; pull-ups connect `+3V3` to SDA/SCL only, never to `GND`.

### Power sources and limits

- **Power entry [U]:** the ESP32 DevKit is powered from its own USB connector's 5 V through its onboard regulator. `+3V3` comes from the DevKit and feeds **only** the sensors, decoupling, and pull-up footprints. Never feed a battery or 5 V onto `3V3`.
- **Camera supply and signals [U]:** the OV9281 module has **no electrical connections to the headpiece ESP32 or its power rails**. Its own USB cable supplies its 5 V and carries its UVC data directly to the host; do not wire camera power or USB lines to U1 or the `+3V3` rail. Its only connection to the carrier is mechanical (screws/standoffs; see below).
- **Common ground [ASSUME]:** U1, U2, U3, and C1–C3 share the `GND` rail; I²C needs a real common ground. R1/R2 are **not** on GND: R1.1/R2.1 tie to `+3V3` and R1.2/R2.2 to `I2C_SDA`/`I2C_SCL` (see pull-up audit). If the camera's USB ground is on a separate cable/port, it is still required to be common with the Pi host's ground through USB; verify the return path at bring-up.
- **Power budget [DS]/[CALC]:** the MPU6050 and HMC5883L are both low-mA loads (single-digit mA each at 3.3 V from datasheet typicals); with two 100 nF decouplers and the 100 µF bulk capacitor they are well within the DevKit 3V3 regulator. No measured current exists for this board yet [OPEN]. The camera's USB draw is on its own Pi USB port budget, not the DevKit's 3V3 regulator [OPEN].
- **Decoupling placement [ASSUME]:** C1 at U2 `VCC`/`GND`, C2 at U3 `VCC`/`GND`; C3 near the ESP32 3V3 entry. SDA/SCL are routed as a short pair on the provisional carrier layout; see `layout/headpiece-layout.json` and `pcb-design.md`.

## I²C bus, pull-ups, and addresses

Both sensors share the bus at **400 kHz** planned with no address conflict:

| Device | 7-bit address | 8-bit write/read | Identity |
|---|---|---|---|
| MPU6050 (U2) | `0x68` | `0xD0`/`0xD1` | `WHO_AM_I` `0x68` (`AD0` grounded) [DS] |
| HMC5883L (U3) | `0x1E` | `0x3C`/`0x3D` | `0x0A`–`0x0C` = `"H43"` [DS] |
| QMC5883L clone (if U3 ships that) | `0x0D` | `0x1A`/`0x1B` | no conflict with `0x68`/`0x1E`; check chip-ID against its own datasheet [OPEN] |

**AD0 must sit on ground.** Floating `AD0` puts the MPU6050 at `0x69`, which the firmware will not probe for.

**Pull-up audit [CALC] + [OPEN].** Two sets can sit in parallel per line: the external R1/R2 pair (4.7 kΩ, **DNP by default**) and the GY-521 onboard pair (commonly ≈4.7 kΩ each), plus any pull-ups on the GY-271 (value varies; commonly ≈10 kΩ; some boards have none or 4.7 kΩ):

| Sets fitted (per line) | Effective resistance |
|---|---|
| GY-521 onboard only | **4.7 kΩ** |
| GY-521 + external 4.7 kΩ | 4.7 ‖ 4.7 = **2.35 kΩ** |
| GY-521 + external + GY-271 at 4.7 kΩ | 4.7 / 3 = **1.57 kΩ** |
| GY-521 + external + GY-271 at 10 kΩ | 1 / (1/4.7 + 1/4.7 + 1/10) = **1.90 kΩ** |

At 3.3 V and 400 kHz on short runs the target is a few kΩ per line (roughly 2–4.7 kΩ). **Do not blindly fit the external pair.** R1/R2 footprints are present but **DNP by default**; measure the GY-521 and GY-271 onboard pull-ups on arrival and populate R1/R2 only if the effective resistance needs lowering. The pointer already establishes the same GY-521 + GY-271 bus practice; reuse its measured result if the modules are the same batch, but verify before relying on it [OPEN].

## Camera and USB integration

### OV9281 USB camera (CAM1) [U] + [DS] + [CALC]

- The OV9281 module is a **USB UVC device** (1 MP, 1280 × 720, 120 fps, global shutter, 120° FOV). It enumerates on the **host**, and the ESP32 cannot read it. The host runs ArUco tracking on its UVC stream.
- **No electrical connection to the ESP32 [U]:** CAM1 is excluded from every ESP32 net (no I²C/SPI/GPIO/clock/trigger, no power from `+3V3` or `VIN`). Its own USB cable carries power (5 V from the host port) and UVC data. On the carrier it is mounted mechanically only.
- **Mechanical mounting [U]:** the camera module is physically screwed onto the carrier PCB (screws/standoffs). No electrical connection results from the mounting.
- **Implemented copper-free rings [IMPLEMENTED]:** four KiCad rule areas `CAM_RING_H5`..`CAM_RING_H8` on both `F.Cu` and `B.Cu` ban copper pour, tracks and vias within a **≥2.5 mm ring** around each camera hole H5–H8 (for the assumed M2 screw head Ø3.8 mm and standoff Ø4.0 mm). Each ring is a 48-gon of vertex radius 2.6 mm (minimum inscribed edge distance **2.5944 mm**); measured minimum copper clearance is **2.5944 mm** on both layers. Only the CAM1 Ø2.2 mm NPTH holes lie inside the rings; the rule areas allow pads at KiCad level so the NPTH holes do not violate them, and `check_pcb.py` asserts no copper pad/track/via/pour lies within 2.5 mm. The GND pour remains under the camera body outside the rings.
- **Supplied listing and dimensions [U] + [ASSUME] + [OPEN]:** supplied product listing is Shopee PH "Ivym OV9281 1MP USB Camera Module 1280X720 Resolution 120FPS High Frame Rate Recording Global Shutter 120° FOV", `https://shopee.ph/-Ivym-OV9281-1MP-USB-Camera-Module-1280X720-Resolution-120FPS-High-Frame-Rate-Recording-Global-Shutter-120%C2%B0-FOV-i.884827551.54962673548`. The listing's exact board dimensions and mounting-hole pattern could **not** be retrieved (CAPTCHA/anti-bot), so they are **OPEN to measure** on the delivered module. As an **explicitly provisional reference only**, the common nearby OV9281 USB camera module class is a **25 × 25 mm** board with **four corner mounting holes** and a **USB-C / SH1.0** connector — `[ASSUME]` for future layout/model pending measurement; the listing is **not** claimed to confirm those dimensions. Provisional models (KiCad footprint, mockup, SolidCraft, dashboard) may use these values only as explicitly labeled `[ASSUME]` references; do not drill/cut/fabricate final hardware from them until the delivered module is measured.
- **Bandwidth [CALC]:** uncompressed YUYV at 1280 × 720 is `1280 × 720 × 2 = 1,843,200` bytes/frame; at 120 fps that is `221,184,000` B/s ≈ **1.77 Gbps**, which exceeds USB 2.0 High Speed (480 Mbps raw, far less usable). A 120 fps stream therefore requires the module to use MJPEG/H.264 compression or a lower resolution/frame rate. The delivered module's actual UVC formats, maximum frame rate, and compression mode are **OPEN** and must be measured on the host (`v4l2-ctl --list-formats-ext`).
- **Latency [OPEN]:** the camera-to-sound latency sits on the headpiece USB link; the buffer and capture latency are not measured and belong in the in-study event stream.

### ESP32 USB-UART telemetry

- U1's USB connector goes to the DevKit's onboard USB-to-UART bridge (not native USB). It carries power, the serial telemetry stream (timestamped head IMU + magnetometer samples), and the flash path.
- The headpiece ESP32 is also a USB device of the Pi and is **flashed from the Pi over this USB link** (decided flash flow in [`architecture.md`](architecture.md), same as the pointer). The serial telemetry contract (H1 line format, baud rate, sample schedule, host pairing) is recorded in [`architecture.md`](architecture.md); this record covers wiring only. Physical DTR/RTS auto-reset bootloader entry and the `esp32doit-devkit-v1` FQBN behavior are `[OPEN]` to verify on the physical board.

### USB topology (decided: two direct cables, no hub)

The topology is fixed as **two direct USB connections from the headpiece to the Pi 5**:

1. **CAM1's own USB cable** (data + 5 V) to a Pi 5 USB port.
2. **U1 DevKit's USB cable** (USB-UART bridge: power + serial/flash) to a second Pi 5 USB port.

There is **no USB hub** on the headpiece: the camera is not connected through the ESP32 or through a hub IC. This keeps the carrier free of hub parts and the camera on its own host port and bandwidth. The USB version and connector are **not pinned**; both links are USB. Two cables must be routed and strain-relieved on the worn headpiece (mechanical design **OPEN**).

## Sensor mounting, frame, and calibration constraints

- **Rigid co-mount [U]:** the camera (CAM1) and the head IMU (U2) are rigidly co-mounted on the head, so the camera frame is the head frame. Any mechanical flex between camera, IMU, and the head mount corrupts the head-frame fusion, so the headpiece mount must hold them rigidly and the camera and IMU relative pose must be calibrated/recorded.
- **Magnetometer placement [U]/[DS]:** mount U3 away from ferromagnetic parts, current paths, the USB cable/carriers, the camera module body/regulator, the ESP32 and its antenna, and **especially the headphones' magnets and speakers**. Nearby current (including ESP32 radio/clock spikes) disturbs the field. The magnetometer's orientation relative to the head IMU/camera frame must be recorded; axis alignment is **OPEN** and not yet designed.
- **Magnetometer is the head's heading reference** in addition to the MPU6050; the same limitations as the pointer apply (hard/soft-iron distortion, room disturbances). Calibration (accelerometer/gyro bias, magnetometer hard- and soft-iron, and camera–IMU extrinsics) is **host-side and not implemented yet** [OPEN]. Raw magnetometer output is not a heading.
- **Field of view [U]:** the 120° FOV widens the cone in which the pointer marker is trackable; the camera's mounting orientation (forward, slightly downward?) remains **OPEN**. The provisional casing `Case_Front` has a **Ø26 mm** aperture on the camera axis (`[CALC]` assumed 60° half-angle cone clear by 1.245 mm at the outer face; verify actual FOV convention/lens on hardware).
- **Mechanical [OPEN]:** a provisional 96 × 48 mm carrier layout and KiCad PCB place CAM1 front-left on an assumed 25 × 25 mm module outline/20 × 20 mm M2 hole pattern (4.0 mm standoffs, 4× M2 screws from the back/head side), U1 back-right, U2/U3 front centre-right, and H1–H4 at the corners. A provisional **two-shell casing** (`Case_Front`/`Case_Back`, 102 × 54 mm outer, split at Z=0.8, integral left/right strap keepers with 22 × 4 mm slots, Ø26 camera aperture, separate left camera-USB and right ESP32-USB openings, 4× M2.5 bolts/nuts) is recorded in the layout JSON and modeled in SolidCraft; no separate head fixture is needed, and the wear orientation/head curvature, strap width/thickness/fit, cable strain relief, delivered module dimensions, camera aperture/position relative to the face, and all heights remain **OPEN/unmeasured**. Do not treat the assumed layout/blockout as fabrication authority.

## Bring-up and verification checklist (all unchecked; nothing tested yet)

None of these have been run; no physical headpiece exists. Use only values you actually read from the hardware.

- [ ] Inspect the delivered 30-pin DevKit V1 silkscreen and confirm the pin map above (`GPIO21`/`SDA`, `GPIO22`/`SCL`, `3V3`/`VCC`, `GND`, `VIN`); physical pinout and pad rows are verified from the supplied image and the footprint is corrected, but confirm the delivered board's markings, header spacing and USB feature.
- [ ] Confirm the delivered U2 is a GY-521 with MPU6050 and verify its header order `VCC, GND, SCL, SDA, XDA, XCL, AD0, INT` (assumed) and that `AD0` is tied to `GND`.
- [ ] Confirm the delivered U3 is an HMC5883L at `0x1E` (identity `"H43"` at `0x0A`–`0x0C`) and **not** a QMC5883L at `0x0D`; record which chip is fitted either way.
- [ ] Scan the I²C bus at 400 kHz: expect `0x68` (MPU6050) and `0x1E` (HMC5883L) or `0x0D` (QMC5883L). Fault cases: `0x69` means `AD0` floating; no `0x68` means check power/ground/header order; no `0x1E` with `0x0D` present means QMC5883L clone.
- [ ] Measure the onboard pull-ups on U2 and U3 (both SDA and SCL) and decide whether R1/R2 stay DNP or are populated; record the measured effective resistance.
- [ ] Verify `+3V3` feeds only the sensors/pull-ups/bulk cap; confirm SDA/SCL idle at 3.3 V and never exceed 3.3 V; confirm `AD0` is at 0 V.
- [ ] Verify the DevKit powers from USB and its onboard USB-UART enumerates on the Pi; send and receive a serial test line (do not pin TX0/RX0 to peripherals).
- [ ] Enumerate the OV9281 on the host and list its UVC formats/resolutions/frame rates (`v4l2-ctl --list-formats-ext`); measure actual bandwidth, delivered frame rate, and capture latency.
- [ ] Measure head IMU and magnetometer sample rates/timestamps over USB serial and confirm the timestamp cadence needed by the host.
- [ ] Camera/marker test: confirm ArUco marker detection at the expected range and angles within the 120° cone; record the camera's mounting orientation and extrinsics.
- [ ] Verify the two direct USB connections enumerate independently on the Pi: the OV9281 as a UVC video device on one port and the DevKit USB-UART on another (no hub); confirm no continuity between any camera contact/cable conductor and the ESP32/carrier rails (camera is electrically isolated from the carrier).
- [ ] Confirm the camera is secured to the carrier only by its screws/standoffs; verify the implemented 2.5 mm copper-free rings `CAM_RING_H5`..`CAM_RING_H8` around H5–H8 on both layers (48-gon inradius 2.5944 mm, measured copper clearance 2.5944 mm; GND pour outside the rings) and measure ≥1 MΩ (target ≥10 MΩ) from camera/screw/standoff metal to carrier GND and +3V3; verify mounting does not short or stress the camera PCB.
- [ ] Print/check the provisional two-shell casing (`Case_Front`/`Case_Back`): camera aperture Ø26 clear of the 120° FOV, left camera-USB/right ESP32-USB cables pass through their openings without strain, integral strap keepers accept the chosen ~20 mm head strap (22 × 4 mm slots), and fit/clearances/material/bolt length are recorded before relying on the casing.
- [ ] Measure headpiece current draw on USB at idle and streaming; check for brownout during camera streaming and ESP32 radio activity.
- [ ] Magnetometer placement check: confirm distance from headphones' magnets/speakers, camera, ESP32, and cables; perform hard-/soft-iron calibration on the host (not yet implemented).
- [ ] Do not assume range or audio performance from the camera module; verify UVC latency and head-FOV coverage on hardware.

## Open items

- [ ] **Sensor identity on arrival:** GY-521 (MPU6050) and GY-271 (HMC5883L) are confirmed as same-as-pointer selections; still verify the delivered modules' chips, header order, and whether the GY-271 is an HMC5883L at `0x1E` or a QMC5883L clone at `0x0D`.
- [ ] **USB routing/connectors:** topology is decided (two direct USB cables to the Pi 5: camera + DevKit USB-UART, no hub); USB version, connector types, and headpiece cable routing/strain relief remain OPEN.
- [ ] **Pull-up population:** measure GY-521 and GY-271 onboard pull-ups on arrival; decide whether R1/R2 (DNP by default) are populated and record the measured value.
- [ ] **Module dimensions and mechanical design:** validate the provisional 96 × 48 mm carrier layout, camera 25 × 25 mm / 20 × 20 mm M2 mounting assumption, 4.0 mm standoffs, lens/USB-C edge, DevKit/IMU/magnetometer bodies and headers, H1–H4 casing bolts, and cable routes against the delivered parts; the casing/strap keeper fit, 20 mm elastic strap choice, camera mounting orientation relative to the face, cable strain relief, and all heights remain **OPEN/unmeasured**.
- [ ] **PCB/schematic and model status:** provisional KiCad project (`headpiece.kicad_pro/.kicad_sch/.kicad_pcb`), footprints, layout/mockup, and SolidCraft model (`layout/solidcraft/`) exist; ERC/DRC/parity and layout/PCB checks pass in design only. No PCB has been fabricated, no firmware flashed, and no hardware check has been run.
- [ ] **Camera UVC bandwidth and latency:** confirm supported formats (MJPEG/H.264 vs. raw), max frame rate at 1280 × 720, and measured host capture latency.
- [ ] **Firmware link:** the flash path is decided (flashed from the Pi over the headpiece USB link, per [`architecture.md`](architecture.md)); physical DTR/RTS auto-reset bootloader entry and `esp32doit-devkit-v1` FQBN behavior are OPEN to verify. Sample implementation, SPI/I²C driver details, and the H1 serial contract are firmware-owned (see [`architecture.md`](architecture.md)); coordinate pin map (GPIO21/22, 400 kHz) and boot/flashing behavior with `embedded-firmware`.
- [ ] **Magnetometer axis/frame and fusion:** orientation relative to the head IMU/camera, and whether/how the heading is fused, are not decided.
- [ ] **R1/R2 correction (confirmed):** the user-supplied wiring list put R1.2/R2.2 on both `GND` and the I²C signal lines; confirmed resolution is pull-ups from `+3V3` to SDA/SCL only, never to `GND`. The `GND` net excludes R1/R2.
- [ ] **Record/firmware/verification coordination:** hand the pin map, addresses, and checklist to `embedded-firmware` and board acceptance tests to `verification-test`; no measurements or acceptance tests have been run.
- [ ] **Dashboard/3D lockstep:** the SolidCraft carrier/casing model and renders exist under `layout/solidcraft/` (`headpiece-assembly.sc`, `headpiece-casing.sc`, `headpiece-cased-assembly.sc`); the dashboard `/headpiece` Three.js scene and `.superdesign/` source are being added in lockstep. Update all together whenever geometry changes; do not claim hardware measurements from the models.
