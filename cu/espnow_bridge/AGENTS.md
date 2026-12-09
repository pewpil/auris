# ESP-NOW bridge — AGENTS.md

Standing instructions for `cu/espnow_bridge/`. Read with [`../AGENTS.md`](../AGENTS.md) for the compute unit and [`../../AGENTS.md`](../../AGENTS.md) for the repository-wide sections.

> **Scope:** [§2](../../AGENTS.md) on documenting every function, [§3](../../AGENTS.md) on never committing, [§5](../../AGENTS.md) on unwrapped prose, and [§6](../../AGENTS.md) on side notes apply here unchanged. This directory is ESP32 firmware, but it is part of the compute unit rather than the pointer, which is why it does not live under `pointer/firmware/`.

## What this board is, and what it is not

This is a **spare ESP32 attached to the compute unit**. It does two jobs:

1. It is the compute unit's **ESP-NOW radio interface**: it receives the pointer's packets and forwards each payload verbatim onto USB serial.
2. It is the **head IMU's I2C adapter**: it reads the head-mounted MPU6050 and emits one `H1` line per sample on the same serial stream.

It is **not the pointer**. Both are the same chip model, so the MAC address below is the only reliable way to tell them apart — never identify either board by its appearance or its port name.

| | |
|---|---|
| Role | Compute-unit side of the ESP-NOW link, plus the head-IMU serial adapter |
| Chip | ESP32-D0WD-V3, revision v3.1, dual core + LP core, 240 MHz |
| MAC (station) | **`28:05:A5:E2:F2:78`** |
| Flash | 4 MB (manufacturer `0x68`, device `0x4016`) |
| Crystal | 40 MHz |
| USB bridge | CP2102 (`10c4:ea60`), appears as `/dev/ttyUSB0` |
| ESP-NOW channel | 1 |
| USB serial rate | **460800** baud |
| Head IMU | MPU6050 at `0x68`, SDA=GPIO21, SCL=GPIO22 |

The MAC is confirmed two independent ways: `esptool` reads it from eFuse, and the sketch prints it at boot. They agree, which matters because reading the MAC before the Wi-Fi driver is initialised returns an unset value that looks plausible and is wrong — see the note in `setup()`. The pointer's MAC is `B0:CB:D8:CF:70:1C`; the two boards were reassigned on 31 Oct 2026, so use the MAC rather than the board appearance.

## Why the link looks like this

The pointer and the compute unit must be the only two devices involved, and nothing in their link may depend on a third party such as a router or access point. Wi-Fi UDP fails that: a broadcast arrives only by way of an access point, and the link breaks outright when the access point applies client isolation.

ESP-NOW is a direct peer-to-peer radio link with no access point, no router, no DHCP and no IP addressing. The Raspberry Pi's own radio cannot speak it, which is why this board exists. The resulting path is:

```
pointer ESP32  --ESP-NOW-->  this board  --USB serial-->  Raspberry Pi
head MPU6050   --I2C------->  this board
```

Neither board joins a network. This one is put into station mode only because ESP-NOW requires the Wi-Fi driver to be started; no SSID is configured and `WiFi.disconnect()` is called deliberately, so association never happens. Both ends are pinned to the same channel because a peer-to-peer link has no access point to impose one, and a channel mismatch receives nothing while looking perfectly healthy otherwise.

The pointer payload is forwarded verbatim. This board parses nothing belonging to the pointer: it is a pipe, and every interpretation belongs to the compute unit.

## The head IMU

The head IMU is on this board rather than the Pi's 40-pin header because the bridge is already part of the compute unit, its I2C pins are free, and it avoids enabling the Pi's I2C bus and installing `smbus2`. The fitted unit reports `WHO_AM_I=0x74`; it is an MPU6500/925x-family part, not a genuine MPU6050, but the accel/gyro register map is compatible and the driver configures it successfully. The Pi keeps the mounting map and the Mahony fusion; this board only reads registers and measures the still offsets.

| GY-521 pin | Bridge pin | Note |
|---|---|---|
| `VCC` | `3V3` (`r1 #19`) | The bridge is USB-powered from the Pi; the sensor draws a few milliamps. |
| `GND` | `GND` (`r1 #2`, `r2 #48`, or `r2 #42`) | Common ground. |
| `SDA` | `p21` / **GPIO21** (`r2 #47`) | I2C data. |
| `SCL` | `p22` / **GPIO22** (`r2 #44`) | I2C clock. |
| `AD0` | `GND` | Selects `0x68`; floating gives `0x69`, which the driver does not probe. |
| `INT`, `XDA`, `XCL` | nothing | Unused. |

Do not use the flash pins (`GPIO6`–`GPIO11`, labelled `clk`, `sdd`, `sd1`, `sd2`, `sd3`, `cmd`).

The driver configures ±2 g, ±250 deg/s, a 44 Hz DLPF and a 200 Hz internal sample rate, then samples at 100 Hz. `PWR_MGMT_1 = 0x01` clears sleep and selects the X-gyro PLL; if the probe burst is still all zero, the driver retries with `PWR_MGMT_1 = 0x00` (the internal 8 MHz oscillator), which some clones need. At boot it averages a two-second still window: the gyro mean is the bias, and the accelerometer mean minus `(0, 0, 1) g` is the offset, assuming the sensor is Z-up. The spread is printed and the calibration is retried up to three times if the window moved. A missing or unconfigured sensor is reported as `# head absent` and the bridge continues to relay the pointer. An all-zero burst after that is the signature of a part that reset into sleep: the bridge counts them and, after 20 (200 ms), rewrites the configuration and prints `# head reconfigured after zero bursts`. The status line exposes `zero` and `reconfig` counters so a part that will not stay awake is visible.

The `H1` line is:

```
H1,seq,t_us,boot,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,flags
```

The values are in the sensor's own axes and bias-corrected. `flags` bit 0 means the still calibration was accepted, bit 1 means the sample is fresh. `boot` is a random identity from `esp_random()`; the compute unit resets its filter when it changes. `t_us` is the bridge's 32-bit microsecond counter; the compute unit times the fusion from its own receive clock and uses this only for ordering.

## Serialising the two streams

Both the pointer's `P1` rows and the head's `H1` rows are written by `loop()`. The ESP-NOW receive callback does **not** touch `Serial`: it copies the payload into a FreeRTOS queue, and `loop()` drains that queue and writes each row, then writes the head row. This matters because the callback and the head service would otherwise interleave bytes mid-line. The queue is eight payloads deep, and a full queue increments a `dropped` counter rather than blocking the radio callback.

At 100 Hz each, `P1` (~132 B) plus `H1` (~80 B) is about 212 kbit/s, roughly 46% of the 460800 line. The serial TX buffer is 2 kB so a slow USB host does not stall the loop.

## Operating it

The board needs no configuration. Flash it once, plug it into the compute unit, and it relays the pointer and reports the head.

```bash
arduino-cli compile --profile espnow-bridge
arduino-cli upload  --profile espnow-bridge --port /dev/ttyUSB0
```

On the compute unit, `pointer_link` reads it as an ordinary serial device:

```bash
python -m pointer_link --serial-port /dev/ttyUSB0 --baud 460800
```

Lines beginning with `#` are diagnostics, not samples: the boot banner, the head calibration result, and a five-second status line carrying packet counts, drops, RSSI and the head state. The readers skip them; `audition` prints the ones containing `head` so the calibration result is visible.

## What is true now

The head-IMU service, the serial queue and the ESP-NOW relay compile together at **909,612 bytes of program storage (69%)** and **47,232 bytes of static RAM (14%)**. The pointer-side ESP-NOW transmitter is also compiled.

The bridge has been flashed with this image and the head path has been exercised on hardware: the multi-pair scan found the fitted unit at `0x68` with `WHO_AM_I=0x74`, calibration was valid, and the head monitor read 301 `H1` rows in 3.1 s with 0 skipped. The pointer firmware has not been uploaded because the pointer is not connected to the build machine.
