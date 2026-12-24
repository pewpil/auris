# Pointer architecture: cross-board interfaces and timing

Architecture record for the Auris pointer: what the board senses and sends, how it reaches the Raspberry Pi 5 host, and where latency sits. The board placement, wiring, and netlist are in [`hardware.md`](hardware.md) and [`pcb-design.md`](pcb-design.md); the provisional handheld layout and casing record are in [`handheld/handheld-layout.md`](handheld/handheld-layout.md). The sensor firmware lives in [`firmware/pointer/`](../../firmware/pointer/) (implemented; 160 host checks passed and compiled for the target board, not flashed or hardware-run). The pointer sensing contract is [`sensing.md`](sensing.md); the common orientation reference **W** and head-side frames are in [`../headpiece/sensing.md`](../headpiece/sensing.md). The project-level split is fixed by [`AGENTS.md`](../../AGENTS.md) and [`electronics/AGENTS.md`](../AGENTS.md).

Source markers: **[DECIDED]** architecture choice, **[DS]** datasheet/published fact, **[CALC]** arithmetic from stated values, **[ASSUME]** working assumption to verify, **[OPEN]** unverified hardware/design detail, **[UNMEASURED]** latency or quantity with no measurement yet.

## 1. Role split and data flow

**[DECIDED] The pointer ESP32 is a sensing, timing, and onboard-orientation node; tracking, magnetometer calibration/yaw anchoring, overall fusion, rendering, and audio stay on the host.**

- The pointer MCU is a **30-pin ESP32 DevKit V1** (ESP32-WROOM-32 class) whose USB connector goes to an onboard **USB-to-UART bridge** (CP2102 class). The board is a USB device of the host on one direct link; there is no hub, no Wi-Fi/ESP-Now/network path, and no native USB data endpoint. It is flashed from the Pi over that same USB link.
- Sensors share one 400 kHz I²C bus (SDA GPIO21, SCL GPIO22) on the 3V3 rail:
  - **VL53L1X** on a CJMCU-531 breakout, sold mislabeled "VL53L0X"; identity `EA CC 10 FF` (`0xEACC`) at 16-bit index `0x010F`; fixed I²C address `0x29`; `XSHUT` on GPIO27, actively driven and never floated.
  - **MPU6050** on a GY-521 breakout at I²C `0x68` (`AD0` grounded); 3-axis accelerometer, gyroscope, and die temperature.
  - **HMC5883L** on a GY-271 breakout at I²C `0x1E`; verify the delivered chip, because some GY-271 boards carry a QMC5883L clone at `0x0D`.
  - **Button** on GPIO18, `INPUT_PULLUP`; idle HIGH, pressed LOW.
- The pointer ESP32 times and samples the sensors on a fixed clock, runs a **Mahony gyro+accel fusion** onboard into a gravity-aligned **body-to-world quaternion** conclusion, acquires the ToF range gated by the button, and streams calibrated IMU values, orientation, raw magnetometer values, range/status, and flags as `P1,` lines.
- **The magnetometer is not fused onboard.** Raw `mx_g,my_g,mz_g` are sent to the host for hard/soft-iron calibration and yaw re-anchoring into the common orientation reference **W** defined in [`../headpiece/sensing.md`](../headpiece/sensing.md) and the pointer sensing contract [`sensing.md`](sensing.md). The pointer quaternion's yaw is gyro-integrated and unanchored (roll/pitch are gravity-referenced) and drifts with residual gyro bias; calibration and W anchoring are host responsibilities, not implemented onboard.
- The button gates the answer: the ToF IR beam is live only while the button is held, and telemetry is emitted at nominally 100 Hz only while held, plus one final `btn=0` packet on release. The host performs ArUco tracking on the headpiece camera, overall fusion, binaural rendering, and audio output via the USB audio dongle to the worn headphones.

Data flow (pointer link is independent of the headpiece links):

```text
Pointer:
  VL53L1X (0x29, XSHUT GPIO27) --I2C--\
  MPU6050 (0x68) ---------------I2C----> ESP32 (sensing + Mahony fusion) --USB (UART 460800 8N1)--> Pi: /dev/ttyUSB* -> parse P1 -> fusion
  HMC5883L (0x1E) --------------I2C----/
  Button (GPIO18) --------------GPIO---/
Headpiece:
  OV9281 UVC camera --- own USB cable ---> Pi: /dev/video* -> ArUco marker tracking (pointer position in head frame)
Pi: camera tracking + P1 + head H1/fusion -> binaural renderer -> USB audio dongle -> headphones
```

The historical 38-pin NodeMCU-32S ESP-Now bridge is **not** part of this design; the pointer connects directly to the Pi by USB.

## 2. USB topology, power, and retention [DECIDED]

**Decision: one direct USB host connection from the pointer to the Raspberry Pi 5.**

- The pointer is a single USB serial device (CP2102-class UART bridge, `/dev/ttyUSB*`) at **460800 8N1**, serial data only, no native USB data. The same cable carries runtime telemetry, console commands, and flashing; there is no board radio or separate provisioning port.
- **Port binding:** device numbers can reorder across reboots or port moves. Resolve the pointer with `/dev/serial/by-id/` or `/dev/serial/by-path/` matched to the physical Pi port; exact IDs are `[OPEN]` until hardware enumeration.
- **Power:** the DevKit USB input powers the ESP32 and the board's 3V3 rail feeding the three sensor modules, pull-ups, and decoupling. Board and sensor current draw, ESP32/USB transient peaks, Pi 5 per-port and total USB current allowances, and 3V3 regulator margin are **not measured** `[UNMEASURED]`/`[OPEN]`. No external 5 V or battery rail is present on the carrier; follow the power cautions in [`hardware.md`](hardware.md).
- **Retention and cable:** the USB connector is at the `+x` board edge through the provisional casing opening. Cable connector retention, strain relief, cable length/weight during hand-held use, and bend radius are `[OPEN]` mechanical items.

## 3. Sensor serial contract (P1)

Serial parameters **[DECIDED; implemented in firmware]**: onboard USB-UART bridge at **460800 baud, 8N1**, no flow control (verify on hardware). Boot/log/header/status lines begin with `#`; the commented header begins with `#P1,` and is printed at boot and repeated every 5 s; machine telemetry lines begin with `P1,`.

Line format:

```text
P1,seq,t_us,boot,btn,qw,qx,qy,qz,roll_deg,pitch_deg,yaw_deg,gx_dps,gy_dps,gz_dps,ax_g,ay_g,az_g,temp_C,mx_g,my_g,mz_g,range_mm,range_status,range_age_ms,flags,reset
```

The `P1,` stream is **gated by the debounced button**: it is emitted at nominally **100 Hz** only while the button is held, starting on a press, plus one final packet with `btn=0` on release, then stops. The ToF beam is live only while the button is held: continuous ranging starts on press and stops on release; the first range after a press may be unavailable and is sent as the sentinel, and range state resets per press. The host must enforce its own timeout and must not rely on receiving the release packet, so a lost release cannot leave sound running.

Field semantics:

| Field | Type / precision | Meaning |
|---|---|---|
| `P1` | literal | Prefix identifying a telemetry line. |
| `seq` | uint32 decimal, starts at 0 | Packet counter, incremented by 1 per emitted line, wraps modulo 2³². |
| `t_us` | uint64 decimal | Packet emission timestamp, ESP32 monotonic microseconds since boot, extended to 64 bits across the 32-bit `micros()` wrap. |
| `boot` | uint32 decimal | NVS-backed boot counter, incremented once per boot and carried in every packet; intended to survive resets and reflashes that do not erase NVS (hardware reflash persistence `[OPEN]`). |
| `btn` | integer `0`/`1` | Debounced button state; `1` while held, `0` on the final release packet. |
| `qw,qx,qy,qz` | decimal, 4 dp (`%.4f`) | Unit quaternion, body-to-world, gravity-aligned, from the onboard Mahony gyro+accel fusion; yaw is relative and drifts because magnetometer data is not fused onboard. |
| `roll_deg,pitch_deg,yaw_deg` | decimal, 2 dp (`%.2f`) | Intrinsic ZYX Euler angles in degrees derived from the quaternion; yaw relative. |
| `gx_dps,gy_dps,gz_dps` | decimal, 2 dp (`%.2f`) | Calibrated body angular rate in deg/s (gyro bias offsets subtracted); body sensor axes. |
| `ax_g,ay_g,az_g` | decimal, 2 dp (`%.2f`) | Calibrated acceleration in g (accelerometer offset subtracted); body sensor axes. |
| `temp_C` | decimal, 2 dp (`%.2f`) | MPU6050 die temperature in °C; diagnostic only. |
| `mx_g,my_g,mz_g` | decimal, 6 dp (`%.6f`) | Raw, uncalibrated HMC5883L magnetic field components in gauss; physical x/y/z after remapping the register X/Z/Y order; no hard/soft-iron correction onboard. |
| `range_mm` | signed integer mm | Last ToF range measured in the current button press window; sentinel `-1` when no live range exists. |
| `range_status` | unsigned integer 0–255 | VL53L1X driver `ranging_data.range_status` (`0` = valid measurement; non-zero is not a valid measurement); sentinel `255` when no live range exists. |
| `range_age_ms` | signed integer ms | Age of the live range at emission; sentinel `-1` when no live range exists. |
| `flags` | bit field, printed `0x%02X` | Bits below; bits 4–7 reserved and always 0. |
| `reset` | integer decimal | Numeric `esp_reset_reason()` captured once at boot; the code mapping is ESP-IDF's and unverified on hardware `[OPEN]`. |

Decimal fields are fixed-point ASCII formatted by the firmware with the exact precisions above; integers are decimal and `flags` is `0x%02X`. These formatting facts are covered by the pointer firmware's 160 host checks (0 failures), which test host code only, not hardware output. The host parses numeric tokens and must not depend on column width or trailing-zero count.

Flags:

| Bit | Mask | Name | Set when |
|---|---|---|---|
| 0 | `0x01` | `calibrated` | A valid calibration is loaded and applied (gyro/accel offsets subtracted). |
| 1 | `0x02` | `imu_ok` | MPU6050 identity/configuration verified and the last burst was valid and non-zero. |
| 2 | `0x04` | `tof_ok` | A live range was measured in the current press window and its age is ≤ 600 ms. Does not by itself mean `range_status == 0`; range fields are usable only when `tof_ok` is set, range/age are non-sentinel, and `range_status == 0`. |
| 3 | `0x08` | `mag_ok` | HMC5883L identity `'H43'` verified and the last read was valid. |
| 4–7 | `0xF0` | reserved | Always 0. |

**Fixed schedule [DECIDED; implemented in firmware]:**

- **5 ms sensor grid (200 Hz):** MPU6050 14-byte burst and Mahony fusion update; HMC5883L status `RDY` poll and 6-byte measurement burst when ready (up to ~75 Hz, ≈13.33 ms spacing); ToF `dataReady` poll while ranging is live.
- **ToF ranging:** 50 ms timing budget / 50 ms measurement period (≈20 Hz measurements `[CALC]`). Continuous ranging starts on a debounced press and stops on release; range state resets per press to sentinel `-1,255,-1`, and the first result after press may be unavailable. If a pressed window exceeds 600 ms without a fresh measurement, the live range is invalidated and a rate-limited (≤ once per 1000 ms) reinit/recovery is attempted through the same XSHUT reset+init path, resuming ranging if still held; XSHUT is not reset on a normal press/release cycle. Repeat start/stop cycles, recovery effectiveness, and XSHUT timing are `[OPEN]` on hardware.
- **10 ms telemetry grid (100 Hz):** phase-coherent with the 5 ms grid. At coincident deadlines the sensor tick runs before the telemetry emission. Telemetry is emitted only while the button is held, plus the final `btn=0` line after release; debounce is 15 ms.
- **Timing hygiene:** deadlines use wrap-safe 32-bit comparisons; missed deadlines are skipped and counted rather than caught up in a flush loop. Skipped counts are reported in `@STATUS`. Console polling is non-blocking in the loop; loop formatters use fixed buffers (P1 line 320, log 384, status 512, console 64 bytes) with no dynamic allocation or `String`.
- **Boot-only and recovery blocking:** boot applies MPU6050 reset/wake delays and the ToF XSHUT reset (drive LOW for 10 ms, release HIGH, wait at least 100 ms before I²C traffic; never float XSHUT). These block only bring-up. Recovery reinitialization (XSHUT reset+init on ToF stale, MPU reconfiguration after 20 consecutive all-zero bursts) can also block the loop; its stall time and the resulting skipped-tick accounting are `[OPEN]`/`[UNMEASURED]` until measured on hardware. Blocking paths are counted as skipped scheduler ticks on resume.
- **Calibration:** `@CAL` samples 400 IMU bursts with a 5 ms delay between samples (≈2 s) with the pointer flat, sensor +Z up, and still; it rejects if gyro peak-to-peak exceeds 8 dps or accel peak-to-peak exceeds 0.35 g, and otherwise stores offsets in NVS namespace `auris` (keys `cal`,`ax`,`ay`,`az`,`gx`,`gy`,`gz`), marks `calibrated`, and re-seeds fusion from the corrected mean. Blocking applies only during the provisioning command; acceptance and offsets are host-tested only, not hardware-verified `[OPEN]`.

**Parser guidance [DECIDED]:**

- Ignore every line whose first character is `#` (boot banner/logs, `@STATUS`/`@CAL`/`@DEFAULTS`/`@REBOOT` replies, the repeated `#P1,` header).
- Accept only lines beginning with the exact prefix `P1,`; trim `\r\n`. Reject any line with the wrong field count (27 comma-separated fields) or a non-numeric token where a number is required; count it as malformed and do not partially parse.
- Use strict numeric parsing (`seq`, `t_us`, `boot`, `btn`, `range_mm`, `range_status`, `range_age_ms`, `reset` integers; decimals for orientation/IMU/magnetometer/temperature; `0x` hex for `flags`). Treat values as untrusted input: validate finiteness, physical ranges, and quaternion norm in the host layer; never let a malformed line crash or stall the reader.
- Treat `-1,255,-1` in `range_mm,range_status,range_age_ms` as "no live range" (the per-press sentinel; also emitted on the final `btn=0` line if the press window produced no range); never treat the sentinel as a plausible zero or interpolate from it. Use range fields only when `tof_ok` is set, `range_mm` and `range_age_ms` are non-sentinel, `range_age_ms` ≤ 600 ms, and `range_status == 0`. Any non-zero `range_status` is not a valid measurement; `tof_ok` does not by itself assert `range_status == 0`.
- Mask `flags` to the defined bits 0–3; tolerate future reserved bits by ignoring them. A missing/failed sensor clears its `*_ok` bit; `tof_ok` requires a live range in the current press window with age ≤ 600 ms but still does not encode `range_status == 0`. Never present invalid or held values as fresh.
- Track `seq` modulo 2³²; a gap means dropped/truncated lines or missed emissions and is counted as a dropout event, with no invented samples. A reboot/restart is visible as a `seq` restart, a new `t_us` epoch, an incremented `boot`, and a `reset` code.
- Apply button gating at the host: use telemetry only while `btn=1`; the final `btn=0` packet ends the current answer; simultaneously enforce a host timeout on missing packets so a lost release or disconnect stops rendering.

## 4. Clocks, time alignment, and failure behavior

**There is no shared clock between the pointer ESP32, the headpiece ESP32/camera, and the Pi 5.**

- **ESP32 timebase:** `t_us` is ESP32 monotonic microseconds since boot, extended in firmware across the 32-bit `micros()` wrap (every 2³² µs = 71.58 min `[CALC]`). It is against the ESP32 oscillator (drift vs host ppm `[UNMEASURED]`) and restarts at zero on every reset. It is not UTC or host time.
- **Pi timebase:** `CLOCK_MONOTONIC` in userspace, with V4L2/UVC frame timestamps from the kernel driver (exact V4L2 clock selection/flags `[OPEN]`). Serial arrival timestamps must be taken on the Pi when bytes are dequeued; reader buffering/jitter is `[UNMEASURED]`. The camera frame timestamp and serial receive timestamp are both host time, not synchronized to `t_us`.
- **Pairing method [DECIDED]:** pair each `P1` packet with the headpiece camera frame and head orientation using **host receive timestamps** and nearest/bounded interpolation as described in [`../headpiece/sensing.md`](../headpiece/sensing.md) and the pointer sensing contract [`sensing.md`](sensing.md). Do **not** subtract ESP32 `t_us` from host time or claim a shared clock. Keep raw `t_us`, `seq`, `boot`, `flags`, and `reset` alongside the associated sample for diagnostics and post-hoc latency analysis.

**Lifecycle and release behavior [DECIDED]:**

- Release normally produces one final `btn=0` packet and then silence; the host timeout still stops rendering if that line is lost, truncated, or the USB link drops.
- On USB disconnect/reconnect or board reset, the serial device can vanish and re-enumerate (path/device node may change); re-resolve `/dev/serial/by-id`/`by-path`, flush queued samples and filter/association state, and resume only after valid lines. A pointer reset does not reset the camera/headpiece link, and vice versa.
- After a reset/reflash, `seq` restarts at 0, `t_us` begins a new epoch, `boot` increments (unless NVS was erased), `reset` reports the cause, and calibration remains in NVS unless erased (actual persistence across a reflash is `[OPEN]` on hardware). Host must detect the restart from `seq`/`t_us`/`boot`/`reset` and not splice the new epoch into the old stream.

**Sensor failure behavior:**

- On failure the corresponding `flags` bit clears; once a valid sample has been produced, last values are retained with updated age/status, while before any valid sample the numerical value fields are zero-formatted, the range fields carry the `-1,255,-1` sentinel, and `flags` are clear. Fabricated zeros are never presented as valid measurements.
- **MPU6050:** missing/wrong `WHO_AM_I` or failed configuration leaves `imu_ok` clear; all-zero bursts are rejected as a reset/sleep signature and 20 consecutive all-zero bursts trigger a rate-limited (≤ once per 1000 ms) reconfiguration/recovery, counted in `@STATUS`. The fusion holds its last orientation or stays unseeded; the host must consult `imu_ok` and not treat a held quaternion as fresh.
- **Magnetometer:** `HMC5883L` identity `'H43'` at `0x1E` is required. A missing device or QMC5883L clone at `0x0D` leaves `mag_ok` clear (a clone may be logged as a diagnostic hint but is never read or treated as an HMC5883L). The stream and IMU-only orientation continue; yaw remains unanchored.
- **ToF:** missing/wrong identity (expected `0xEACC` at `0x010F`), failed initialization, or a stale (>600 ms) or absent range leaves `tof_ok` clear; when no live range exists in the press window the range fields carry the sentinel `-1,255,-1`. A live range is invalidated after 600 ms without a fresh measurement while pressed, triggering rate-limited (≤ once per 1000 ms) XSHUT reset+init recovery. `range_status` carries the VL53L1X driver `ranging_data.range_status`; non-zero is not a valid measurement, and the host must require `tof_ok`, non-sentinel `range_mm`/`range_age_ms`, age ≤ 600 ms, and `range_status == 0` before using a range. The first range after a press may be unavailable; counters and errors are reported in boot logs/`@STATUS`.
- **Host responsibilities:** clear/expire stale range and orientation rather than holding them as fresh; keep health/error status visible; never let a `-1`/`255`/`-1` sentinel, a non-zero `range_status`, or an `*_ok=0` sample enter the landing-point calculation.

## 5. Latency and bandwidth budget

Nothing in this table is a measured system latency yet. All values are arithmetic (`[CALC]`), datasheet/published typical (`[DS]`), or unmeasured (`[UNMEASURED]`/`[OPEN]`).

| Stage | Value / status | Basis |
|---|---|---|
| Button debounce | 15 ms configured `[DECIDED]`; adds up to ~15 ms before a press/release is recognized `[CALC]` | Firmware debounce interval; actual press detection also depends on the 5 ms tick. `[UNMEASURED]`. |
| ToF acquisition after press | Timing budget 50 ms, measurement period 50 ms (`~20 Hz` `[CALC]`); first result after press ≈50–70 ms `[CALC]`, unknown `[UNMEASURED]` | Ranging starts on press; includes initiation/polling and one budget window. First range may be unavailable (sentinel). Stale recovery threshold 600 ms `[DECIDED]`; repeat start/stop and recovery timing `[OPEN]` on hardware. |
| ToF data-ready poll | 5 ms poll grid `[CALC]` | Polled only while ranging is live; adds up to one poll interval. |
| MPU6050 sample grid + Mahony fusion update | 5 ms (200 Hz) `[CALC]` | Sampling and fusion update on the 5 ms sensor grid. DLPF group delay `[UNMEASURED]`. |
| Magnetometer poll | up to ~75 Hz (`≈13.33 ms` spacing) `[CALC]` | HMC5883L status readiness polled on the 5 ms grid; raw data only. |
| Telemetry emission interval | 10 ms (100 Hz) `[CALC]` | `P1,` emitted on the 10 ms grid while button held; sensor tick runs before coincident emission. |
| UART serialization of one `P1,` line | Host formatter layout: worst case 217 chars + LF = **218 bytes**; typical 159 chars + LF = **160 bytes** `[CALC; host formatter/test, not hardware]`. At 460800 8N1, `T = 10·N / 460800 s = N / 46.08 ms`: worst line ≈ **4.73 ms**, typical ≈ **3.47 ms** `[CALC]`. At 100 Hz: worst **21,800 B/s = 47.3%** of 46,080 B/s link capacity; typical **16,000 B/s ≈ 34.7%** `[CALC]`. | 10 bits/byte → 46,080 B/s (≈21.7 µs/byte). Actual UART/USB bridge timing, line cadence, and headroom remain `[UNMEASURED]`. |
| UART bridge (CP2102) + USB frame scheduling + host read | unknown `[UNMEASURED]` | USB 1 ms frames / 125 µs microframes, bridge buffering, reader polling; instrument to quantify. |
| Host receive timestamping | unknown `[UNMEASURED]` | Reader loop and timestamp jitter must be measured. |
| Camera UVC dequeue + ArUco tracking | unknown `[UNMEASURED]` | Headpiece link; measure per-frame processing on Pi 5. |
| Host fusion | unknown `[UNMEASURED]` | Host software; measure. |
| Binaural rendering | unknown `[UNMEASURED]` | Host software; measure. |
| USB audio dongle + headphone buffer | unknown `[UNMEASURED]`; published typical 1–3 ms `[DS]`, not measured in this system | Belongs in the in-study event stream per [`AGENTS.md`](../../AGENTS.md). |

**Total aim-to-sound latency: unknown** until the unmeasured stages are instrumented; the ToF press-to-first-range delay and the head/hand tracking loop both contribute. **Target measurement method:** toggle a GPIO on button press/release, ToF ranging start/data-ready, MPU tick/fusion emission, and packet transmission (or log firmware stage timestamps) and capture with a logic analyzer/oscilloscope; timestamp `P1` line arrival at serial dequeue on `CLOCK_MONOTONIC`; timestamp V4L2 frame arrival on the same host clock; instrument host tracking/fusion/render stages with monotonic timestamps; measure the audio dongle/headphone buffer with a loopback/click test. Report each stage's distribution and the end-to-end figure separately; keep unknown labels until data exist.

## 6. Flashing and provisioning

- **Firmware:** [`firmware/pointer/`](../../firmware/pointer/) builds the pointer sensor-node binary. Arduino CLI **1.5.1**, `arduino-cli` profile **`pointer-sensor-node`**, FQBN **`esp32:esp32:esp32doit-devkit-v1`**, ESP32 Arduino core **3.3.12**, VL53L1X library **1.3.1**. At this revision: **160 host checks, 0 failures**; profile compile uses **328,384 bytes flash (25%)** and **25,212 bytes global variables (7%, leaving 302,468 bytes)**; explicit-FQBN compile reports 328,352 bytes flash and 25,212 bytes globals. These are host-test and build-size facts only, not runtime stack, timing, or hardware verification. The sketch/README records the exact build and host-test commands.
- **Flashing path:** the pointer is flashed from the Pi 5 over its **only** USB link. The serial port is the DevKit's CP2102 UART bridge (`/dev/ttyUSB*`; prefer `/dev/serial/by-id/` or `/dev/serial/by-path/`). Example host commands (not yet hardware-run):

  ```sh
  arduino-cli compile --profile pointer-sensor-node
  arduino-cli upload --profile pointer-sensor-node --port /dev/ttyUSB0
  ```

- **Bootloader entry:** DevKit V1 **DTR/RTS auto-reset** is assumed standard (`esptool` toggles DTR/RTS into bootloader mode) and must be verified on the physical board `[OPEN]`. Manual fallback: hold `BOOT`, pulse `EN`. Stop the host serial reader and release the port while flashing; uploading is an offline/bring-up operation, not concurrent with tracking.
- **Post-flash/restart state:** the board resets after flashing; `seq` restarts at 0, `t_us` starts a new epoch, `boot` increments (NVS preserved unless erased), and calibration in NVS survives a normal reflash but not a full flash erase. This NVS persistence across an actual reflash is by design but `[OPEN]` until hardware-verified.
- **Console commands:** `@CAL`, `@STATUS`, `@DEFAULTS`, `@REBOOT` are accepted over the same serial port (case-insensitive with leading `@`, collected non-blockingly into a 63-character buffer, CR/LF terminated; overlong lines discarded with `# error: command too long`; unknown lines print `# unknown command: ...`). Replies begin with `#` and are never parsed as telemetry. `@CAL` samples 400 IMU bursts with a 5 ms delay (~2 s) flat/+Z-up/still, rejects gyro peak-to-peak >8 dps or accel peak-to-peak >0.35 g, else stores offsets in NVS namespace `auris` (keys `cal`,`ax`,`ay`,`az`,`gx`,`gy`,`gz`) and reseeds fusion. `@STATUS` emits `#status`, `#cal`, `#imu`, `#mag`, `#tof`, and `#sched` lines covering boot/reset/calibration/identity/config state, sensor/read/write/config error and recovery counters, range/age, `seq`, current flags, skipped ticks, press/release counts, and `t_us`. `@DEFAULTS` clears all keys in NVS namespace `auris` (calibration and boot counter) and clears the active calibration; the runtime boot id persists until reboot. `@REBOOT` prints `# rebooting`, flushes, and restarts the ESP32. Console polling is non-blocking except the intentional `@CAL` sampling window and reboot.
- **No credentials:** the pointer has no Wi-Fi, ESP-Now, or network configuration. The pointer serial link is the board's only host connection.

## 7. Risks and open items

**Decided (not open):** one direct USB link from the pointer ESP32 to the Pi 5, no hub, no radio; 30-pin ESP32 DevKit V1 MCU; shared 400 kHz I²C bus at SDA GPIO21 / SCL GPIO22 with MPU6050 GY-521 at `0x68`, VL53L1X CJMCU-531 at `0x29` (`XSHUT` GPIO27), HMC5883L GY-271 at `0x1E`; button GPIO18 `INPUT_PULLUP` active LOW; button-gated 100 Hz `P1,` stream and ToF ranging; Mahony gyro+accel fusion onboard; raw magnetometer sent to host; host owns tracking, calibration/yaw anchoring, overall fusion, rendering, and audio.

**Risks / items to verify:**
- **No pointer hardware run yet `[OPEN]`/`[UNMEASURED]`:** the carrier/handheld layout and casing are provisional design records, and the firmware is host-tested (160 checks) and compiled only (profile build 328,384 bytes flash / 25,212 bytes globals). No board build, fabrication, flashing, sensor run, calibration, or runtime timing/memory/accuracy/latency measurement has been performed.
- **GY-521 / MPU6050 `[OPEN]`:** confirm delivered `WHO_AM_I == 0x68`, `AD0` grounded, actual accel zero-g offset (calibration mandatory), pull-ups, and onboard DLPF/group delay; verify the 20-burst all-zero recovery path and its timing/counters.
- **GY-271 / HMC5883L clone and pull-ups `[OPEN]`:** confirm `'H43'` at `0x1E` and reject QMC5883L `0x0D` clones; measure GY-521/GY-271 onboard pull-ups and decide R1/R2 population; keep the magnetometer clear of headphones, current paths, and ferrous parts.
- **VL53L1X mislabel and XSHUT `[OPEN]`:** confirm identity `EA CC 10 FF` (`0xEACC`) at index `0x010F` on the CJMCU-531 sold as "VL53L0X"; XSHUT must be driven through the 10 ms LOW / ≥100 ms settle sequence and never floated; verify XSHUT timing, repeat `startContinuous`/`stopContinuous` cycles without re-init, stale-recovery effectiveness, and supply integrity (C2 remote decoupling).
- **DevKit V1 board details `[OPEN]`:** verify delivered silkscreen/pinout, USB connector location, header spacing, and DTR/RTS auto-reset behavior on the physical board; manual `BOOT`/`EN` flashing is the fallback.
- **Serial timing `[UNMEASURED]`/`[OPEN]`:** formatter precision and line lengths are confirmed by host tests (worst 217 chars + LF = 218 bytes, typical 159 chars + LF = 160 bytes; 47.3%/34.7% of 460800 8N1 at 100 Hz), but actual UART/USB bridging, 460800 operation, 100 Hz line cadence, and host timestamp jitter are unmeasured on hardware.
- **ToF press latency and reliability `[UNMEASURED]`/`[OPEN]`:** measure button-press-to-first-range latency (50 ms budget + polling), first-range-unavailable behavior, repeated `startContinuous`/`stopContinuous` cycles, emitted `range_status` codes, 600 ms stale-window recovery via XSHUT and its rate limit, and intermittent ToF resets; the host must tolerate sentinel/stale values and reject non-zero `range_status`.
- **Magnetometer calibration and W heading not implemented `[OPEN]`:** raw magnetometer output is not a heading; hard/soft-iron calibration, axis mapping, and yaw re-anchoring into the common W reference are host/sensing work described in [`../headpiece/sensing.md`](../headpiece/sensing.md) and [`sensing.md`](sensing.md), not onboard fusion.
- **Extrinsics and geometry `[OPEN]`:** sensor-to-pointer frame, ToF beam axis/optical aperture alignment, marker-to-beam-origin lever arm, and pointer-to-head association remain to be calibrated and recorded in the pointer sensing contract; board layout follows the provisional 160 × 55 mm handheld record.
- **Mechanical / tether `[OPEN]`:** provisional two-shell casing, M2.5 hex bolts/nuts, ToF beam hole, USB opening, button cap, cable retention/strain relief, and physical button reach are unverified on hardware; only the two shells are intended to be 3D printed.
- **Firmware/contract sync `[OPEN]`:** the firmware exists and its formatter/`P1` contract is host-tested (160 checks) and compiled, but exact `P1` formatting on the wire, emitted `range_status` codes, boot/calibration persistence across reflashing, recovery/skip counters, `reset` code mapping, `@STATUS` line contents, and `@CAL`/`@DEFAULTS` behavior remain unverified on hardware; keep this record and [`firmware/pointer/`](../../firmware/pointer/) in lockstep.

## 8. Companion records

- [`hardware.md`](hardware.md) — pointer components, authoritative wiring/netlist, pin map, power cautions, and GY-271 notes.
- [`pcb-design.md`](pcb-design.md) — provisional KiCad schematic/PCB, placement, routing, verification results, and handoff.
- [`handheld/handheld-layout.json`](handheld/handheld-layout.json) + [`handheld/handheld-layout.md`](handheld/handheld-layout.md) — canonical provisional 160 × 55 mm handheld geometry, zones, mounting holes, casing, and ergonomics.
- [`handheld/solidcraft/README.md`](handheld/solidcraft/README.md) — SolidCraft pointer/casing models, renders, and geometric checks (lockstep with the dashboard Three.js model and `.superdesign` source).
- [`sensing.md`](sensing.md) — pointer sensing contract: frames, calibration, beam geometry, time association, and W/yaw conventions.
- [`firmware/pointer/`](../../firmware/pointer/) — pointer sensor-node firmware implementing `P1` (160 host checks passed; compiled for the target board; not flashed or hardware-run).
- [`../headpiece/architecture.md`](../headpiece/architecture.md) and [`../headpiece/sensing.md`](../headpiece/sensing.md) — headpiece USB/UVC topology, `H1` stream, head-frame geometry, and common orientation reference W.
- [`../AGENTS.md`](../AGENTS.md), [`../../firmware/AGENTS.md`](../../firmware/AGENTS.md), [`../../AGENTS.md`](../../AGENTS.md) — project constraints and directory hierarchy.
