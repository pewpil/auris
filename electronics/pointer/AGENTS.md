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
| Passives | **2 × 4.7 kΩ**, **2 × 100 nF ceramic**; optional **100 µF, 50 V electrolytic** | I²C pull-ups and decoupling. Review pull-ups with the GY-271 fitted; consider a third 100 nF at its module. |
| Common | Half-size breadboard, jumper wires, USB **data** cable | Breadboard build from the recovered bench harness. |
| No laser diode | The "beam" is the VL53L1X invisible IR beam | There is no separate laser output pin. |

Do not carry forward the old **38-pin NodeMCU-32S** ESP-NOW bridge: in the current architecture the pointer connects directly to the Raspberry Pi 5 by USB, and both the USB link and the ESP32 module or variant are not pinned.

## Pins and bus (30-pin DevKit V1)

| Signal | Pin | Note |
| --- | --- | --- |
| I²C SDA | `D21` (GPIO21), bottom row | Shared by MPU6050, VL53L1X, and GY-271 |
| I²C SCL | `D22` (GPIO22), bottom row | Shared at 400 kHz |
| ToF `XSHUT` | `D27` (GPIO27), top row | Actively driven; never floated. Hold LOW 10 ms, release HIGH, wait ≥100 ms before I²C traffic. |
| Button | `D18` (GPIO18), bottom row | `INPUT_PULLUP`; pressed reads LOW |
| Onboard LED | `D2` (GPIO2), bottom row | No external wire |
| Power | `3V3` bottom row next to `GND` | Feeds all sensor modules; use the bottom-row `GND` next to `3V3`, never `VIN`/5V as ground |

I²C addresses: MPU6050 `0x68` (`AD0` grounded), VL53L1X `0x29`, HMC5883L `0x1E` — no address conflict if the module really carries an HMC5883L.

## Working rules

- Hardware work is owned by `embedded-hardware` and uses the KiCad and PCB skills assigned to that role; firmware is owned by `embedded-firmware`.
- Both boards are ESP32s; neither is a Linux-class computer. Tracking, fusion, and binaural rendering stay on the Pi; the pointer keeps sampling on a fixed clock and presents its measurements over USB.
- The pointer is flashed from the Pi over its USB link because the system codebase lives on the Pi.
- Record the actual module variant, pull-up population, and measured behavior as observations; do not present breadboard behavior as verified hardware evidence without the repository's verification process.
