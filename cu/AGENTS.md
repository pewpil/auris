# Compute unit — AGENTS.md

Standing instructions for `cu/`. Read with [`../AGENTS.md`](../AGENTS.md) for the repository-wide sections.

> **Scope:** [§2](../AGENTS.md) (document every function and class), [§3](../AGENTS.md) (the AI never commits), [§4](../AGENTS.md) (evidence classes), [§5](../AGENTS.md) (never artificially wrap prose), and [§6](../AGENTS.md) (side notes) apply here unchanged. This directory contains compute-unit source tracked in the main Auris repository.

## What this is

The Raspberry Pi 5 that does all of Auris's processing: it receives the pointer's samples, reads the head-mounted IMU, optionally tracks the pointer's ArUco marker on the head camera, places the ToF hit in the listener's head frame, and renders the binaural cue through the USB audio dongle. The wearable carries no compute board; the pointer does its own orientation fusion and sends only data.

## Layout

| Path | Holds |
|---|---|
| `audition/` | The audible pipeline: head fusion, placement geometry, camera baseline, synthetic sources, the tone renderer, and the debug-view publisher |
| `pointer_link/` | The pointer stream: `P1`/legacy parsers and the serial/UDP sources |
| `aruco_pose/` | Standalone ArUco detector, pose solver, calibration helpers, and the MJPEG preview |
| `espnow_bridge/` | Firmware for the compute unit's ESP-NOW radio interface (a second ESP32) |
| `tests/` | Host-side unit tests for the pure parsing, fusion and geometry code |

## The signal path

```
pointer ESP32 --ESP-NOW--> bridge ESP32 --USB serial--> Raspberry Pi
head MPU6050 --I2C-------> bridge ESP32
head camera ----------------------USB-A---------------> Raspberry Pi
Raspberry Pi --paplay--> USB audio dongle / Bluetooth --> headphones
```

The pointer and the bridge are the only two radios in the link. There is no access point, router, DHCP server or IP address. The bridge is a pipe for the pointer: it forwards each ESP-NOW payload verbatim onto USB serial. It is also the head IMU's I2C adapter, emitting one `H1` line per head sample on the same serial stream. All serial writes happen in one context, so a pointer row and a head row cannot interleave.

## The audible pipeline

`python -m audition` runs one process with four threads: the pointer reader in the main loop, the head IMU sampler, the camera tracker, and the audio sink. The order of operations for each pointer row is:

1. Decode the `P1` row. The pointer's own quaternion is used directly; the compute unit does not re-fuse the pointer's raw IMU.
2. Read the newest head quaternion from the Mahony filter.
3. Read the newest camera fix and convert the marker position from the OpenCV optical frame into the head frame.
4. Place the hit: `p = t + d*u`, where `t` is the pointer position (zero when no camera), `d` is the ToF range, and `u` is the beam in the head frame.
5. Render: loudness from `|p|`, pan from the bearing of `p`.

**Loudness.** `gain = 1 - |p| / max_range`, clamped, with 4 m as the default silence point. Nearer is louder, farther is fainter; a missing or near-field ToF reading is silence, never full volume. A range older than 250 ms is also rejected: the VL53L1X measures at about 20 Hz and the pointer holds its last range while no new measurement arrives, so without the age gate a stopped ToF would hold the sound at a stale distance. The gain uses the **head-to-hit** distance, not the pointer-to-hit range, so a close target is not made too loud by the arm's length.

**Button gating.** The tone is silenced when the pointer reports `btn=0`, which is the deployed contract: the laser is only "on" while the button is held. The terminal prints the applied gain, so a gated row reads `gain=0.000` rather than showing the geometry it would have had. For bench work with an unwired or stuck button, `--no-gate-button` keeps the tone running.

**Frames.** The head body frame is right-handed with `+X` forward, `+Z` up and therefore `+Y` to the **left** (`X x Y = Z`). Azimuth is `atan2(y, x)`, positive to the left. The stereo pan convention is positive to the right, so `pan = -azimuth / full_scale`. That sign is covered by a unit test because it is the easiest one to invert by accident.

**What is not rendered.** Elevation is computed and printed, but a constant-power stereo pan has no vertical dimension. Front and back are also indistinguishable: a target behind the listener goes hard to the side, not behind. Both need the binaural stage; the placement carries the full 3-D unit vector so that stage can replace the renderer without changing the geometry.

## Alignment: the one calibration the IMUs cannot supply

Neither MPU6050 has a magnetometer. Each filter's yaw starts at zero wherever the device was when the filter was seeded, so the pointer's world frame and the head's world frame differ by an unknown rotation about the vertical. Roll and pitch are gravity-absolute and need no alignment; yaw does.

The pipeline measures that rotation once: point the pointer straight ahead along your gaze and press Enter. The angle is the signed horizontal angle from the pointer's beam to the head's forward vector. It is recomputed on demand with `a` + Enter, and invalidated automatically when the pointer's `P1` boot id changes. With `--align offset DEG` a fixed angle can be supplied; with `--align none` the two world frames are assumed to agree, which is only correct for synthetic runs or when the head source is disabled.

The alignment prompt reads standard input, so run the pipeline in an interactive SSH session. A non-TTY run falls back to offset 0 and says so.

## Camera baseline

The head camera sees four centered 6×6-payload AprilTag markers from DICT_APRILTAG_36H11 on the 50 mm pointer cube: ID 11 on the front, 10 on top, 8 on the left and 7 on the right. Each printed black square is 30 mm across. The runtime selects DICT_APRILTAG_36H11; the separate OpenCV DICT_6X6_* dictionaries do not decode these same marker images. For each visible face, the tracker moves the observed tag centre inward by 25 mm along that face’s outward normal, then robustly fuses the resulting estimates into one camera-to-cube-centre translation. That centre is converted to the head frame with the fixed optical-to-body rotation:

| Camera axis (OpenCV) | Head axis |
|---|---|
| `+Z` forward | `+X` forward |
| `+X` right | `-Y` (right) |
| `+Y` down | `-Z` |

`--camera-mount PITCH YAW ROLL` corrects a tilted mount, and `--camera-offset X Y Z` places the camera origin in the head frame. Both default to zero, which assumes the camera is square to the head and at its origin.

The marker size is the **printed black-square edge**, not the paper. Depth scales linearly with it, so a 57 mm print passed as 0.06 m is 5% wrong. A calibration file gives the best depth; without one the tracker synthesises a pinhole model from `--assumed-hfov` (60° default) and says so.

The preview annotates a current accepted detection in green, labels the previous pose as held in amber while its age is at most the shared 250 ms camera-freshness limit, and reports no cube tags in red after that limit expires. This keeps the image overlay aligned with the dashboard vision-lock state during one-frame detector dropouts.

When the marker is not visible, the last fix is held for `--baseline-hold` seconds (1 s default). After that, the pointer is placed at `--default-baseline` metres along its own beam — 0.4 m by default, roughly an arm's length — and the terminal reports `base=default`. Setting `--default-baseline 0` restores the old co-located `base=assumed` case. The provenance is never hidden: `base=camera`, `base=hold`, `base=default` or `base=assumed`.

A fresh camera pose supplies the raygun beam direction directly in the head frame. For each distinct accepted pose, the pipeline derives a current pointer-to-head yaw offset from the camera rotation and both IMU world orientations. While the pose is fresh, the camera rotation is authoritative; after it goes stale, the IMUs propagate from the most recent visual yaw alignment until another pose reanchors it. This updates the relative yaw estimate without rewriting either sensor's fusion filter.

## Head IMU wiring

The head IMU (an MPU6050-compatible part; the fitted unit reports `WHO_AM_I=0x74`) can hang off either the bridge or the Pi's 40-pin header. **The bridge is the build in use**: it avoids enabling the Pi's I2C bus and installing `smbus2`, and the bridge is already on the desk. The Pi header remains a supported alternative.

### On the bridge (current build)

The bridge is the 38-pin NodeMCU-32S. Match the printed labels; the GPIO number is the authority.

| GY-521 pin | Bridge pin | Note |
|---|---|---|
| `VCC` | `3V3` (`r1 #19`) | The bridge is USB-powered from the Pi; its 3.3 V rail has headroom for the ~4 mA sensor. |
| `GND` | `GND` (`r1 #2`, `r2 #48`, or `r2 #42`) | Common ground. |
| `SDA` | `p21` / **GPIO21** (`r2 #47`) | I2C data. |
| `SCL` | `p22` / **GPIO22** (`r2 #44`) | I2C clock. |
| `AD0` | `GND` | Selects `0x68`; floating gives `0x69`, which the driver does not probe. |
| `INT`, `XDA`, `XCL` | nothing | Unused. |

Do not use the flash pins (`GPIO6`–`GPIO11`, labelled `clk`, `sdd`, `sd1`, `sd2`, `sd3`, `cmd`).

**Breadboard offset.** The numbers above are the board's header numbers. If the board sits on a breadboard whose bottom row is offset one hole, the same labelled pins land one position over: on the current build that is GND at `r2 #41`, SDA at `r2 #46`, and SCL at `r2 #43`. The printed labels remain the authority; the hole numbers are only a placement aid.

The bridge measures the still offsets at boot and subtracts them from every `H1` sample. Keep the sensor still for the two-second window after power-up; the bridge prints `# head cal ...` with the offsets and the spread, and retries up to three times if the window moved. The accelerometer offset assumes the sensor is Z-up during calibration, so a head that was not level biases tilt but not yaw. The flag byte in every `H1` row says whether the calibration was accepted.

The Pi applies `--head-axis-map` and runs the Mahony fusion; the bridge does no orientation maths. If the IMU is absent, the bridge prints `# head absent` and continues relaying the pointer; the Pi's head source then stays stale and the sound is muted.

### On the Pi header (alternative)

The Pi 5's user I2C bus is `/dev/i2c-1`, disabled by default. Uncomment `dtparam=i2c_arm=on` in `/boot/firmware/config.txt` or run `sudo raspi-config nonint do_i2c 0`, then reboot; `i2cdetect -y 1` should show `0x68`.

| GY-521 pin | Raspberry Pi 5 header |
|---|---|
| `VCC` | pin 1, 3.3 V |
| `GND` | pin 6 |
| `SDA` | pin 3, GPIO2 |
| `SCL` | pin 5, GPIO3 |
| `AD0` | ground (selects `0x68`) |
| `INT` | unused |

The driver sets ±2 g, ±250 deg/s, a 44 Hz DLPF and a 200 Hz internal sample rate, then reads at 100 Hz. It averages the gyro for two seconds at startup while the wearer holds still; the spread is printed and a moving calibration is warned about. The bus handle is reopened after twenty consecutive read failures, which recovers a part that browned out without taking the process down.

**Axis map.** The sensor's axes are not the head's. `--head-axis-map` takes a signed permutation such as `-y,x,z`, mapping sensor axes to head axes. Only proper rotations (determinant +1) are accepted: a reflection would mirror the sound left-to-right. The default is `x,y,z`; the correct map is a bench question answered by tilting the head and watching the printed roll, pitch and yaw. Euler pitch is positive nose-down in the standard ZYX convention; the placement's elevation is positive up.

## The link and its serial rate

The bridge runs its USB serial at **460800** baud, not 115200. A `P1` row is about 132 bytes, the pointer sends at 100 Hz, and the head's `H1` row adds about 80 bytes at the same rate. With 8N1 framing that is roughly 212 kbit/s: at 115200 the pointer stream alone is already oversubscribed (about 116% of the line) and rows would be dropped. At 460800 both streams use about 46% of the line. The pointer's own USB debug table remains 115200 because it is a human monitor at 25 Hz, not the link.

## Running

```bash
./setup.sh                                  # once, creates .venv and installs deps
source .venv/bin/activate

./run_auris.py                              # sensors, fusion, and headphone audio; no HTTP telemetry
./run_auris.py --telemetry-port 8081        # same pipeline plus read-only /state and /health
./run_auris.py --align prompt               # interactively align pointer yaw to head yaw
./run_auris.py --align offset --align-offset DEG  # use a previously calibrated yaw offset
./run_auris.py --baud 460800                # use the ESP-NOW bridge serial rate
./run_auris.py --audio null                 # process geometry without headphone output

python -m audition --head-source serial --head-monitor  # inspect head IMU rows only
python -m pointer_link --baud 460800                   # inspect the bridge's rows
python -m aruco_pose --assumed-hfov 60                 # standalone camera preview
```

The `auris.service` user unit runs `run_auris.py --telemetry-port 8081` on the Pi. Its JSON endpoints are `http://<pi-address>:8081/health` and `http://<pi-address>:8081/state`; no visualization page is served. Start or stop it with `systemctl --user start auris.service` and `systemctl --user stop auris.service`, and inspect it with `systemctl --user status auris.service`.

The launcher defaults to the currently observed 115200-baud pointer USB table; pass `--baud 460800` for the ESP-NOW bridge stream. Alignment defaults to `prompt`; when the process has no interactive terminal, it deliberately stays unaligned and muted until a calibrated offset is supplied. Do not use `--align none` for real independent IMUs.

`--head-monitor` prints the head orientation and needs no pointer rows. The pipeline owns `/dev/video0` only when camera tracking is explicitly enabled through the lower-level `python -m audition` interface.
## Verification status

**`[SIM]` — host tests.** 71 tests in `tests/` pass on the laptop; the Pi re-run is pending because the unit is temporarily unavailable. They cover the `P1` schema and its `-1`/`255` sentinels, the `H1` schema and its flags, the legacy dispatcher, the Mahony port (Euler round trips, gravity seeding, static roll convergence, 90 deg/s yaw integration, quaternion norm, the 90° pitch mapping), the serial-head fusion and its boot-id reset, the axis map and reflection rejection, the MPU6050 register conversion through a fake bus, the head-frame placement (forward, left/right sign, head turn, near/far gain, camera baseline, no-range silence), the yaw alignment, the optical-to-head mapping, and the debug-view snapshot (the pointer matrix's beam agreement with the placement, JSON safety, and the HTTP `/state` endpoint).

**`[SIM]` — synthetic pipeline.** `python -m audition --pointer-source synthetic --head-source synthetic --no-camera --align none --audio null` runs the real parser, placement, renderer and report path with no hardware. It was run on the laptop and on the Pi, where the output shows the gain falling from 0.900 at 0.40 m to 0.666 at 1.33 m and the pan following the bearing.

**`[BUD]` — firmware builds.** The pointer with ESP-NOW is 931,236 bytes of program storage (71%) and 47,560 bytes of static RAM (14%). The bridge with the head-IMU service, the serial queue, the zero-burst recovery, the clock fallback and the multi-pair I2C scan is 909,612 bytes (69%) and 47,232 bytes (14%).

**Bench observation (1 Nov 2026).** The head IMU on the bridge was verified: the bridge found it at `0x68`, `WHO_AM_I=0x74`, calibration `valid=1`, and the head monitor read 301 `H1` rows in 3.1 s with 0 skipped. This is bench bring-up, not §4 evidence.

**Unverified.** The ESP-NOW link end to end (the pointer firmware is compiled but not flashed, and the bridge still runs the previous binary); the camera marker and baseline; the head-axis map under rotation; the camera mount angles; and the final audio through the dongle. The serial H1 path itself was exercised end to end through a pty on both machines: interleaved P1 and H1 rows, 180 pointer rows and 180 head rows in 1.7 s, with the head yaw driving the pan. These are bench steps, not §4 evidence.

## Remaining physical steps

1. Wire the GY-521 to the bridge as in the bridge table above: `VCC` to `3V3`, `GND` to `GND`, `SDA` to `p21`/GPIO21, `SCL` to `p22`/GPIO22, `AD0` to `GND`. Do it with the bridge unplugged.
2. Flash the bridge from the merged image already built: `scp cu/espnow_bridge/build/esp32.esp32.nodemcu-32s/espnow_bridge.ino.merged.bin capstone:/tmp/` then `ssh capstone '~/.esptool-venv/bin/esptool --chip esp32 --port /dev/ttyUSB0 --baud 460800 write-flash 0x0 /tmp/espnow_bridge.ino.merged.bin'`.
3. Power the bridge and keep the head IMU still for the two-second calibration; confirm `# head cal ... valid=1` in `python -m pointer_link --baud 460800` or in the pipeline's `bridge:` lines.
4. With the pointer on the laptop's USB, flash it with the ESP-NOW firmware: `cd pointer/firmware/pointer_sensor_node && arduino-cli upload --profile pointer-sensor-node --port /dev/ttyUSB0`.
5. Mount a 50 mm pointer cube with centered 30 mm ArUco tags from DICT_APRILTAG_36H11: ID 11 front, ID 10 top, ID 8 left, ID 7 right; mount the camera on the head facing forward.
6. Run `python -m audition --head-source serial`, point the pointer straight ahead, and press Enter.
7. Check that turning the head moves a world-fixed target the other way, that a near target is louder than a far one, and that `base=camera` appears when the marker is in view.

The Pi-header path is the alternative: enable I2C with `sudo raspi-config nonint do_i2c 0`, reboot, wire the GY-521 to pins 1/6/3/5, and run with `--head-source i2c` instead. Nothing else changes.

## Known limitations

- **Yaw drifts.** Both gyros have residual bias, and the difference between the two yaw estimates drifts too. The alignment is a snapshot, not a continuous correction. The camera's marker rotation is the eventual fix.
- **Stereo pan only.** Elevation and front/back are not rendered. A target behind the listener goes hard to the side.
- **The camera only sees the pointer when it is in the head camera's field of view.** Pointing behind or far to the side loses the baseline; the sound stays directional but the parallax correction falls back to `--default-baseline` (0.4 m along the beam), which is an assumption, not a measurement.
- **The marker centre stands in for the ToF origin.** A marker mounted a few centimetres from the ToF/IMU adds that offset to the baseline; a rigid mount can measure it and `--camera-offset` only corrects the camera's own position, not the marker's.
- **The head IMU must be calibrated still.** On the bridge this is the two-second window at boot; a moving window is retried up to three times and otherwise reported with the calibration flag clear. A poor bias makes yaw drift faster.
- **The ToF is a 20 Hz sensor with a held last value.** The `P1` stream repeats the last range between measurements, and a ToF that stops (out-of-range target, XSHUT glitch, supply sag) keeps that value while its age grows. The compute unit rejects an age over 250 ms and mutes; it cannot make the pointer's ToF recover. If the pointer's `tof_reinit` counter climbs while the pointer is handled, the cause is the XSHUT/supply wiring, not the compute unit.
- **The pointer's USB table is not the link schema.** The `P1` CSV exists only on the ESP-NOW link; the USB port carries a 12-field human table at 25 Hz. The compute unit must read the bridge, not the pointer's USB port, to get `P1`.
- **The camera intrinsics are approximate without a calibration file.** The library has `calibrate_from_checkerboard` but there is no CLI for it yet; `--assumed-hfov` is the interim.
