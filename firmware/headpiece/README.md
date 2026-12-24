# Headpiece firmware

Firmware for the Auris headpiece ESP32 sensor node.

**Status: provisional, host-tested and compiles for the target board; not yet
flashed or verified on physical headpiece hardware.** No hardware run,
waveform, timing, or sensor measurement has been observed for this firmware.
The headpiece IMU and magnetometer are the same parts as the pointer's; the
OV9281 camera is mechanically mounted on the headpiece PCB but is its own
direct USB UVC device to the Raspberry Pi host with no electrical connection to
the ESP32, so this firmware has no camera handling.

## Hardware

| Item | Detail |
| --- | --- |
| Board | 30-pin ESP32 DevKit V1, same board as the pointer; Arduino FQBN `esp32:esp32:esp32doit-devkit-v1`, `esp32:esp32` 3.3.12 |
| USB | Onboard USB-to-UART bridge (UART0), serial only, no native USB data; **460800 8N1** |
| Head IMU | GY-521 **MPU6050** at I²C address `0x68` (AD0 to GND), same part as pointer, 3V3 supply |
| Magnetometer | GY-271 **HMC5883L** at I²C address `0x1E`, same module as pointer, 3V3 supply; identity `'H','4','3'` |
| Shared I²C | SDA = GPIO21, SCL = GPIO22, 400 kHz, both modules shared on the bus |
| Camera | **OV9281** USB UVC module, mounted on the PCB, direct USB cable to the Pi host, not connected to the ESP32; not read, processed, or forwarded by this firmware |
| Software libraries | ESP32 core `Wire` only; no third-party libraries |

Silkscreen labels on the 30-pin board are the pin authority. On the right
row, SDA is GPIO21 (between RX0 and GPIO19) and SCL is GPIO22 (between GPIO23
and TX0); 3V3 and GND are on that row as well. The camera is a separate USB
device for the host; the host has two direct USB connections from the
headpiece (camera UVC and ESP32 UART bridge).

The GY-271 footprint is shared with QMC5883L clones that answer at `0x0D`.
Firmware never treats `0x0D` as an HMC5883L: it verifies the HMC5883L `'H43'`
identity at `0x1E`, and only probes `0x0D` to report a diagnostic hint when
the HMC5883L identity is missing.

## Serial protocol

USB serial is **460800 8N1**, one LF-terminated line per message; command
input accepts CR and/or LF. Boot, status, and diagnostic lines begin with `#`;
machine telemetry lines begin with `H1,`.

### Boot and log lines (`#`)

At boot the firmware prints a banner, reset reason, I²C pins/clock, sensor
identity/configuration results, and any errors. Every line begins with `#`.
The commented column header is printed once at boot and repeated every 5 s:

```text
#H1,seq,t_us,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,mx_g,my_g,mz_g,imu_t_us,mag_t_us,flags,reset
```

### Telemetry (`H1,`) — nominally 100 Hz

```text
H1,seq,t_us,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,mx_g,my_g,mz_g,imu_t_us,mag_t_us,flags,reset
```

| Field | Type / format | Units / meaning |
| --- | --- | --- |
| `seq` | uint32 decimal, starts at 0 | Increments once per emitted `H1` line |
| `t_us` | uint64 decimal | Monotonic emission time since boot, `micros()` extended across 32-bit wrap |
| `ax_g, ay_g, az_g` | float, 4 decimals | MPU6050 raw acceleration scaled by ±4 g (8192 LSB/g), no offsets |
| `gx_dps, gy_dps, gz_dps` | float, 4 decimals | MPU6050 raw angular rate scaled by ±500 deg/s (65.5 LSB/dps), no offsets |
| `temp_C` | float, 2 decimals | MPU6050 die temperature `raw / 340 + 36.53` |
| `mx_g, my_g, mz_g` | float, 6 decimals | HMC5883L physical X, Y, Z in gauss, 12-bit signed / 1090 (±1.3 Ga), no offsets |
| `imu_t_us` | uint64 decimal or `-1` | Last valid IMU sample capture timestamp since boot, or `-1` if none yet |
| `mag_t_us` | uint64 decimal or `-1` | Last valid magnetometer sample capture timestamp since boot, or `-1` if none yet |
| `flags` | integer 0–255 | Bit field below; bits 4–7 are reserved and always 0 |
| `reset` | integer decimal | Numeric `esp_reset_reason()` captured once at boot |

HMC5883L register order is X MSB/LSB, Z MSB/LSB, Y MSB/LSB; the output fields
are remapped to physical `mx_g, my_g, mz_g` (`x, y, z`), not register order.
The 12-bit signed conversion masks bits 11..0 and sign-extends bit 11.

### Flags

| Bit | Mask | Name | Set when |
| --- | --- | --- | --- |
| 0 | `0x01` | `imu_ok` | WHO_AM_I == `0x68`, configuration verified, and the last burst was valid and non-zero |
| 1 | `0x02` | `mag_ok` | HMC5883L identity `'H43'` verified and the last read was valid |
| 2 | `0x04` | `imu_fresh` | IMU sample age <= 20 ms |
| 3 | `0x08` | `mag_fresh` | Magnetometer sample age <= 100 ms |
| 4–7 | `0xF0` | reserved | Always 0 |

### Missing / stale sensor behavior

- A missing or uninitialized sensor prints zero values (`0.0000` for
  accel/gyro, `0.00` for temperature, `0.000000` for magnetometer), timestamp
  `-1`, and cleared flags. It never presents fabricated zeros as valid data.
- All-zero MPU6050 bursts are rejected as the reset/sleep signature: they do
  not update the timestamp or values, clear `imu_ok`, and count toward the
  all-zero recovery threshold.
- Once a sensor has produced a valid sample, its last valid values and
  timestamp are retained across later failed reads. The ok bit clears on a
  failed/invalid read, and the freshness bit clears once the sample age
  exceeds the threshold.
- No calibration offsets, hard/soft-iron correction, axis remapping, or
  fusion are applied on the ESP32; the host owns those.

### Console commands

Commands are collected non-blockingly into a 63-character fixed buffer from
`Serial.available()`; unknown commands are ignored. Overlong lines are
discarded with an error line.

- `@STATUS` — prints one `#status ...` line with reset reason, I²C pins and
  clock, serial baud, sensor addresses/identity bytes/configuration results,
  sample counters, I²C read/write/config error counters, MPU6050 recovery
  counters, QMC probe result, packet `seq`, current `flags`, timestamps,
  missed tick counters, and current `t_us`.
- `@REBOOT` — prints `# rebooting`, flushes serial, and calls `ESP.restart()`.

## Fixed-clock behavior

- I²C is started with `Wire.begin(21, 22)` and `Wire.setClock(400000)`.
- **MPU6050:** WHO_AM_I at `0x68` must read `0x68`. Boot writes
  `PWR_MGMT_1 = 0x80` (reset), waits 10 ms, writes `PWR_MGMT_1 = 0x01`, waits
  10 ms, then writes and reads back `CONFIG = 0x02` (DLPF ~94 Hz),
  `SMPLRT_DIV = 4` (200 Hz), `GYRO_CONFIG = 0x08` (±500 deg/s), and
  `ACCEL_CONFIG = 0x08` (±4 g). The reset and delays are boot-only. A 14-byte
  burst from `0x3B` is read on the 5 ms tick. 20 consecutive all-zero bursts
  trigger a rate-limited reconfiguration (at most once per 1000 ms), counted as
  recovery attempts/successes.
- **HMC5883L:** identity registers `0x0A`–`0x0C` must read `'H','4','3'`. On
  success, `Config A = 0x18` (1 sample, 75 Hz, normal), `Config B = 0x20`
  (±1.3 Ga, gain 1), `Mode = 0x00` (continuous) are written and Config A/B are
  read back. On each 5 ms tick status `0x09` is read; when bit 0 (RDY) is set,
  the 6-byte burst at `0x03`–`0x08` is read and timestamped.
- Missing or unconfigured sensors are retried at most once per 1000 ms; the
  boot log records the initial failure and later logs record successful
  recovery. Retries do not block the loop.
- Sampling runs on a 5 ms grid (200 Hz) and telemetry on a 10 ms grid
  (100 Hz), phase-coherent from the same base time; at coincident deadlines
  the sensor tick runs before the telemetry emission.
- `micros()` is 32-bit and wraps; deadlines use wrap-safe unsigned/signed
  differences, and timestamps/`t_us` extend it to monotonic 64-bit
  microseconds since boot. If a tick is missed, skipped deadlines are dropped
  on the original grid rather than caught up in a flush loop; skipped counts
  appear in `@STATUS`.
- No dynamic allocation or `String` is used in the loop; formatting uses fixed
  `char` buffers.

### Throughput estimate (host-calculated, not hardware-measured)

The host test formats the worst-case field values: 174 characters + LF per
line at 100 Hz = 17,500 B/s. A 460800 8N1 link carries 46,080 B/s, so the
telemetry stream uses about 38% of link capacity. A representative line is 126
characters (about 27.6% at 100 Hz). These are formatting calculations from the
host tests, not observed serial timings.

## Source layout

- `headpiece_sensor_node/headpiece_sensor_node.ino` — Arduino entry points,
  scheduler, console, telemetry state machine.
- `headpiece_sensor_node/src/config.h` — build constants (pins, addresses,
  register values, timing, flags, buffer sizes).
- `headpiece_sensor_node/src/clock.{h,cpp}` — pure 32-bit-to-64-bit
  `micros()` extension and wrap-safe deadline helpers.
- `headpiece_sensor_node/src/scaling.{h,cpp}` — pure raw burst decoding and
  physical scaling for MPU6050 and HMC5883L.
- `headpiece_sensor_node/src/packet.{h,cpp}` — pure `H1` packet/header and
  flags formatting.
- `headpiece_sensor_node/src/mpu6050.{h,cpp}` — MPU6050 `Wire` driver.
- `headpiece_sensor_node/src/hmc5883l.{h,cpp}` — HMC5883L `Wire` driver and
  QMC5883L address probe.
- `headpiece_sensor_node/sketch.yaml` — Arduino CLI profile
  `headpiece-sensor-node` pinned to `esp32:esp32 (3.3.12)`.
- `headpiece_sensor_node/build.sh` — builds into `dist/` (gitignored).
- `headpiece_sensor_node/test/test_headpiece.cpp` — host unit tests for pure
  modules (scaling, magnetometer remapping, packet/flags, clock wrap,
  deadline skipping, config constants, line length/throughput sanity).

## Build and test

Run from `firmware/headpiece/headpiece_sensor_node/`. The commands below put
the exported output under the environment's temporary directory; `./build.sh`
writes to the gitignored `dist/`, and any Arduino CLI local `build/` directory
is gitignored as well. Do not commit build outputs.

```sh
# Compile with the explicit FQBN (works with sketch.yaml present)
arduino-cli compile --fqbn esp32:esp32:esp32doit-devkit-v1 \
  --output-dir "${TMPDIR:-/tmp}/auris-headpiece-build" .

# Or compile via the sketch.yaml profile (pins esp32:esp32 3.3.12)
arduino-cli compile --profile headpiece-sensor-node \
  --output-dir "${TMPDIR:-/tmp}/auris-headpiece-build" .

# Build script (dist/ is gitignored)
./build.sh

# Host unit tests (no Arduino/ESP32 headers needed)
g++ -std=c++17 -Wall -Wextra -O2 \
  test/test_headpiece.cpp src/scaling.cpp src/packet.cpp src/clock.cpp \
  -o "${TMPDIR:-/tmp}/auris-headpiece-host-test"
"${TMPDIR:-/tmp}/auris-headpiece-host-test"
```

Flashing from the Raspberry Pi over USB (not run for this task; verify the
port and permissions on the host):

```sh
arduino-cli upload --profile headpiece-sensor-node --port /dev/ttyUSB0
```

The camera's USB connection is separate from the ESP32 board's USB link and is
not touched by this firmware or flashing path.

## Open hardware verification status

Nothing below has been verified on physical hardware yet:

- Delivered GY-271 chip identity: confirm `'H43'` at `0x1E` (or detect
  QMC5883L `0x0D` via the boot log/`@STATUS`), and confirm pull-ups and bus
  loading at 400 kHz with both modules sharing GPIO21/GPIO22.
- GY-521 `AD0` tied to GND (`0x68`), both modules powered from the board's
  3V3 rail with common ground and appropriate decoupling.
- USB-UART bridge at 460800 8N1, cable/connector behavior, and that the Pi
  enumerates the ESP32 UART and the OV9281 camera as two independent USB
  devices (camera has no ESP32 connection).
- MPU6050 and HMC5883L configuration readback, actual sample rates, all-zero
  recovery path, and rate-limited retry paths on the real boards.
- Sensor mounting axes/orientation relative to the head and camera frame
  (firmware reports sensor axes raw; the host owns calibration and fusion).
- On-target timing/jitter, memory/stack headroom, and serial throughput at
  100 Hz; the compile size and host test results are not hardware timing
  evidence.
- Magnetometer hard/soft-iron calibration and placement away from magnets and
  current paths remain host/mechanical responsibilities.
