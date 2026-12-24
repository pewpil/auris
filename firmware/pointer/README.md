# Pointer firmware

Firmware for the Auris pointer ESP32 sensor node.

**Status: provisional, host-tested and compiled for the target board; never
flashed or verified on physical pointer hardware.** No hardware run, waveform,
serial timing, sensor measurement, or stack/memory observation has been made.
The only numbers below are from host formatting tests and the Arduino CLI
compiler. Hardware bring-up checks remain open (listed at the end).

## Hardware

| Item | Detail |
| --- | --- |
| Board | 30-pin ESP32 DevKit V1 (the architecture does not pin the module or variant), CP2102-class onboard USB-to-UART bridge; Arduino FQBN `esp32:esp32:esp32doit-devkit-v1`, `esp32:esp32` 3.3.12 |
| USB | Onboard USB-to-UART bridge (serial only, no native USB data); **460800 8N1**; direct USB cable to the Raspberry Pi 5 host. No Wi-Fi/ESP-NOW/network code. |
| IMU | GY-521 **MPU6050** at I²C `0x68` (`AD0` grounded), ±4 g, ±500 deg/s, DLPF ~94 Hz, 200 Hz `SMPLRT_DIV=4` |
| ToF | CJMCU-531 **VL53L1X** at I²C `0x29` (some boards are mislabeled VL53L0X), model id `0xEACC` at 16-bit register index `0x010F`; Pololu `VL53L1X` library **1.3.1** |
| Magnetometer | GY-271 **HMC5883L** at I²C `0x1E`, identity `'H','4','3'` (`0x0A`–`0x0C`), 75 Hz continuous, ±1.3 Ga gain 1 |
| Shared I²C | SDA = GPIO21, SCL = GPIO22, 400 kHz; all sensors powered from the board's 3V3 rail with common ground |
| ToF `XSHUT` | GPIO27, actively driven: 10 ms LOW, release HIGH, wait ≥100 ms before I²C traffic; never floated |
| Button | GPIO18, `INPUT_PULLUP`, idle HIGH, pressed LOW; contact pairs on opposite sides |
| Onboard LED | GPIO2, provisioning/fault blink only; no external wire |
| Software libraries | ESP32 core `Wire`, `Preferences`, `esp_system`; Pololu `VL53L1X` 1.3.1 |

Pin-map authority is the 30-pin silkscreen. Physical layout, antenna end left
and USB end right looking at the component side: top row `D23, D22(SCL), TX0,
RX0, D21(SDA), D19, D18, D5, GPIO17, GPIO16, D4, D2, D15, GND, 3V3`; bottom
row `EN, GPIO36/VP, GPIO39/VN, D34, D35, D32, D33, D25, D26, D27, D14, D12,
D13, GND, VIN`. Thus SDA is top-row `D21` between `RX0` and `D19`, SCL is
top-row `D22` between `D23` and `TX0`, button is top-row `D18` between `D19`
and `D5`, LED is top-row `D2` between `D4` and `D15`, and XSHUT is bottom-row
`D27` between `D26` and `D14`. Never use `VIN`/5 V as a ground; feed sensors
from 3V3.

The GY-271 footprint is shared with QMC5883L clones that answer at `0x0D`.
Firmware never treats `0x0D` as an HMC5883L: it verifies `'H43'` at `0x1E` and
only probes `0x0D` at boot to log a diagnostic hint when the HMC identity is
missing.

## Serial protocol

USB serial is **460800 8N1**, one LF-terminated line per message; command input
accepts CR and/or LF. Boot/log/header/status lines begin with `#`; telemetry
lines begin with `P1,`. There is no separate 25 Hz monitor table.

### Header (`#`) and boot lines

At boot the firmware prints the banner, build timestamp, serial format, reset
reason, boot counter/NVS/calibration state (`boot`, `nvs`, `cal`,
`boot_persisted`), pin map, and each sensor's identity and configuration
result. Every line begins with `#`. It never waits for a serial host. The
commented header is printed at boot and repeated every 5 s:

```text
#P1,seq,t_us,boot,btn,qw,qx,qy,qz,roll_deg,pitch_deg,yaw_deg,gx_dps,gy_dps,gz_dps,ax_g,ay_g,az_g,temp_C,mx_g,my_g,mz_g,range_mm,range_status,range_age_ms,flags,reset
```

### Telemetry (`P1,`) — nominally 100 Hz while held

```text
P1,seq,t_us,boot,btn,qw,qx,qy,qz,roll_deg,pitch_deg,yaw_deg,gx_dps,gy_dps,gz_dps,ax_g,ay_g,az_g,temp_C,mx_g,my_g,mz_g,range_mm,range_status,range_age_ms,flags,reset
```

| Field | Type / format | Units / meaning |
| --- | --- | --- |
| `seq` | uint32 decimal, starts at 0 | Increments once per emitted `P1` line (mod 2^32) |
| `t_us` | uint64 decimal | Emission time, monotonic microseconds since boot, `micros()` extended across 32-bit wrap |
| `boot` | uint32 decimal | NVS boot counter, incremented once at boot |
| `btn` | 0 or 1 | 1 while the button is held; 0 on the single final release line |
| `qw,qx,qy,qz` | float, 4 decimals | Body-to-world quaternion (old convention); zeros before the first valid IMU sample |
| `roll_deg,pitch_deg,yaw_deg` | float, 2 decimals | Intrinsic ZYX Euler angles in degrees |
| `gx_dps,gy_dps,gz_dps` | float, 2 decimals | Calibrated body angular rate (gyro bias subtracted), deg/s |
| `ax_g,ay_g,az_g` | float, 2 decimals | Calibrated acceleration (accel offset subtracted), g |
| `temp_C` | float, 2 decimals | MPU6050 die temperature, degC |
| `mx_g,my_g,mz_g` | float, 6 decimals | HMC5883L physical X, Y, Z in gauss (raw scaled, no offsets), remapped from register X/Z/Y order |
| `range_mm` | int | Last ToF range in millimetres in the current press window; `-1` when none |
| `range_status` | integer 0–255 | VL53L1X driver range status; `255` when no live range |
| `range_age_ms` | int | Age of the live range in ms; `-1` when none |
| `flags` | `0x%02X` | Bit field below; bits 4–7 reserved and always 0 |
| `reset` | integer decimal | Numeric `esp_reset_reason()` captured once at boot |

### Flags

| Bit | Mask | Name | Set when |
| --- | --- | --- | --- |
| 0 | `0x01` | `calibrated` | NVS/RAM calibration holds valid accel/gyro offsets |
| 1 | `0x02` | `imu_ok` | MPU6050 identity/config verified and the last burst was valid and non-zero |
| 2 | `0x04` | `tof_ok` | A live range was measured in the current press window and its age is ≤ 600 ms |
| 3 | `0x08` | `mag_ok` | HMC5883L `'H43'` identity + configuration verified and last read valid |
| 4–7 | `0xF0` | reserved | Always 0 (masked in formatting) |

### Range, button gating, and ToF behavior

- The button gates the beam and the stream. A 15 ms-debounced press starts
  continuous ranging (`startContinuous(50 ms)`) only while held, and starts
  emitting `P1` lines on the 10 ms telemetry grid (first line may precede any
  range measurement). A debounced release aborts continuous ranging
  (`stopContinuous()`), keeps the sensor configured/addressable, and emits one
  final `btn=0` line with the current/last values, then stops sending.
- On every new press the live range is reset to the sentinel `-1,255,-1`; no
  previous press's range is presented as fresh. The first fresh measurement
  can only arrive after ranging starts; the expected first-measurement delay is
  on the order of the 50 ms timing budget plus polling/I²C latency (host
  estimate only, **not measured**). Until then the line is sent with the range
  sentinel and `tof_ok` clear.
- Pololu `VL53L1X` 1.3.1 `startContinuous()` writes the inter-measurement
  period, clears the range interrupt (`SYSTEM__INTERRUPT_CLEAR=0x01`), and
  starts timed ranging; `stopContinuous()` writes the abort command and
  restores VHV/phasecal state. The wrapper polls `dataReady()` only while
  pressed/ranging, checks the library's `last_status`, calls `read(false)`
  without blocking, and records `ranging_data.range_status`. Immediately after
  `startContinuous()`, if `dataReady()` is already set, that result is read and
  discarded so a pre-press ready flag is never accepted as fresh. The repeated
  start/stop sequence without a driver re-init is a library-code reading and an
  assumption until verified on hardware.
- If a pressed press window goes more than 600 ms with no fresh measurement,
  the live range is invalidated and a rate-limited (at most once per 1000 ms)
  reinit/recovery is attempted through the same XSHUT reset + init path.
  Reinit and failure counters appear in `@STATUS`. XSHUT is never reset on a
  normal press/release cycle.
- A range measured in the press window remains in the final release line; the
  next press resets it to sentinel. If the sensor never produced a live range
  in a window, all lines in that window (including release) carry `-1,255,-1`.

### Missing / stale sensor behavior

- Before the first valid sample, numerical readings are zero and the range
  fields are the `-1,255,-1` sentinel; orientation fields are zero in `P1`
  until the first valid IMU sample even though the filter's internal seed is
  identity. Missing sensors never fabricate valid data.
- Once a sensor has produced valid values, later failed reads retain the last
  values/status and clear the relevant `ok` flag. IMU all-zero bursts are
  rejected as the MPU6050 reset/sleep signature: they clear `imu_ok` and do not
  update values. 20 consecutive all-zero bursts trigger a rate-limited (≤ once
  per 1000 ms) reconfiguration, counted as recovery attempts/successes.
- Boot log lines record each initial sensor result. Missing or unconfigured
  sensors are retried at most once per 1000 ms from the loop (the ToF retry
  includes its XSHUT reset and init); recovery success is logged.
- `@STATUS` reports identity, configuration, sample counts, read/write/config
  errors, recovery counters, range/age, sequence, flags, skipped ticks, and
  press/release counts.

### Orientation fusion and magnetometer

- The pointer fuses its own attitude onboard at 200 Hz with the Mahony
  gyro+accel filter (`src/fusion.cpp`, old convention): body-to-world
  quaternion and intrinsic ZYX Euler angles. Accel/gyro calibration offsets are
  subtracted before fusion; the accelerometer pulls roll/pitch while gyro
  integrates yaw. Yaw is **gyro-integrated and unanchored** by any absolute
  heading; it drifts with gyro bias/scale error.
- The magnetometer is **not fused onboard** in this pass. Raw scaled
  `mx_g,my_g,mz_g` in gauss stream for host-side hard/soft-iron calibration and
  yaw re-anchoring. A common-world heading (or drift correction) needs host
  magnetometer calibration; the firmware sends no magnetometer-derived
  orientation.

### Console commands

Commands are collected non-blockingly into a 63-character fixed buffer from
`Serial.available()`. CR and/or LF terminate a line. Overlong lines are
discarded with `# error: command too long`. Commands are case-insensitive and
must include the leading `@`; unknown lines print `# unknown command: ...`.
Each loop pass drains at most 64 console bytes (`CONSOLE_DRAIN_MAX_BYTES`);
remaining input is processed on subsequent passes so continuous serial input
cannot starve the 5/10 ms scheduler (a command may therefore complete a few
loop passes after its bytes arrive).

- `@CAL` — samples 400 IMU bursts with a 5 ms delay between samples while the
  pointer is flat, sensor +Z up, and still (blocks roughly 2 s plus I²C time).
  Rejects if gyro peak-to-peak exceeds 8 deg/s or accel peak-to-peak exceeds
  0.35 g. On success stores `accelOffsetG = mean - (0,0,1)` and
  `gyroBiasDps = mean` in NVS namespace `auris` (keys `ax`,`ay`,`az`,
  `gx`,`gy`,`gz`, then `cal`), writing and reading back every offset before
  the `cal` flag is written and verified; boot applies stored offsets only
  when `cal` is true. A write/readback failure clears/invalidates the
  persisted `cal` flag and logs that the calibration is RAM-only/unpersisted.
  On success it marks calibration valid and re-seeds fusion from the
  corrected mean.
- `@STATUS` — prints `#status ...`, `#cal ...`, `#imu ...`, `#mag ...`,
  `#tof ...`, and `#sched ...` lines covering boot/reset/cal/IMU/mag/ToF state
  (including `boot_persisted`), calibration values, sensor/read/write/config
  errors, skipped ticks, press/release counts, range/age, `seq`, current
  flags, and `t_us`.
- `@DEFAULTS` — clears all keys in NVS namespace `auris` (calibration and boot
  counter), clears the active calibration, and drops cached sensor state:
  cached accel/gyro/temp and magnetometer values are zeroed, `imu_ok`,
  `hasImuSample`, `mag_ok`, and `hasMagSample` are cleared, and the fusion
  filter/seed is reset so the next valid IMU sample re-seeds it from scratch.
  Runtime counters (sample, press and release totals) remain cumulative.
- `@REBOOT` — prints `# rebooting`, flushes serial, and calls `ESP.restart()`.
- The boot counter increments once per boot from NVS key `boot` (starting at 1
  on a fresh namespace). The write is checked and read back (retried once on
  failure); if NVS is unavailable or persistence still fails, the computed id
  is used for this boot, `boot_persisted=0` is reported in the boot line and
  `@STATUS`, and a boot warning is logged, so the id may repeat after reset.
  `@DEFAULTS` clears the stored boot key and reports `boot_persisted=0` until
  the next boot.

### Fixed-clock behavior and blocking paths

- One 5 ms grid (200 Hz) services MPU6050 burst, HMC5883L status RDY poll plus
  burst when ready, and ToF `dataReady()`/liveness check while held. One 10 ms
  grid (100 Hz) emits `P1` telemetry while held; the grids are phase-coherent
  and at coincident deadlines the sensor tick runs before emission.
- `micros()` is 32-bit and wraps; deadlines use wrap-safe differences and
  `t_us` extends it to monotonic 64-bit microseconds. Late loops drop missed
  deadlines instead of catching up; skipped sensor/telemetry ticks are counted
  and shown in `@STATUS`.
- No dynamic allocation or `String` is used in the loop; telemetry, status,
  log, and console output use fixed `char` buffers (`kPointerLineMax`,
  `STATUS_LINE_MAX`, `LOG_LINE_MAX`, `CONSOLE_LINE_MAX`) and `vsnprintf`/
  `snprintf`/`Serial.write`.
- Intentionally blocking paths, all counted through skipped scheduler ticks on
  resume: boot MPU6050 reset/wake delays (100 ms after device reset + 100 ms
  wake/PLL settle, boot only; reconfiguration/retry passes no reset delay), ToF
  XSHUT reset (10 ms LOW + ≥100 ms settle) plus library init/config (boot,
  rate-limited retry, or stale recovery), `@CAL` (~2 s sample window), and NVS
  writes during calibration/commands. No command waits for a serial host.
  Console input is drained in bounded 64-byte chunks per loop pass so a
  continuous serial stream cannot starve the sensor/telemetry grids.

### Throughput estimate (host-calculated, not hardware-measured)

The host test formats the worst-case field widths: 217 characters + LF = 218
bytes per line at 100 Hz = 21,800 B/s. A 460800 8N1 link carries 46,080 B/s
(10 bits/byte), so the worst-case stream is about 47.3% of link capacity. A
representative line is 159 characters (about 34.7% at 100 Hz). These are
formatting calculations from the host test, not observed serial timings.

## Source layout

- `pointer_sensor_node/pointer_sensor_node.ino` — Arduino entry points,
  fixed-clock scheduler, console, telemetry state machine.
- `pointer_sensor_node/src/config.h` — build constants (pins, addresses,
  timing, register values, flags, buffer sizes).
- `pointer_sensor_node/src/clock.{h,cpp}` — pure 32-bit-to-64-bit `micros()`
  extension and wrap-safe deadline helpers.
- `pointer_sensor_node/src/scaling.{h,cpp}` — pure raw burst decoding and
  physical scaling for MPU6050 and HMC5883L.
- `pointer_sensor_node/src/fusion.{h,cpp}` — pure Mahony filter, quaternion and
  intrinsic ZYX Euler helpers, accel offset calculation.
- `pointer_sensor_node/src/gate.{h,cpp}` — pure 15 ms button debounce and
  stream-gating/final-release state machine.
- `pointer_sensor_node/src/packet.{h,cpp}` — pure `P1` packet/header, flags,
  and fixed-buffer formatting.
- `pointer_sensor_node/src/mpu6050.{h,cpp}` — MPU6050 `Wire` driver.
- `pointer_sensor_node/src/hmc5883l.{h,cpp}` — HMC5883L `Wire` driver and
  QMC5883L address probe.
- `pointer_sensor_node/src/tof.{h,cpp}` — button-gated VL53L1X wrapper over
  Pololu `VL53L1X` 1.3.1.
- `pointer_sensor_node/src/store.{h,cpp}` — NVS-backed calibration and boot
  counter.
- `pointer_sensor_node/sketch.yaml` — Arduino CLI profile
  `pointer-sensor-node` pinned to `esp32:esp32 (3.3.12)` and `VL53L1X (1.3.1)`.
- `pointer_sensor_node/build.sh` — builds into `dist/` (gitignored).
- `pointer_sensor_node/test/test_pointer.cpp` — host unit tests for the pure
  modules (scaling, magnetometer remapping, fusion/Euler/Mahony, calibration
  offset, clock wrap, deadline skipping, button debounce/gating, packet
  format/flags/sentinels, line length/throughput).

## Build and test

Run from `firmware/pointer/pointer_sensor_node/`. Commands below put build
output under the session temporary directory; `./build.sh` writes to the
gitignored `dist/`. Do not commit build outputs.

```sh
# Compile via the sketch.yaml profile (pins esp32:esp32 3.3.12 and VL53L1X 1.3.1)
arduino-cli compile --profile pointer-sensor-node \
  --output-dir "${TMPDIR:-/tmp}/opencode/pointer-fw/compile-dist" .

# Or compile with the explicit FQBN
arduino-cli compile --fqbn esp32:esp32:esp32doit-devkit-v1 \
  --output-dir "${TMPDIR:-/tmp}/opencode/pointer-fw/compile-fqbn" .

# Build script (dist/ is gitignored)
./build.sh

# Host unit tests (no Arduino/ESP32 headers needed)
mkdir -p "${TMPDIR:-/tmp}/opencode/pointer-fw"
g++ -std=c++17 -Wall -Wextra -O2 \
  test/test_pointer.cpp src/scaling.cpp src/fusion.cpp src/packet.cpp \
  src/clock.cpp src/gate.cpp \
  -o "${TMPDIR:-/tmp}/opencode/pointer-fw/test_pointer"
"${TMPDIR:-/tmp}/opencode/pointer-fw/test_pointer"
```

Host test result at this revision: **160 checks, 0 failures** (printed by the
command above). Compiler result at this revision (Arduino CLI 1.5.1): profile
compile uses 329,268 bytes of program storage (25% of 1,310,720 bytes) and
25,212 bytes of global variables (7% of 327,680 bytes, leaving 302,468 bytes
for local variables); explicit FQBN compile reports 329,236 bytes and 25,212
bytes. These are build-size numbers, not runtime stack or timing measurements.

Flashing from the Raspberry Pi over USB (not run for this task; verify port
and permissions on the host):

```sh
arduino-cli upload --profile pointer-sensor-node --port /dev/ttyUSB0
```

The pointer is a direct USB device of the Pi; the same USB cable carries its
`P1` stream, console, and flashing path.

## Open hardware verification status

Nothing below has been verified on physical pointer hardware yet:

- Delivered GY-271 chip identity: confirm `'H43'` at `0x1E` (or detect a
  QMC5883L ACK at `0x0D` via boot log/`@STATUS`).
- Pull-up audit: R1/R2 footprints are DNP by default; measure GY-521 and
  GY-271 onboard pull-ups and confirm signal integrity/rise times at 400 kHz
  with all three sensors sharing GPIO21/GPIO22. GY-521 `AD0` must be grounded
  (`0x68`).
- 3V3 supply and common ground for all four modules, C1–C4 decoupling fitting
  and polarity, CJMCU-531 fed from 3V3 only, and `VIN`/5 V never used as
  ground.
- XSHUT GPIO27 connection and drive strength: confirm the 10 ms LOW + ≥100 ms
  settle reset works, the line stays driven HIGH during running, and a missing
  or marginal XSHUT connection does not take down the shared bus (no floating
  XSHUT).
- Button contact-pair wiring (opposite sides), idle HIGH/pressed LOW behavior,
  and the 15 ms debounce in use.
- USB-UART bridge enumeration and **460800 8N1** transfer from the Pi, auto
  reset/bootloader entry during `arduino-cli upload` (no manual BOOT/EN
  sequence assumed), and actual serial throughput/latency at 100 Hz.
- VL53L1X repeated `startContinuous`/`stopContinuous` cycles without re-init,
  first-measurement delay after press, no stale `dataReady` acceptance, stale
  >600 ms recovery/reinit behavior, and range accuracy/field-of-view in the
  handheld orientation.
- MPU6050 configuration readback, the 100 ms boot reset and 100 ms wake/PLL
  settle delays, 200 Hz sample cadence, actual all-zero recovery/reconfiguration
  path, calibration (`@CAL`) offsets and spread rejection, and fusion
  drift/yaw stability on the physical part.
- HMC5883L identity `'H43'`, Config A/B/Mode (register `0x02`) readback
  reliability on the GY-271 (firmware verifies all three; the Mode readback is
  based on the HMC5883L register map and remains unverified on hardware), 75 Hz
  sampling, register-order scaling, magnetometer placement away from
  magnets/current paths, and host-side hard/soft-iron calibration.
- NVS persistence behavior: `@CAL` offset/flag write order and readback, the
  invalidated-flag fallback after a failed save, boot-counter write/readback
  and the `boot_persisted=0` repeat-id fallback, and `@DEFAULTS` clearing and
  cache reset.
- On-target timing/jitter, actual skipped-tick counts, stack/heap headroom, and
  brownout/restart behavior; compile sizes and host tests are not hardware
  timing evidence.
- LED fault-blink behavior during provisioning and fault conditions.
