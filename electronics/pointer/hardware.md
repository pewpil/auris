# Pointer hardware reference

This is the recovered hardware record of the pointer. Everything in the first half was taken from git history at commit `1b3d50c` (the last commit that carried the built pointer); the GY-271 magnetometer section is new and the items marked **OPEN** have not been checked on hardware.

> **Architecture note.** The history described the pointer's ESP32 sending to an ESP-NOW bridge (the old 38-pin NodeMCU-32S) that relayed to the Raspberry Pi. The current architecture (`AGENTS.md`) has **both boards connect directly to the compute unit by USB**. The NodeMCU-32S and the ESP-NOW link are compute-unit bridge history, **not** pointer components, and are excluded here. On the pointer itself the ESP32 is a USB device of the Pi, and it is flashed from the Pi over that USB link.

Provenance markers used below: **[H]** recovered from history, **[DS]** datasheet/general published fact, **[CALC]** arithmetic from stated values, **[ASSUME]** an assumption, **[OPEN]** to be verified on the physical build.

## Provenance

| Source in history | What it supplied |
|---|---|
| `1b3d50c:pointer/AGENTS.md` | Connection list, pin map, I2C bus, XSHUT rule, breadboard notes, power budget |
| `1b3d50c:pointer/firmware/pointer_sensor_node/AGENTS.md` | Authoritative wiring table, parts table, power sources, module detail |
| `1b3d50c:pointer/firmware/pointer_sensor_node/src/config.h` | Pin and address constants, 400 kHz bus |
| `1b3d50c:pointer/firmware/tof_test_l1x/AGENTS.md` | CJMCU-531 mislabel (VL53L1X sold as VL53L0X), XSHUT sequence |
| `1b3d50c:pointer/firmware/imu_test/AGENTS.md` | MPU6050 bring-up, GY-521 onboard pull-ups |
| `ef12700^:pointer/README.md` | Earlier MPU6050 wiring and the reason the ToF was removed from that bench |

A duplicate `auris/pointer/` tree also exists at `1b3d50c`; these citations use the top-level `pointer/` paths, which were read directly.

## Components (recovered) [H]

| Component | Part | Notes |
|---|---|---|
| MCU | **30-pin ESP32 DevKit V1** (ESP32-D0WD-V3, ESP32-WROOM-32, CP2102 USB-UART) | Silkscreen-labelled pins; the printed labels are the authority, not a row/column number. USB powers it and carries the serial link during provisioning. |
| IMU | **MPU6050** on a **GY-521** breakout | 3-axis accelerometer and gyroscope plus die temperature. Silkscreen `ITG/MPU` and `HW-123`; `WHO_AM_I` answers `0x68`. Its raw accelerometer has a large zero-g offset, so calibration is required. |
| ToF | **VL53L1X** breakout on **CJMCU-531**, sold mislabeled "VL53L0X" | Single-zone time-of-flight. Identity `EA CC 10 FF` (`0xEACC`) at 16-bit index `0x010F`; fixed I2C address `0x29`. |
| Input | **Tactile push button**, momentary, 4-leg | The pointer's only control; `INPUT_PULLUP`, idle HIGH, pressed LOW. |
| Passives | **2 × 4.7 kΩ** resistor, **2 × 100 nF** ceramic capacitor | I2C pull-ups and per-module decoupling. |
| Bulk (optional) | **100 µF, 50 V** electrolytic | Bulk decoupling on the sensor rail. |
| Common | Half-size breadboard, jumper wires, USB **data** cable | |
| Laser diode | **None** | The "laser" is the VL53L1X invisible IR ranging beam; there is no separate laser output pin. |

## Connection list (recovered) [H]

Build this with the USB cable **disconnected** until the last row. The pointer board prints pin names on the silkscreen, so the labels are the authority.

| From | To | Function |
|---|---|---|
| `D21` — **GPIO21** (bottom, between `D19` and `RX0`) | MPU6050 `SDA` and VL53L1X `SDA` | I2C data, shared |
| `D22` — **GPIO22** (bottom, between `TX0` and `D23`) | MPU6050 `SCL` and VL53L1X `SCL` | I2C clock, shared |
| `D27` — **GPIO27** (top, between `D14` and `D26`) | VL53L1X `XSHUT` | ToF enable, actively driven — never floated |
| `D18` — **GPIO18** (bottom, between `D5` and `D19`) | Button leg A | Button input, internal pull-up |
| `3V3` (bottom, next to `GND`) | breadboard **+** rail, then both `VCC` pins | 3.3 V power |
| `GND` (bottom, next to `3V3`) | breadboard **−** rail | Common ground |
| `Button.leg B` | breadboard **−** rail | Closes GPIO18 to ground when held |
| `MPU6050.VCC` / `MPU6050.GND` | **+** / **−** rail | Power |
| `MPU6050.AD0` | **−** rail | Selects address `0x68` (floating = `0x69`, not probed) |
| `MPU6050.XDA`, `XCL`, `INT` | *no connection* | Auxiliary bus and interrupt, unused |
| `VL53L1X.VCC` / `VL53L1X.GND` | **+** / **−** rail | Power |
| `VL53L1X.GPIO1` | *no connection* | Interrupt output, unused |
| `4.7 kΩ` #1 | between SDA net and **+** rail | SDA pull-up |
| `4.7 kΩ` #2 | between SCL net and **+** rail | SCL pull-up |
| `100 nF` #1 | across `MPU6050.VCC`/`GND` | Decoupling at the module |
| `100 nF` #2 | across `VL53L1X.VCC`/`GND` | Decoupling at the module |

### I2C bus (recovered) [H]

Both sensors share one bus at **400 kHz**. No address conflict: MPU6050 at `0x68`, VL53L1X fixed at `0x29`. The external 4.7 kΩ pair is fitted even though the GY-521 usually carries its own 4.7 kΩ pair; the two in parallel give ≈2.3 kΩ per line, which is within spec at 400 kHz over breadboard-length wiring. Do not stack a third set.

## Pointer pin map (30-pin DevKit V1) [H]

| Row | Labels, left to right |
|---|---|
| Top | `VN`, `GND`, `D13`, `D12`, `D14`, `D27`, `D26`, `D25`, `D33`, `D32`, `D35`, `D34`, `VN`, `VP`, `EN` |
| Bottom | `3V3`, `GND`, `D15`, `D2`, `D4`, `RX2`, `TX2`, `D5`, `D18`, `D19`, `D21`, `RX0`, `TX0`, `D22`, `D23` |

The printed labels are the authority. Used signals:

| Signal | Pin | Note |
|---|---|---|
| I2C SDA | `D21` / GPIO21 | bottom, between `D19` and `RX0` |
| I2C SCL | `D22` / GPIO22 | bottom, between `TX0` and `D23` |
| ToF XSHUT | `D27` / GPIO27 | top, between `D14` and `D26`; driven, never floated |
| Button | `D18` / GPIO18 | bottom, between `D5` and `D19`; `INPUT_PULLUP`, pressed LOW |
| Onboard LED | `D2` / GPIO2 | bottom, between `D15` and `D4`; no external wire |
| 3V3 | `3V3` | bottom, next to `GND` |
| Ground | `GND` | bottom, next to `3V3`; the top row also exposes a `GND` |

**Use the bottom-row `GND` next to the 3V3 feed** and keep sensor returns on the same rail. **Never use the `VIN`/5 V pin as a ground.** The 30-pin board does not break out the SPI-flash pins.

## Power and wiring cautions (recovered) [H]

- **XSHUT is driven, never floated.** Hold it **LOW for 10 ms** to force a hardware reset, release **HIGH**, wait **at least 100 ms** before any I2C traffic, and keep it driven HIGH for the run. A floated XSHUT has historically made every device on the shared bus unreadable (the IMU stopped producing valid samples while the ToF was attached, and recovered when it was removed). A marginal XSHUT jumper is a prime suspect for intermittent ToF resets.
- **CJMCU-531 is fed from 3V3 only.** It regulates its own 2.8 V core; never put 5 V on its `VCC`, and do not substitute a bare VL53L1X die without its regulator.
- **AD0 must sit on the ground rail.** Floating AD0 answers at `0x69`, which the firmware does not probe.
- **Button legs must be on opposite sides** of the switch contact. The two legs on one side are internally joined, so a button wired across one side reads pressed permanently; a missing leg leaves the pull-up in charge and reads unpressed.
- **Common ground is required.** ESP32, both modules, and the button's second leg all share the **−** rail. I2C needs a real common ground, not a shared 3V3.
- **Power sources.** Laptop USB (power and data), a USB power bank (power only; plug into the USB port), or a LiPo through a charger/booster producing a regulated 5 V into the USB port or `5V` pin. The **3V3 rail is an output, not a battery input** — a fresh LiPo is 4.2 V and must never connect directly to `3V3` or the `+` rail. Never feed the `5V` pin and a USB cable at once without checking the board's back-feed protection. A sagging supply shows up as a brownout reset reason.
- **Breadboard notes.** The DevKit is wider than the breadboard centre channel, so use male-to-female jumpers rather than straddling it. Place each 100 nF at its own module, not stretched across the board. Leave the sensor breakouts on their own rows so a fault can be isolated. The three sensor modules draw a few tens of milliamps at most between them (the magnetometer is the smallest load), well within the DevKit's 3V3 regulator.

## New component: GY-271 HMC5883L magnetometer

Purchased module: Shopee listing "GY-271 HMC5883L 3-Axis Compass Magnetometer Sensor Module 3V-5V Three-axis Magnetic Field Sensor". This is **new** relative to the history and has not been wired or tested.

### Electrical facts [DS]

- **Chip:** HMC5883L, a 3-axis magnetometer (Earth's field is roughly 25–65 µT).
- **I2C address:** 7-bit **`0x1E`** (8-bit write `0x3C`, read `0x3D`).
- **Identity:** registers **`0x0A`–`0x0C`** read **`'H'`, `'4'`, `'3'`** ("H43"). Read these first to confirm the chip.
- **Interface:** I2C, fast mode up to **400 kHz**.
- **Data rate:** continuous-measurement data output rate is configurable (the datasheet's ODR settings, up to **75 Hz** in continuous mode); a data-ready bit in status (`0x09`) or the `DRDY` pin signals a new sample. Single-measurement mode is available for on-demand reads.
- **Registers of interest:** config A `0x00`, config B `0x01` (gain), mode `0x02`, data output `0x03`–`0x08` (16-bit, MSB first, in **X, Z, Y** order), status `0x09`.

### Clone caveat [DS] + [OPEN]

Many "GY-271" boards are populated with a **QMC5883L** instead of the HMC5883L. The QMC5883L answers at a **different** 7-bit address, **`0x0D`**, so an I2C scan that finds `0x0D` but not `0x1E` is the quickest tell. Confirm the chip identity on arrival (HMC5883L: `0x0A`–`0x0C` = "H43"; check a QMC5883L's chip-ID register against its own datasheet rather than assuming a value) before writing any driver.

### Module and power [ASSUME] + [OPEN]

- **Pinout:** the common GY-271 carries **`VCC`, `GND`, `SCL`, `SDA`, `DRDY`** (some boards omit `DRDY`). **Verify the purchased board's silkscreen** before wiring.
- **Supply:** the module is listed 3 V–5 V and typically carries an onboard regulator. Feed **`VCC` from the 3V3 rail**. Although the module accepts 5 V, powering at 3V3 keeps the I2C logic levels at 3.3 V, which the ESP32 requires; a 5 V board could drive 5 V onto SDA/SCL, which the ESP32 cannot tolerate. `GND` to the **−** rail.
- **DRDY:** leave unconnected when polling status or reading at a fixed cadence; wire it only if an interrupt-driven read is later wanted.
- **Wiring (add to the recovered connection list):** `VCC` to the 3V3/**+** rail, `GND` to the **−** rail, `SDA` to `D21` (GPIO21), `SCL` to `D22` (GPIO22), `DRDY` unconnected for polling.

### Pull-up audit [CALC] + [OPEN]

Three possible pull-up sets can sit in parallel on each line: the external 4.7 kΩ pair, the GY-521 onboard pair (≈4.7 kΩ each), and whatever the GY-271 carries (value varies by board; commonly around 10 kΩ). Effective resistance per line if all are fitted:

| Sets fitted (per line) | Effective resistance |
|---|---|
| GY-521 onboard only | **4.7 kΩ** |
| GY-521 + external 4.7 kΩ | 4.7 ‖ 4.7 = **2.35 kΩ** |
| GY-521 + external + GY-271 at 4.7 kΩ | 4.7 / 3 = **1.57 kΩ** |
| GY-521 + external + GY-271 at 10 kΩ | 1 / (1/4.7 + 1/4.7 + 1/10) = **1.90 kΩ** |

The GY-271's actual pull-up value is unknown until the board is inspected; the last two rows bracket the common cases.

Design target for 3.3 V at 400 kHz on short breadboard runs is a few kΩ per line (roughly 2–4.7 kΩ). At 3.3 V a 1.5 kΩ pull-up sinks about 2.2 mA when a line is low, under the I2C 3 mA limit but stiffer than needed. **Do not blindly fit all three sets.** Measure the GY-271's onboard pull-ups on arrival and choose which set(s) to fit so the effective resistance stays a few kΩ.

Keep SDA and SCL runs short and route them as a pair where possible; the pull-ups are the only thing keeping the lines from ringing, and adding a third device adds capacitance.

### Bus traffic and rates

The magnetometer adds little traffic: at its 75 Hz maximum ODR, a status read plus a 6-byte data read is a few hundred bytes per second, negligible against a 400 kHz bus also serving the IMU (sampled at 200 Hz in the recovered firmware) and the ToF (50 ms measurement budget). The rate limits are the HMC5883L ODR and the shared-bus arbitration, not bandwidth. Use the data-ready bit (status `0x09`) or the `DRDY` pin to read only fresh samples rather than polling faster than the ODR.

### Decoupling [OPEN]

A 100 nF at the GY-271 `VCC`/`GND` would follow the existing per-module decoupling pattern. Whether the module already carries adequate decoupling is **a decision to make after inspecting the board**; fit one if in doubt, as with the other two modules.

### Placement and calibration [DS] + [ASSUME]

- **Keep the magnetometer away from ferromagnetic parts and current paths:** the USB cable, the button's metal, the LiPo/regulator, the ToF and IMU modules, and especially the headphones' magnets and speakers. Nearby current (including the ESP32 radio's brief spikes) disturbs the field.
- **Hard-iron calibration** (offset) and **soft-iron calibration** (scale/skew) are required for usable heading; the raw output is not a heading.
- The magnetometer supplies an absolute heading reference the MPU6050 alone cannot, addressing the historical "yaw is unobservable" limitation. **Whether and how the firmware fuses it is a firmware decision and is not made here**; on the hardware side the sensor is simply connected to the shared bus.

### Updated I2C summary

Shared bus: **SDA = GPIO21, SCL = GPIO22, 400 kHz**. Address map with the magnetometer added:

| Device | 7-bit address | 8-bit write/read | Identity |
|---|---|---|---|
| MPU6050 | `0x68` | `0xD0`/`0xD1` | `WHO_AM_I` `0x68` |
| VL53L1X | `0x29` | `0x52`/`0x53` | `0xEACC` at `0x010F` |
| HMC5883L (new) | `0x1E` | `0x3C`/`0x3D` | `0x0A`–`0x0C` = "H43" |

No address conflict among `0x68`, `0x29`, and `0x1E`. If the module turns out to be a QMC5883L at `0x0D`, it still does not conflict with the other three.

## Open items / verification checks

- [ ] Scan the bus on arrival and confirm the magnetometer answers at `0x1E` (HMC5883L) and not `0x0D` (QMC5883L); read `0x0A`–`0x0C` and confirm "H43".
- [ ] Inspect the GY-271 board: silkscreen pinout, onboard pull-up values, onboard regulator and decoupling.
- [ ] Decide pull-up population from the measured values (target a few kΩ per line at 3.3 V / 400 kHz); do not fit all three sets by default.
- [ ] Decide whether to fit a third 100 nF at the GY-271.
- [ ] Confirm the module powers cleanly from 3V3 and that SDA/SCL never exceed 3.3 V.
- [ ] Plan magnetometer placement away from ferromagnetic parts, cable, and battery; perform hard/soft-iron calibration.
- [ ] Firmware integration (how magnetometer data reaches the Pi and is fused) is **not** covered here; the hardware only puts it on the shared I2C bus.
- [ ] The pointer board architecture (breadboard modules vs. a carrier PCB) is **not decided here**.

## Recovered vs new vs open

| Item | Status |
|---|---|
| MCU, IMU, ToF, button, passives, wiring, pin map, power cautions | **Recovered [H]** from `1b3d50c` |
| GY-271 electrical facts (address `0x1E`, "H43", 400 kHz, ODR ≤ 75 Hz) | **New [DS]** |
| QMC5883L clone risk, pull-up stacking, decoupling, placement | **New, partly [OPEN]/[ASSUME]** |
| Module pinout, pull-up values, chip identity on the physical board | **Open** |
| Firmware/software integration of the magnetometer | **Out of scope here** |
