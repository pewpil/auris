# Headpiece architecture: cross-board interfaces and timing

Architecture record for the Auris headpiece: what the board senses and sends, how it reaches the Raspberry Pi 5 host, and where latency sits. The camera's mechanical mounting, wiring, and netlist are in [`hardware.md`](hardware.md) (wiring record, written alongside this file); the sensor firmware lives in [`firmware/headpiece/headpiece_sensor_node/`](../../firmware/headpiece/headpiece_sensor_node/) (implemented alongside; host-tested and compiled, not yet hardware-run). The project-level split is fixed by [`AGENTS.md`](../../AGENTS.md) and [`electronics/AGENTS.md`](../AGENTS.md).

Source markers: **[DECIDED]** architecture choice, **[DS]** datasheet/published fact, **[CALC]** arithmetic from stated values, **[ASSUME]** working assumption to verify, **[OPEN]** unverified hardware/design detail, **[UNMEASURED]** latency or quantity with no measurement yet.

## 1. Role split and data flow

**[DECIDED] The headpiece ESP32 is a sensor-timing node, not a camera bridge.**

- The headpiece MCU is a **30-pin ESP32 DevKit V1** (ESP32-WROOM-32 class). Its onboard USB connector goes to a **USB-to-UART bridge** (CP2102 class) on the DevKit; it is not a native USB peripheral, exposes no USB host, and cannot capture, forward, or relay the camera. The classic 30-pin DevKit has no USB host port at all, and no ESP32 variant in this role acts as USB host for the camera.
- The ESP32's only job is to sample the **head IMU** (MPU6050 on GY-521, I²C `0x68`) and **magnetometer** (GY-271 HMC5883L, I²C `0x1E`) on a fixed clock, timestamp each sample, and emit timestamped raw scaled samples as `H1,` text lines over USB serial (UART bridge at 460800 8N1).
- The **OV9281 USB camera** (1 MP, 1280×720, 120 fps, global shutter, 120° FOV) is a standalone UVC device. It enumerates as its own `/dev/video*` V4L2 device on the Pi and streams directly to the host. **No camera data passes through the ESP32.**
- The headpiece has **no audio hardware**. All UVC capture, ArUco marker tracking, sensor calibration/fusion, binaural rendering, and audio output happen on the Raspberry Pi 5 host (Pi 5 → USB audio dongle → worn headphones).

Data flow (two separate USB device paths, one physical headpiece):

```
Pointer: ToF + IMU + magnetometer + button -> pointer ESP32 --USB--> Pi (fusion)
Headpiece:
  OV9281 UVC camera ----(USB cable, own USB device)----> Pi: /dev/video* -> ArUco tracking
  ESP32 DevKit (MPU6050 0x68 + HMC5883L 0x1E) --(USB cable, UART bridge)--> Pi: /dev/ttyUSB* -> parse H1 -> fusion
  (IMU <-> ESP32 on shared I2C; camera electrically isolated from ESP32 nets)
Pi: tracking + fusion + renderer -> USB audio dongle -> headphones
```

The camera is **physically mounted (screwed) on the headpiece PCB** for rigid head-frame geometry, but is **electrically isolated from the ESP32 nets**: its only connection is its own USB cable to the host. No camera signal, power, or data net touches the ESP32; verify that mounting hardware does not accidentally short or ground camera nets to PCB/net ground [OPEN].

## 2. USB topology [DECIDED]

**Decision: two separate, direct USB host connections from the headpiece to the Raspberry Pi 5.**

1. **Camera link:** OV9281 module → its own USB cable → a Pi 5 USB port. Enumerates as UVC/V4L2 video device. Carries the high-speed video stream.
2. **ESP32 link:** 30-pin ESP32 DevKit V1 → its own USB cable → another Pi 5 USB port. Enumerates as a USB-UART serial device (`cp210x` class, `/dev/ttyUSB*`). Carries `H1,` packets and is the flashing path.

There is **no on-board USB hub** and **no hub IC**. Each device has its own host port, its own cable, and its own power path.

**Rejected / out-of-scope option (context only):** a single tether via an integrated USB 2.0 hub inside the headpiece, joining the camera and the ESP32 UART upstream, was considered and is **not** the design. Rationale for rejecting it: added BOM, PCB area, power distribution and back-feed risk, another enumeration/firmware failure point, shared high-speed upstream budget between UVC and UART, and hub quiescent/transient current on the head; the only benefit (one tether instead of two) does not outweigh that on this board. Do not treat this as an open choice.

### Bandwidth reasoning for the camera link

The camera link stands alone on its Pi port; the UART traffic does not share its USB bandwidth. Still, the UVC mode the camera presents must fit USB 2.0 high-speed isochronous capacity.

- USB 2.0 high-speed raw signaling is 480 Mbps; a high-bandwidth isochronous endpoint can move at most 3 × 1024 bytes per 125 µs microframe = **24.576 MB/s (≈ 196.6 Mbps) payload ceiling** [DS][CALC]. Real usable throughput is lower and must be measured.
- A 1280×720 frame is 921,600 pixels.
- **Uncompressed YUY2** = 2 bytes/pixel → 1,843,200 B/frame; at 120 fps that is **221.2 MB/s (≈ 1.77 Gbps)** [CALC], about 9× above the USB 2.0 HS isochronous ceiling. Even 720p YUY2 caps at **≈ 13.3 fps** within 24.576 MB/s [CALC]. Therefore **720p120 cannot be uncompressed** over USB 2.0 HS.
- **MJPEG** (or other UVC compressed format) is required for 720p120 over USB 2.0 HS. At 120 fps the 24.576 MB/s ceiling allows up to **204,800 B/frame (≈ 1.78 bits/pixel)** [CALC]. A typical MJPEG frame near 1 bit/pixel is ≈ 115 kB/frame → ≈ 13.8 MB/s (≈ 110 Mbps) at 120 fps [CALC], which fits, but compression ratio is content-dependent and unverified for this module.
- **[OPEN]** Confirm on the delivered module which UVC formats/resolutions/frame rates it actually advertises (MJPEG vs YUY2 vs H.264; 1280×720@120 vs 1280×800; monochrome vs color) with `v4l2-ctl --list-formats-ext`. If the module exposes only YUY2 at 720p, 120 fps is not achievable over USB 2.0 HS and the achievable rate must be measured; if the module is USB 3.x capable that changes the link budget and must be recorded.
- **ESP32 UART link bandwidth (separate cable):** 460800 8N1 = 10 bits/byte → 46,080 B/s. The firmware's host unit test measures a typical formatted `H1,` line at 126 characters and a worst-case line at 174 characters + LF; at 100 Hz that is ≈ 12.7–17.5 kB/s, **≈ 27.6–38.0% of one UART's capacity** and negligible (≈ 0.01% of USB HS) on its own USB port [CALC] (formatting calculation from `test/test_headpiece.cpp`, not a hardware measurement).

### Power and retention

- Each device draws power from its own Pi 5 USB port: no hub current budget, but the two ports still share the Pi 5's peripheral current allowance. ESP32 Wi-Fi/CPU peaks and the camera module's actual draw are **not measured** [UNMEASURED]; verify Pi 5 per-port and total USB current limits under the chosen Pi supply [OPEN].
- Two cables exit the headpiece. Retention/strain relief on both connectors, cable weight on the head, and bend radius at the PCB-entry camera cable are **open mechanical items** [OPEN].
- Host port identity: the two devices are different classes (`ttyUSB` vs `video4linux`), so they cannot swap roles, but device numbers can reorder across reboots or port moves. Bind with stable paths (`/dev/serial/by-id/`, `/dev/v4l/by-id/`, or `/dev/serial/by-path/`, `/dev/v4l/by-path/` matched to physical port) [DECIDED practice; exact IDs OPEN until hardware enumerated].

## 3. Sensor serial contract (H1)

Serial parameters **[DECIDED; implemented in firmware]**: onboard USB-UART bridge at **460800 baud, 8N1**, no flow control (verify on hardware). Boot/health/status lines start with `#`; machine-readable sample lines start with `H1,` and are emitted at **100 Hz**. `@STATUS` and boot banners may print `#` diagnostic lines at any time.

Line format:

```
H1,seq,t_us,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,mx_g,my_g,mz_g,imu_t_us,mag_t_us,flags,reset
```

Field semantics:

| Field | Type | Meaning |
|---|---|---|
| `H1` | literal | Prefix identifying a sample line. |
| `seq` | uint32 | Packet counter, increments by 1 per emitted packet; wraps modulo 2³². |
| `t_us` | uint64 | Emission timestamp, ESP32 monotonic time since boot (µs), extended across the 32-bit `micros()` wrap. |
| `ax_g`, `ay_g`, `az_g` | signed decimal | MPU6050 accelerometer in g (raw scaled, no bias/calibration). |
| `gx_dps`, `gy_dps`, `gz_dps` | signed decimal | MPU6050 gyroscope in deg/s (raw scaled, no bias/calibration). |
| `temp_C` | signed decimal | MPU6050 die temperature in °C. |
| `mx_g`, `my_g`, `mz_g` | signed decimal | HMC5883L magnetometer in gauss (raw scaled, no hard/soft-iron calibration). |
| `imu_t_us` | uint64 or `-1` | Capture timestamp of the last valid IMU sample carried in this packet; `-1` if no valid IMU sample yet. Retained across a later failed read. |
| `mag_t_us` | uint64 or `-1` | Capture timestamp of the last valid magnetometer sample carried in this packet; `-1` if no valid magnetic sample yet. Retained across a later failed read and repeated while no newer magnetometer sample is ready. |
| `flags` | uint bitfield | bit0 `imu_ok` = `WHO_AM_I == 0x68`, configuration verified, and last burst valid/non-zero; bit1 `mag_ok` = `'H43'` identity verified and last read valid; bit2 `imu_fresh` = IMU sample age <= 20 ms; bit3 `mag_fresh` = magnetometer sample age <= 100 ms; bits 4–7 reserved 0. |
| `reset` | integer | `esp_reset_reason()` code captured once at boot. Offline enum mapping verified against the installed ESP32 core 3.3.12 `esp_reset_reason_t` (0 unknown, 1 power-on, 2 external, 3 software, 4 panic, 5 interrupt watchdog, 6 task watchdog, 7 other watchdog, 8 deep sleep, 9 brownout; higher codes per header). Record the actual observed reset code on hardware at power-cycle/software reset `[OPEN hardware observation]`. |

**Fixed schedule [DECIDED; implemented in firmware]:** MPU6050 sampled at **200 Hz** (5 ms tick); HMC5883L configured for 75 Hz continuous output and polled on the same 5 ms grid via status `RDY` (new data up to **~75 Hz**, ≈13.33 ms period); telemetry emitted at **100 Hz** (10 ms grid, phase-coherent). `imu_fresh` and `mag_fresh` are **sample-age thresholds** (<=20 ms and <=100 ms), not "changed since the last packet": a repeated magnetic sample keeps its previous `mag_t_us` and values and can still read fresh while its age is within 100 ms. The host detects a genuinely new sample by comparing `imu_t_us`/`mag_t_us` with the previous packet. Once a sensor has produced a valid sample, its last values and timestamp are retained across later failed reads while `imu_ok`/`mag_ok` clear and freshness expires; before any valid sample the value fields are zero-formatted, the timestamp is `-1`, and flags are clear. The host applies calibration and fusion; the firmware does not bias-correct, fuse, or filter.

**Parser guidance [DECIDED]:**
- Ignore every line whose first character is `#` (boot, `@STATUS`, health/diagnostic text).
- Accept only lines beginning with the exact prefix `H1,`; drop all other lines silently or count them as non-sample text.
- Trim `\r\n`. Reject (count as malformed, do not partially parse) any line with the wrong field count or a non-numeric token where a number is required.
- Treat `-1` in `imu_t_us`/`mag_t_us` as "no sample yet" (sentinel); never subtract or interpolate across `-1`. Only use sample fields when the corresponding freshness/valid bit allows it.
- Track `seq`: a gap `(expected != observed mod 2³²)` means dropped or truncated lines or missed parsing; count it as a dropout event and do not invent samples for the gap. `seq` wraps; compare modulo 2³².
- Bits 4–7 of `flags` are reserved 0; tolerate future bits by masking only the defined bits [ASSUME forward compatibility]. `flags` and `reset` are parsed as integers; a reboot is visible as `seq` restart plus a new `t_us` epoch and the `reset` code.
- Treat values as untrusted input at the boundary: parse with strict numeric conversion, clamp/validate physical ranges in the host layer, never let a malformed line crash or stall the reader.

## 4. Clocks, time alignment, and failure behavior

**There is no shared clock between the headpiece ESP32 and the Pi 5.**

- ESP32 timebase: `t_us`, `imu_t_us`, `mag_t_us` are ESP32 monotonic microseconds since boot, extended in firmware across the 32-bit `micros()` wrap (wrap every 2³² µs = 71.58 min [CALC]). They are accurate against the ESP32's own oscillator (drift vs host ppm unknown [UNMEASURED]) and restart at 0 on every reset. They are **not** a UTC or Pi clock.
- Pi timebase: `CLOCK_MONOTONIC` in userspace, and V4L2 buffer timestamps from the kernel UVC driver (monotonic-based; exact V4L2 clock selection/flags to verify [OPEN]). Serial arrival timestamps must be taken on the Pi when bytes are dequeued (with the reader's buffering/jitter [UNMEASURED]). The UVC frame timestamp and the serial receive timestamp are both on host time, **not** synchronized to the ESP32's `t_us`.
- **[DECIDED] Pairing method (host):** pair each camera frame with the head-IMU sample stream using **host receive timestamps and nearest sample** (or bounded interpolation between adjacent fresh samples). Do **not** subtract ESP32 `t_us` from host time or claim a shared clock; any mapping between the two clocks would be an offset/drift estimate with latency bias, only justified if measured. Detection timestamps and IMU samples will carry their host-time association; keep the raw `t_us`/`seq`/flags alongside for diagnostics and post-hoc latency analysis.

**Failure/age behavior (host responsibilities) [DECIDED]:**
- Track age of the latest valid IMU sample and magnetic sample in host time; if `imu_ok` is clear or no fresh sample arrives within a small timeout, mark head orientation stale and stop updating the fused head orientation (hold last value, tag output stale; surface as error/health, not silently as fresh).
- If `mag_ok` is clear or magnetic samples are stale, continue IMU-only orientation (gravity + gyro) and mark yaw as unanchored; do not fail the whole stream.
- If a sample is missing for a frame's pairing window, either pair with the nearest in-window sample while recording its age, or mark the frame's head-pose association invalid; never pair with a `-1` timestamp or an `ok=0` sensor.
- **USB disconnect/reconnect or board reset:** the port may vanish and re-enumerate (path/device node may change); `seq` restarts and `t_us` resets to a new epoch. The host must detect restart (seq regression/large jump, timestamp epoch reset, `reset` code), flush queued samples and any filter state, re-resolve the device path, and resume only after valid fresh lines. Camera disconnect/reconnect is independent: loss of V4L2 frames means pointer position is unobserved (no marker tracking), which the fusion must treat as "pointer position unavailable", not hold indefinitely. Neither side implies the other; the host handles the two USB links independently.

## 5. Latency and bandwidth budget

Nothing in this table is a measured system latency yet. All values are arithmetic (`[CALC]`), datasheet/published typical (`[DS]`), or unmeasured (`[UNMEASURED]`/`[OPEN]`).

| Stage | Value / status | Basis |
|---|---|---|
| Camera frame interval | 8.33 ms at 120 fps `[CALC]` | 1/120 s. Actual delivered rate depends on UVC format/mode `[OPEN]`. |
| Camera exposure time | unknown `[OPEN]` | Depends on module/lighting; adds directly to frame age. |
| Sensor exposure→USB frame transfer | unknown `[UNMEASURED]` | Isochronous streaming; MJPEG frame fits 125 µs microframes, latency depends on format and sensor readout. |
| UVC kernel/driver buffering | unknown `[UNMEASURED]`; buffer queue depth `[OPEN]` | V4L2 queue (e.g. 4 buffers × 8.33 ms ≈ 33 ms worst-case queue lag `[CALC]` if not dequeued promptly; actual depth/latency must be measured). |
| Head IMU sample tick | 5 ms (200 Hz) `[CALC]` | MPU6050 sampled at 200 Hz. The 5 ms sensor tick runs before the coincident 10 ms telemetry emission, so at emission the IMU sample has just been read; age is roughly the I²C burst read time (≤ a few ms) rather than 0–5 ms `[CALC]`; measure on hardware `[UNMEASURED]`. |
| Magnetometer poll | up to ~75 Hz ≈ 13.3 ms spacing `[CALC]` | HMC5883L polled for ready data; magnetic sample age up to ~13.3 ms `[CALC]`; not needed for fast head-orientation updates. |
| Packet emission interval | 10 ms (100 Hz) `[CALC]` | `H1,` line emitted each 10 ms; at coincident deadlines the sensor tick runs first, so the held interval before send is the I²C transaction/formatting time (sub-ms to a few ms `[CALC]`), not a fixed 0–5 ms. Measure on hardware. |
| UART serialization of one `H1,` line | ≈ 2.73 ms at 126 B (typical); ≈ 3.78 ms at 174 B (worst case formatted) `[CALC]` | 460800 8N1 = 10 bits/byte → 21.7 µs/byte, using the firmware's host-test character counts (not a hardware timing measurement). |
| UART bridge (CP2102) + USB frame scheduling + host read | unknown `[UNMEASURED]` | USB 1 ms frames / 125 µs microframes, bridge buffering, reader polling; instrument to quantify. |
| Host receive timestamping | unknown `[UNMEASURED]` | Serial reader and timestamping jitter; measure. |
| Host UVC dequeue + ArUco tracking | unknown `[UNMEASURED]` | Host software; measure per-frame processing time on Pi 5. |
| Host fusion | unknown `[UNMEASURED]` | Host software; measure. |
| Host binaural rendering | unknown `[UNMEASURED]` | Host software; measure. |
| USB audio dongle + headphones buffer | unknown `[UNMEASURED]`; published typical 1–3 ms `[DS]`, not measured in this system | Must be measured in the in-study event stream (per `AGENTS.md`). |

**Total aim-to-sound latency: unknown** until the unmeasured stages are instrumented. The head-tracking loop needs low latency so the rendered source does not lag the head turn. **Target measurement method:** timestamp UVC frame arrival (`CLOCK_MONOTONIC` at dequeue), log serial line arrival on the same host clock, record ESP32 sample timestamps and packet emission alongside (or toggle a GPIO on sample/packet emission and on button edges and capture with a logic analyzer / oscilloscope), instrument host tracking/fusion/render stages with monotonic timestamps, and measure audio buffer latency with a loopback/click test through the audio dongle. Report each stage's distribution and the end-to-end figure separately; keep the unknown labels until data exist.

## 6. Flashing and provisioning

- **ESP32 (headpiece):** flashed from the Pi 5 over its USB cable with `arduino-cli` (or `esptool` directly); FQBN **`esp32:esp32:esp32doit-devkit-v1`** for the 30-pin DevKit V1 [ASSUME verify board/core supports it]. Serial port is the CP2102 UART bridge device (`/dev/ttyUSB*`, prefer `/dev/serial/by-id/` or `/dev/serial/by-path/`). Flashing holds the board in bootloader mode through the DevKit's onboard **DTR/RTS auto-reset circuit** (`esptool` toggles DTR/RTS to drive `EN` and `GPIO0`); this is assumed standard for a DevKit V1 and must be verified on the physical board [OPEN] (manual fallback: hold `BOOT`, pulse `EN`). Flashing requires the serial stream to be stopped by the host (port exclusive), so firmware update is an offline/bring-up operation, not concurrent with tracking; the board resets after flashing and resumes with a new `seq`/`t_us` epoch.
- **Camera:** **not flashed and not programmable from the Pi** in this architecture; it is a fixed-function UVC device. Provisioning/verification is host-side enumeration and format selection via V4L2 (`v4l2-ctl --list-devices`, `--list-formats-ext`, `udevadm`); no firmware tool applies. If the module exposes any vendor configuration tool, record it [OPEN].
- **Port naming:** with two direct cables, the serial and video devices are separate classes and cannot be confused, but device numbers can reorder; resolve `/dev/serial/by-id/`/`by-path` and `/dev/v4l/by-id/`/`by-path` in host startup. Document the physical Pi port map once the build is assembled.

## 7. Risks and open items

**Decided (not open):** two direct USB links, no hub, no camera connection to ESP32; 30-pin ESP32 DevKit V1 as headpiece MCU; head IMU MPU6050 GY-521 at I²C `0x68` and magnetometer GY-271 HMC5883L at `0x1E`, sharing the ESP32 I²C bus (GPIO21 SDA / GPIO22 SCL), matching the pointer pinout; camera electrically isolated from ESP32 nets; no audio on headpiece.

**Risks / items to verify:**
- **Camera UVC mode/bandwidth [OPEN]:** confirm actual formats/rates from the delivered OV9281 module; 720p120 requires MJPEG/compressed UVC over USB 2.0 HS (YUY2 cannot fit). Confirm USB version (2.0 vs 3.x) and camera current draw [UNMEASURED].
- **Head IMU/magnetometer bring-up [OPEN]:** confirm delivered GY-521 is MPU6050 at `0x68` and GY-271 is HMC5883L at `0x1E` (not a QMC5883L at `0x0D`); confirm I²C pull-ups and bus speed and that the camera mounting screws do not bridge any camera/PCB net [OPEN].
- **Clock alignment [UNMEASURED]:** no shared sync signal between ESP32 and Pi; pairing relies on host timestamps; ESP32 oscillator drift, USB/UART buffering offset, and V4L2 timestamp clock must be characterized.
- **No system measurements yet [UNMEASURED]:** all latency rows, USB throughput, Pi 5 USB power margin, and audio buffer latency in the table remain to be measured.
- **Cable/mechanical [OPEN]:** two tethered cables on the head, connector retention, strain relief, and camera cable entry on the PCB — coordinate with [`hardware.md`](hardware.md) and the 3D/layout lockstep.
- **Firmware/contract sync:** `firmware/headpiece/headpiece_sensor_node/` now implements 460800 8N1, the 17-field H1 line, the flag bits/age thresholds and `-1` sentinel above; host unit tests and arduino-cli compile pass (not hardware-run). Remaining `[OPEN]`: validate the `esp_reset_reason()` numeric mapping on the target core/hardware, serial/timing behavior on hardware, and any contract drift after the firmware is flashed.
- **DevKit auto-reset and FQBN [OPEN]:** verify DTR/RTS bootloader entry and `esp32doit-devkit-v1` behavior on the physical board.

## 8. Companion records

- [`hardware.md`](hardware.md) — headpiece component list, pinout/wiring/netlist, mounting and mechanical notes.
- [`sensing.md`](sensing.md) — coordinate frames, sensor calibration requirements, time association, fusion geometry, and proposed bench checks.
- [`layout/headpiece-layout.json`](layout/headpiece-layout.json) + [`layout/headpiece-layout.md`](layout/headpiece-layout.md) — provisional 96 × 48 mm carrier geometry, zones, camera mount, hole positions, and assumed blockout heights.
- [`headpiece.kicad_pcb`](headpiece.kicad_pcb) / [`pcb-design.md`](pcb-design.md) — provisional KiCad 10 schematic/PCB and verification record.
- [`layout/solidcraft/README.md`](layout/solidcraft/README.md) — SolidCraft carrier + camera assembly model, renders, and geometric checks (lockstep with the dashboard Three.js model and `.superdesign` source).
- [`../../firmware/headpiece/headpiece_sensor_node/`](../../firmware/headpiece/headpiece_sensor_node/) — headpiece firmware implementing the H1 stream (host unit tests and arduino-cli compile pass; not hardware-run).
- [`../AGENTS.md`](../AGENTS.md), [`../../firmware/AGENTS.md`](../../firmware/AGENTS.md), [`../../AGENTS.md`](../../AGENTS.md) — project constraints ([`../../AGENTS.md`](../../AGENTS.md) hierarchy).
