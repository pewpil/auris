# Headpiece sensing and fusion contract

Scope: the sensing mathematics for the headpiece — coordinate frames, head IMU and magnetometer streams, calibration requirements, time association, and the geometry that turns their measurements into the landing point in the head frame. Wiring, module selection, and placement constraints live in [`hardware.md`](hardware.md); the H1 serial contract, USB topology, clocks, and latency table live in [`architecture.md`](architecture.md); firmware lives in [`../../firmware/headpiece/headpiece_sensor_node/`](../../firmware/headpiece/headpiece_sensor_node/) (host unit tests and arduino-cli compile pass; no hardware run yet). The project split is fixed by [`AGENTS.md`](../../AGENTS.md) and [`electronics/headpiece/AGENTS.md`](AGENTS.md).

**Status:** design contract only. A provisional carrier layout/PCB and SolidCraft model exist, and the sensor firmware is host-tested/compiled, but there is no physical headpiece build, hardware run, calibration, fusion implementation, or measurement yet. No value or error figure below is a measured performance claim.

Tags: **[DECIDED]** project choice · **[ASSUME]** working assumption to verify · **[OPEN]** undecided or unverified · **[PROPOSED]** recommended method or target, not agreed or run · **[CALC]** arithmetic from stated values · **[DS]** published/datasheet fact · **[UNMEASURED]** no measurement yet.

## 1. Sensor roles and frame graph

The headpiece senses and sends; the host does tracking, calibration, fusion, and rendering. Per [`AGENTS.md`](../../AGENTS.md):

| Quantity | Source | Supplies | Does not supply |
|---|---|---|---|
| Pointer position relative to head | Head camera (OV9281 UVC on the Pi) seeing the pointer's ArUco marker | Pointer position `p_P^H` in the head frame; head-to-pointer distance | Beam direction (marker orientation estimate is not used) |
| Head orientation | Head IMU (MPU6050) + magnetometer (HMC5883L), read by the headpiece ESP32 | Head orientation stream in `H1`; gravity gives pitch/roll, magnetometer is the intended heading reference | Head position; calibrated orientation on its own |
| Pointer beam direction | Pointer IMU (pointer stream) | Pointer orientation in a common orientation space | Position relative to head |
| Range along the beam | Pointer time-of-flight | Scalar range `r` along the beam axis | Direction |
| Head absolute position | None — deliberately not sensed | Nothing; it cancels from the head-frame answer | — |

Positions and orientations are handled where each source is strongest: the marker is used for position, the inertial units for orientation, and the head's absolute position is neither sensed nor dead-reckoned. The camera is rigidly screwed to the carrier but electrically isolated from the ESP32 (its own USB cable to the host); mechanical compliance between camera, IMU, magnetometer, and head mount would corrupt every extrinsic below **[OPEN]**.

### Frames

| Frame | Definition | Axes / convention | Status |
|---|---|---|---|
| **H** — head frame (reference frame for the output) | Origin at the head; working definition is the camera optical frame. Head-frame output axes turn with the face. | Right-handed, matching C: +X face-right, +Y face-down, +Z face-forward (optical). Azimuth positive right from +Z toward +X; elevation positive up; distance Euclidean: `u(az,el) = (cos el sin az, −sin el, cos el cos az)`. For a landing point `p = (x,y,z)`: `d = ‖p‖`, `az = atan2(x, z)`, `el = atan2(−y, √(x²+z²))`. | Working reference **[DECIDED]** (H = C once rigidly mounted); camera mounting/pitch relative to the face, aperture, and the face/ear origin offset are **[OPEN]** |
| **C** — camera optical frame | Pinhole/optical frame of the OV9281: origin at the optical centre, +Z along the optical axis into the scene. | Standard vision convention (+X image right, +Y image down, +Z forward, right-handed). Intrinsics K and lens distortion are uncalibrated. | Camera selection **[DECIDED]**; intrinsics, 120° FOV axis convention (horizontal vs diagonal), exposure latitude **[OPEN]** |
| **B** — carrier-board mechanical frame | Provisional PCB datum: origin upper-left, +x right (USB/ESP32 end), +y down the layout page, +z out of the front/camera face; board 96 × 48 × 1.6 mm. 1:1 with the SolidCraft-derived layout frame before the Y-up stage mapping. | Layout frame fixed in `layout/headpiece-layout.json`; module axes/extrinsics inside their breakouts still unmeasured | **[DECIDED provisional]** carrier frame; sensor-to-carrier rotations `[OPEN]` |
| **S** — MPU6050 sensor frame | Die accelerometer/gyro axes; the frame of `ax_g, ay_g, az_g, gx_dps, gy_dps, gz_dps`. | Datasheet axis directions; register burst order X, Y, Z big-endian. Sign/handedness on the delivered module verified on the bench. | Orientation relative to B/C **[OPEN]** |
| **M** — HMC5883L physical sensor frame | Physical x/y/z axes to which the firmware remaps the register order. | Register read order is X, Z, Y (`0x03`–`0x08`); firmware remaps to x, y, z (`src/scaling.cpp`). Axis orientation/handedness checked on the bench. | Orientation relative to B/S/C **[OPEN]** |
| **P** — pointer frame | Pointer rigid body carrying the ArUco marker, the pointer IMU, and the ToF beam axis `u_b^P`. Working origin provisional at the ToF aperture/optical centre, axes parallel to the provisional carrier layout axes; `u_b^P = (0, 0, −1)` out the back board normal **[PROVISIONAL]**. | Defined in [`../pointer/sensing.md`](../pointer/sensing.md) §1/§4: marker datum/lever arm, aperture height, and sensor-die signs are **[OPEN]**, unmeasured |
| **W** — common orientation reference | Shared orientation space of both inertial estimates (gravity vertical; yaw anchored to Earth's field only when calibrated magnetometer heading is valid). Orientation only; no origin or position is implied. | Right-handed; +Z gravity-reaction/up vertical as used by the quaternion convention. A common W is required for the relative rotation below. | **[DECIDED working convention]**; pointer W0 (gravity-aligned, yaw arbitrary) plus host magnetometer yaw correction defined in [`../pointer/sensing.md`](../pointer/sensing.md) §1/§5; exact magnetic sign/handedness match still **[OPEN]** to bench-verify |

### Frame graph and transforms to calibrate

```mermaid
flowchart LR
  W["W: common orientation reference (gravity vertical; heading when mag valid)"]
  S["S: MPU6050 sensor frame"]
  M["M: HMC5883L sensor frame"]
  B["B: carrier board frame"]
  H["H = C: head / camera frame"]
  P["P: pointer frame"]
  W -.->|"R_W<-S (head IMU)"| S
  W -.->|"R_W<-P (pointer IMU + host mag)"| P
  S -->|"R_H<-S [OPEN]"| H
  M -->|"R_H<-M [OPEN]"| H
  B -->|"R_C<-B [OPEN]"| H
  H -->|"camera sees marker: p_P^H"| P
  P -->|"R_H<-P from the two IMUs"| H
```

| Transform | Meaning (maps coordinates from right to left) | Status / how it will be obtained |
|---|---|---|
| `H = C` working identity | Head frame is the camera optical frame; outputs are expressed about the camera optical centre | **[DECIDED]** working reference; lever arm from optical centre to head/ear reference used by the renderer **[OPEN]** |
| `R_C←B`, `t_C←B` | Camera rigid mounting (screws/standoffs) on the carrier | **[OPEN]**, unmeasured; record when fixture/PCB exists |
| `R_H←S` (`= R_C←S`) | IMU sensor axes to head/camera axes; maps gravity and angular rate into H | **[OPEN]**; mechanical estimate plus bench co-registration |
| `R_B←S`, `R_B←M` | Sensor module mounting orientation on the carrier for placement records and CAD/layout lockstep | Carrier placement/orientation (U2/U3 front, rotation 0°) is provisionally recorded in `layout/headpiece-layout.json` and mirrored in the PCB/SolidCraft/Three.js models; the sensor-die axes inside each GY-521/GY-271 breakout remain `[OPEN]` to verify on hardware |
| `R_H←M` | Magnetometer axes to head/camera axes; rotates the field vector into H | **[OPEN]**; mechanical estimate plus field check; not recoverable from the ellipsoid fit alone |
| Pointer marker datum → beam origin; `u_b^P` | Pointer geometry constants needed to express the beam from the detected position | Defined provisionally in [`../pointer/sensing.md`](../pointer/sensing.md) §1/§4: `u_b^P = (0, 0, −1)` out the back normal from aperture plan `(23, 27)` mm; marker datum/lever arm/aperture height **[OPEN]**, unmeasured |
| `t` camera optical centre → head/ear reference | Offset between detection origin and listener origin | **[OPEN]**, unmeasured; enters the rendering distance/angle if significant |

The camera and head IMU are rigidly co-mounted on the carrier, so the camera frame is the head frame once mounted. No frame above other than the working H = C identity is fixed yet. The pointer's marker detection uses calibrated camera intrinsics and distortion; until then `p_P^H` is uncalibrated.

## 2. Head IMU stream and calibration

### What the stream carries

`H1` fields `ax_g, ay_g, az_g` (g), `gx_dps, gy_dps, gz_dps` (deg/s), and `temp_C` (°C) are raw scaled MPU6050 readings in frame S. The headpiece firmware does **no** bias correction, axis remap, temperature compensation, or fusion; its job is sampling on a fixed grid and timestamping. Field order, flags, and parser rules are in [`architecture.md`](architecture.md) §3; the constants are in [`src/config.h`](../../firmware/headpiece/headpiece_sensor_node/src/config.h) and the conversions in [`src/scaling.h`](../../firmware/headpiece/headpiece_sensor_node/src/scaling.h) / [`src/scaling.cpp`](../../firmware/headpiece/headpiece_sensor_node/src/scaling.cpp):

- MPU6050 at I²C `0x68` (`AD0` grounded), `WHO_AM_I` expected `0x68`.
- Accelerometer ±4 g full scale: `g = raw / 8192` (`8192 LSB/g`); gyroscope ±500 deg/s: `dps = raw / 65.5` (`65.5 LSB/dps`); die temperature: `temp_C = raw / 340 + 36.53`.
- 14-byte burst from `0x3B`, big-endian signed 16-bit pairs `ax, ay, az, temp, gx, gy, gz`.
- Configured sample rate 200 Hz (5 ms, `SMPLRT_DIV = 4` with DLPF enabled), DLPF ≈ 94 Hz accelerometer / ≈ 98 Hz gyroscope, emitted at 100 Hz (every two IMU ticks).
- `temp_C` is the MPU6050 die temperature, not ambient or carrier temperature; it is a diagnostic for thermal drift only until a compensation model exists.
- Full-scale clipping has no dedicated flag: values near ±4 g or ±500 deg/s indicate saturation and must not be treated as valid magnitude **[PROPOSED host check; heuristic only]**.
- The firmware is now implemented under `firmware/headpiece/headpiece_sensor_node/` (host tests and arduino-cli compile pass; no hardware run) and emits the `H1,` stream with these field/scale conventions; `src/scaling.cpp` has no calibration. Remaining `[OPEN]` verification: real on-target field order/count, decimal precision, sign formatting, and that no calibration/remap creeps into the firmware on hardware.

### Host-side calibration required before orientation is meaningful

None of this is implemented; methods are **[PROPOSED]** and stay on the host.

1. **Gyroscope zero-rate bias** `b_g` (deg/s, per axis). Estimate per axis from a still window at operating temperature (headpiece stationary; detect with gyro variance and calibrated `‖a‖ ≈ 1 g`), repeat at startup and periodically. Residual bias integrates into yaw/tilt drift; `temp_C` is logged to study thermal dependence. No thermal model exists. Arithmetic illustration only **[CALC]**: residual 0.1 deg/s produces 6 deg of heading error per minute free-running. Gyro sensitivity tolerance and noise are datasheet facts **[DS]**; their delivered values are **[UNMEASURED]**, and no accuracy claims are made.
2. **Accelerometer zero-g offset and scale/cross-axis terms.** The GY-521 raw accelerometer has a large zero-g offset ([`hardware.md`](hardware.md)). Use a six-position static calibration (or multi-position least squares) covering ±X, ±Y, ±Z and solve `a_true = M_a · a_raw + b_a`, with `M_a` a 3×3 diagonal or full matrix. Cross-axis misalignment is not removed by bias-plus-diagonal scale. GY-521 clone variance makes per-unit calibration mandatory; do not reuse another module's constants.
3. **Sensor-to-head/camera rotation** `R_H←S`. Without it gravity cannot be expressed in H and roll/pitch are undefined. Obtain it from mechanical mounting records plus a bench co-registration (see §6); verify that S signs/orientation agree with the accelerometer and gyroscope tests.
4. **DLPF and sampling delay.** The 94/98 Hz DLPF introduces group delay and the burst read is discrete at 200 Hz; the mean of this delay is a latency term to be measured/recorded with the emitter timestamp semantics **[OPEN]**. Do not cancel it by hand-fitting.

### Orientation limits

- Gravity from the calibrated accelerometer anchors **pitch and roll** in H relative to vertical, but only in quasi-static conditions. Head translation, quick head turns (centripetal/tangential acceleration if the IMU is not at the rotation centre), and vibration contaminate the gravity direction; a tilt solution should propagate gyro rotation with slow gravity correction (complementary filter or EKF). The specific filter is **[OPEN]**.
- **Yaw is unobservable from accelerometer + gyro alone.** Integrating the gyro drifts, temperature changes the bias, and any residual yaw error rotates the beam endpoint around the head at range `r`. The head magnetometer is intended to give a heading reference to bound that drift, but raw magnetometer output is not a heading and its calibration/fusion is not implemented (see §3).
- The rendering only needs the beam's direction relative to the head, not an Earth-absolute heading. That relative rotation is built from two orientation estimates — the head's and the pointer's — so each yaw estimate's drift/biases enter the difference. Absolute compass heading cancels algebraically in the relative rotation, but independent yaw errors do not. How the pointer estimates and references its yaw is defined in [`../pointer/sensing.md`](../pointer/sensing.md): onboard gyro+accel Mahony gives gravity-aligned W0 with yaw arbitrary, and the host anchors yaw to the shared W only when pointer magnetometer calibration/heading is valid **[OPEN]** to bench-verify.

## 3. Magnetometer stream and calibration

### What the stream carries

`mx_g, my_g, mz_g` are HMC5883L field components in **gauss** (uncalibrated) in frame M. Firmware and register conventions:

- HMC5883L at I²C `0x1E`; identity `"H43"` at `0x0A`–`0x0C` **[DS]**. If the delivered GY-271 is instead a QMC5883L at `0x0D`, **reject it as a magnetometer** until a dedicated driver/scaling is written: its registers, identity, gain and scaling differ. Firmware probes only to log a hint and must never read a QMC chip as an HMC5883L (`src/config.h`).
- Data burst `0x03`–`0x08` is in register order **X MSB/LSB, Z MSB/LSB, Y MSB/LSB**; firmware remaps to x, y, z (`src/scaling.cpp`). Each value is signed 12-bit two's complement, sign-extended by `hmcSigned12`.
- Gain 1 (`CONFIG_B = 0x20`, ±1.3 Ga range): `gauss = raw / 1090` (`1090 LSB/gauss`). Output rate 75 Hz, one-sample average, continuous mode. New data is therefore available at up to ~75 Hz (not every 10 ms packet; `mag_fresh` and `mag_t_us` repeat behavior are covered in [`architecture.md`](architecture.md) §3).
- Earth's field magnitude is roughly 25–65 µT = 0.25–0.65 gauss (`1 gauss = 100 µT`) **[DS]**. With a hard-iron offset present, raw magnitude need not fall in that band; use it only after offset estimation when checking field scale. Values pinned at the ±12-bit / range limits indicate clipping or a magnet.
- Raw magnetometer output is **not a heading**; calibration and fusion are host-side and not implemented. No heading accuracy is claimed.

### Calibration model and procedure

Hard- and soft-iron distortion are inevitably present in a worn assembly; the linear model in the sensor frame is

`m_cal = A · (m_raw − b)`

where `b` is the hard-iron offset (gauss) and `A` is a 3×3 soft-iron/gain/skew matrix. Then rotate into the head frame with `R_H←M`. An ellipsoid fit of constant-magnitude field samples determines `b` and the shape of `A`, but **cannot determine a rotation of the ellipsoid**: `R_H←M` must come from mechanical mounting and bench co-registration (with `R_H←S`), not from the fit. A global scalar in `A` is also unobservable without the field magnitude; fix it from expected local field magnitude or accept a unit-normalised direction at the cost of losing magnitude validation.

**[PROPOSED] host calibration procedure (not implemented, not run):**

1. Assemble the headpiece in its final worn configuration — carrier, camera, ESP32, cables, and the headphones worn as intended, with the radio/camera powered as they will be — because any static field from these parts is absorbed into `b` only while it stays fixed relative to U3.
2. Record raw `m` (and calibrated accelerometer for attitude checks) while slowly rotating the headpiece through full 3D orientation coverage (all octants, not just yaw), keeping cables from flexing and staying below rates that alias the 75 Hz output.
3. Fit the symmetric quadric `m^T Q m + 2 p^T m = 1` by linear least squares; obtain `b = −Q^{-1} p` and `A` from an eigendecomposition/eigen-square-root of `Q` with the scalar fixed as above. Store `A`, `b`, assembly state, date, and the mounting rotation `R_H←M` separately.
4. Validate on a held-out sweep (magnitude mean, std/mean, min/max), then compute tilt-compensated heading (project the calibrated field onto the horizontal plane using calibrate accelerometer gravity) and compare against a known fixture angle; repeat at different places/head orientations.
5. Disturbance re-check: headphone movement/wear, hand near the headpiece, cable movement, camera streaming on/off, radio activity, and nearby metal; record field-magnitude changes. Recalibrate after any mechanical/electrical change, and reject heading when the residual magnitude departs from its calibrated band **[PROPOSED gating]**.

### Placement and isolation constraints

From [`hardware.md`](hardware.md): mount U3 away from the headphones' magnets and speakers, the camera module body/regulator, the ESP32 module and antenna, USB cables and other current paths, and ferromagnetic fasteners. Nearby current (including ESP32 radio/clock spikes) and moving cables disturb the field. Static materials fixed relative to U3 can be calibrated into `b` only if they truly never move; the headphone drivers cannot be assumed stationary relative to the sensor once worn **[OPEN]**, and at head-fixture scale could dominate the field or saturate the range **[CALC/OPEN]**. Placement is provisionally recorded (`U3` front centre-right below `U2`, layout JSON/PCB), but axis alignment relative to the IMU/camera remains `[OPEN]` — no physical build or calibration exists yet.

## 4. Time association, sampling, and fusion mapping

### Clocks and association

[`architecture.md`](architecture.md) §3–4 is the authority for the H1 format, flags, sentinels, and parser rules; this is the sensing-level summary:

- Two independent USB devices with **no shared hardware clock**: the OV9281 UVC camera and the ESP32 DevKit USB-UART bridge. The Pi host timestamps both on its own monotonic clock.
- ESP32 timestamps `t_us`, `imu_t_us`, `mag_t_us` are monotonic microseconds since boot, extended to 64 bits across the 32-bit `micros()` wrap (71.58 min); they restart at zero on every reset and are not Pi time. `src/clock.*` implements the wrap extension.
- Emission is 100 Hz; the 200 Hz IMU sampling means a new IMU sample is normally available for each packet; magnetometer data arrives at ~75 Hz, so some 100 Hz packets repeat the last magnetic sample and its `mag_t_us`. `imu_fresh`/`mag_fresh` are **age thresholds** (<=20 ms / <=100 ms), not "changed since the last packet"; compare `imu_t_us`/`mag_t_us` with the previous packet to detect a new sample. `-1` means "no sample yet" and must never be subtracted or interpolated across. `seq` increments per packet modulo 2³²; gaps mean loss; a reboot is a `seq` restart plus a new `t_us` epoch and `reset` code.
- **[DECIDED] pairing:** each camera frame is paired on **host receive timestamps** with the nearest fresh IMU sample (or bounded interpolation between adjacent fresh samples). Never subtract ESP32 `t_us` from host time or claim a shared clock; any cross-clock mapping is an estimate with an offset/latency bias and is only justified if measured. Record association age and the raw `seq`/`t_us`/flags for post-hoc analysis.
- Reject pairings where the sensor is not `ok`, not fresh, or the timestamp is the `-1` sentinel; if no sample falls in the association window, mark the frame's head-orientation association invalid rather than holding it silently. On USB reset/reconnect, flush queued samples and filter state (see architecture §4). Marker loss is a separate failure: camera frames without a detection leave `p_P^H` unavailable.

### Exposure and motion

The OV9281 is a **global shutter**, so there is no rolling-shutter skew between rows within a frame; that removes intra-frame geometric distortion. It does not remove:

- **Exposure-duration blur:** the whole frame integrates while the head and pointer move; a long exposure smears the marker and biases the detected centre. Exposure time is **[OPEN]/[UNMEASURED]**.
- **Exposure-to-timestamp latency:** the relationship of the V4L2 buffer timestamp to exposure start/centre/end and the UVC transfer delay is unmeasured **[OPEN]**. Pairing a frame with an IMU sample assumes the frame represents one instant; any offset `δt` while the head turns at angular rate `ω` gives an orientation association error `ω·δt`. Illustrative arithmetic only **[CALC]**: 100 deg/s × 10 ms = 1°. Actual rates and delays are unmeasured; this term belongs in the event/latency stream.
- IMU sample timing: `imu_t_us` semantics (sample trigger, register read, or emission) and the DLPF group delay must be documented by the firmware and measured; until then treat the effective IMU timestamp bias as unknown **[OPEN]**.

### Fusion geometry

The host-side fusion is **[PROPOSED]**, not implemented or validated. With `R_A←B` mapping coordinates from frame B to frame A, and all quantities time-associated at the frame exposure:

1. Head orientation in W: `R_W←H = R_W←S · R_S←H`, where `R_W←S` comes from the calibrated head IMU (gravity + gyro, plus magnetometer when valid) and `R_S←H = R_H←S^T` is the calibrated mounting rotation. The head IMU is in the head frame H only after this extrinsic is applied.
2. Pointer orientation `R_W←P` comes from the pointer stream: onboard `R_W0←P` gravity-aligned with yaw arbitrary, plus host magnetometer calibration/yaw correction `R_W←W0` to the same W (gravity vertical, agreed heading convention; see [`../pointer/sensing.md`](../pointer/sensing.md) §1/§5). Exact magnetic sign/handedness match remains **[OPEN]** to verify.
3. Relative rotation: `R_H←P = R_W←H^T · R_W←P`. This is the two-IMU quantity that turns pointer-frame directions into head-frame directions; absolute compass heading cancels here.
4. Pointer position: `p_P^H` from ArUco marker detection using calibrated camera intrinsics/distortion; if the detected datum is not the beam origin, apply the pointer lever arm defined in [`../pointer/sensing.md`](../pointer/sensing.md) §1/§6 (currently **[OPEN]**/unmeasured — marker datum not yet recorded). The marker's estimated orientation is not used for the beam direction.
5. Beam axis in H: `u_b^H = R_H←P · u_b^P`, with `u_b^P` the ToF beam axis expressed in the pointer frame (provisional `(0, 0, −1)`, out the back normal, per [`../pointer/sensing.md`](../pointer/sensing.md) §1/§4; optical-axis/offset verification **[OPEN]**).
6. Landing point in H: `p_L^H = p_P^H + r · u_b^H`, with `r` the pointer's ToF range, valid only when pointer `tof_ok` is set **and** `range_status == 0` **and** `range_mm`/`range_age_ms` are non-sentinel with acceptable `range_age_ms` (per [`../pointer/sensing.md`](../pointer/sensing.md) §5/§6; `tof_ok` alone does not imply `range_status == 0`).

**Relation to the triangle in [`AGENTS.md`](../../AGENTS.md):** the three points — head origin, pointer, landing point — form a triangle in H. The camera detection provides the head-to-pointer side vector `p_P^H` (length and direction); the ToF provides the pointer-to-landing side `r·u_b^H` along the beam; the relative rotation from the two inertial units supplies the beam direction in H, equivalently the angle at the pointer between the beam and the line back to the head. The vector sum is that same triangle solution. The head's absolute position never appears: moving the head while keeping the relative geometry leaves `H`-frame azimuth, elevation, and distance unchanged. No head-position sensing or inertial dead reckoning exists.

7. Output in H: `d = ‖p_L^H‖`; `az = atan2(p_Lx, p_Lz)`; `el = atan2(−p_Ly, √(p_Lx²+p_Lz²))` (radians in computation, degrees at an interface if the renderer expects degrees — units to be pinned with `audio-rendering`). The azimuth/elevation sign convention above is a **[PROPOSED]** working convention derived from the vision axis convention; agree and record it once with the renderer.

**Failure behavior:** marker outside the camera field of view (or failed detection) ⇒ `p_P^H` is unobserved ⇒ the landing point is unavailable; the IMUs cannot substitute for position, and the fusion must report "pointer position unavailable" rather than holding a landing point indefinitely. Stale/failed head IMU ⇒ head orientation invalid/stale; stale/failed magnetometer ⇒ continue IMU-only where possible and mark yaw unanchored. Global shutter and 120° FOV are camera properties **[U]**; usable tracking cone within the FOV, calibration, and latency are **[OPEN]**.

## 5. Error sources and propagation (analysis; no measurements)

No error budget is measured yet. The first-order chain is

`δp_L ≈ δp_P + δr·u_b + r·(δθ × u_b)`,

where `δp_P` is pointer-position error in H, `δr` the range error, and `δθ` the relative-orientation error in H (from gyro/accel/magnetometer calibration, extrinsics, and timing). Lateral components of `δp_L` become azimuth/elevation error, radial components distance error. Near the optical axis, `δaz ≈ δp_L,lateral / d`; off-axis the sensitivity rises as the geometry compresses.

| Source | Mechanism | First-order effect | Status |
|---|---|---|---|
| Marker detection noise | Centroid/PnP pixel noise, perspective foreshortening, wide-angle distortion; grows with distance and off-axis angle | Lateral `δp ≈ Z·σ_px/f`; depth error grows faster with `Z`; offsets the beam origin | **[UNMEASURED]**; calibrate intrinsics/distortion; marker size/print **[OPEN]** |
| Camera–head / camera–IMU extrinsics | Uncalibrated mounting rotation and translation | Fixed bias in `p_P^H` and in mapping head orientation/field into H | **[OPEN]** |
| Head gyro bias, temperature, noise | Uncorrected zero-rate offset and random walk; residual after calibration | Roll/pitch drift; relative yaw error rotates beam endpoint by ≈ `r·δψ` | **[UNMEASURED]** |
| Head accel calibration / linear acceleration | Zero-g offset, scale/cross-axis; head translation/rotation acceleration; vibration; DLPF delay | Contaminates gravity direction → pitch/roll and gyro correction → beam direction at range `r` | **[UNMEASURED]** |
| Pointer IMU / beam-axis calibration | Pointer yaw drift, orientation estimate and `u_b^P`, marker-to-beam lever arm | `r·δθ` lateral error at landing point | Pointer-owned; no measurements here |
| ToF range accuracy | Sensor ranging error, surface/material reflectance, beam divergence | `δr` directly along the beam, hence distance and radial position | Pointer-owned; no measurements here |
| Magnetometer distortion | Hard/soft iron, nearby magnets/currents, headphones, cables | Heading bias/drift if used for head yaw; propagates into relative yaw | Placement/calibration required; **[OPEN]** |
| Clock/timing association | Separate clocks; UVC exposure+transfer latency; UART/USB buffering; filter delay | `ω·δt` orientation error during turns plus `δp` at the exposure instant | **[UNMEASURED]**; illustrative 100 deg/s × 10 ms = 1° **[CALC]** |
| Marker FOV loss | 120° FOV cone (axis convention to confirm) | `p_P^H` unobserved → no landing point | By design; no IMU substitute |
| Mechanical flex | Compliance between camera, IMU, magnetometer, and head mount | Time-varying extrinsics; biases and drift that calibration cannot remove | Co-mount requirement **[U]**; unmeasured **[OPEN]** |

Illustrative arithmetic only **[CALC]**, not measured accuracy: at range `r = 3 m`, a 1° relative-direction error displaces the landing point laterally by `3 m × 0.01745 ≈ 52 mm`; with an illustrative 1280-px-wide image and a 120° horizontal FOV (`f ≈ 370 px`), 1 px of marker-centroid noise at `Z = 2 m` is `≈ 5.4 mm` lateral (FOV axis convention and actual intrinsics **[OPEN]**). These numbers only show how the error sources scale; none are targets or measured results.

## 6. Data-quality and acceptance checks

**None of these have been run** (no hardware, firmware emitter, or host fusion exists). They are **[PROPOSED]** deterministic offline checks and bench measurements; pass thresholds marked "tentative" require agreement with `hci-research` and a measured baseline before becoming requirements.

### 6.1 Identity, interface, and offline checks

- [ ] **Delivered chip identity:** read MPU6050 `WHO_AM_I == 0x68` and HMC5883L identity `"H43"`; if `0x0D` responds instead of `0x1E`, record the QMC5883L clone and stop using magnetometer data paths until a dedicated driver exists. The headpiece sensors sit on the **ESP32's** I²C bus, not the Pi's, so a host `i2cdetect` is not applicable; use the firmware boot `#` logs and the **`@STATUS`** console command (implemented; `@REBOOT` also exists) when hardware is available. Confirm `AD0` at 0 V and record pull-up measurements per [`hardware.md`](hardware.md).
- [ ] **H1 contract conformance:** verify 100 Hz emission, `H1,` prefix, the 17-field order of [`architecture.md`](architecture.md) §3, signed decimal formatting, `flags` bits 4–7 zero, reserved-bit tolerance, strict rejection of wrong field counts/non-numeric tokens, `-1` sentinel handling, and `seq` wrap. The firmware implements age-based `imu_fresh`/`mag_fresh` (<=20 ms / <=100 ms) and repeats the last `mag_t_us` while no newer magnetometer sample is ready; compare those definitions against the emitted stream on hardware.
- [ ] **Firmware golden-vector unit tests (offline, deterministic):** the host test suite now exists (`test/test_headpiece.cpp`, 107 checks, 0 failures) and covers `MicrosClock` wrap/deadline skipping, MPU/HMC scaling and X/Z/Y remap, packet/header/flags formatting and throughput sanity against `src/config.h`. It does **not** cover the `.ino` state machine: freshness age thresholds, flag combination from runtime sensor state, all-zero MPU reconfiguration/retry counters, console buffer/overflow, or `@STATUS` output. Add pure-module extraction/tests for those state-machine paths and verify on hardware.
- [ ] **Host parser tests on synthetic H1 streams:** malformed/truncated lines, non-numeric tokens, `-1` timestamps, `ok = 0`, stale windows, `seq` gap and wrap, reboot/epoch change and `reset` code, reserved flags set. Assert that no malformed input crashes or stalls the reader and that invalid samples are never paired.

### 6.2 Axis, sign, and mounting checks (bench)

- [ ] **Static tilt (accelerometer):** place the headpiece in a known level orientation with the camera forward; record which axis reads +1 g and with what sign. Turn it ±90° about each head axis in turn; verify the expected axis permutation/sign and gravity magnitude. This validates S→H mapping, signs, and the calibrated offset/scale.
- [ ] **Gyro sign/axis:** rotate the headpiece about each axis in a known direction; verify the sign and axis against the right-hand convention and against the change in the gravity vector read by the accelerometer (integrating gyro over a known quarter turn). This validates gyro signs/axis mapping and catches swapped axes; it is not a precision accuracy test.
- [ ] **Magnetometer axis/sign:** after bias/scale calibration and with accelerometer tilt known, yaw the headpiece ±90° about vertical and check the horizontal field vector rotates in the expected sense with consistent handedness; compare with a reference compass/known field direction to confirm the candidate `R_H←M`. Do this before trusting any heading.
- [ ] **Rigid-mount check:** verify camera, IMU, magnetometer, and head fixture are rigid; apply gentle torque/flex and confirm no measurable orientation shift in the co-registration residual (record the result rather than assuming zero).

### 6.3 Calibration residual checks and tentative targets

Record the fitted parameters (`b_g`, `b_a`, `M_a`, `A`, ellipsoid `b`, `R_H←S`, `R_H←M`, camera intrinsics) with units, date, firmware hash, and assembly state. On a held-out static set and a held-out rotation set, report the residual numbers below. Targets are **tentative [PROPOSED]**, not requirements and not results:

| Check | Metric | Tentative target (to agree with `hci-research`; none verified) |
|---|---|---|
| Accelerometer, six-face static | max `|‖a_cal‖ − 1 g|` across faces | ≤ 0.01 g |
| Gyroscope, still hold after bias calibration | per-axis mean residual rate; also report std | ≤ 0.05 deg/s |
| Static tilt vs fixture reference | roll/pitch error in H | ≤ 1° |
| Camera–IMU rotation co-registration | RMS residual angle over test rotations | ≤ 1° |
| Magnetometer magnitude, held-out sweep | `std(|m_cal|)/mean(|m_cal|)` | ≤ 2% (report peak-to-peak too) |
| Magnetometer tilt-compensated heading | error vs fixture/known angle, undisturbed | ≤ 3° |
| Timing association | measured offset/jitter; resolved exposure-to-timestamp latency | record; target set after first measurement |
| Marker position | error vs tape-measured coordinates at 0.5/1/2/3 m and near FOV edge | record; target set after first measurement |

### 6.4 Camera, magnetometer, and timing bench measurements

- [ ] **UVC enumeration and intrinsics:** on the Pi host, `v4l2-ctl --list-devices` and `v4l2-ctl --list-formats-ext` (bind stable nodes from `/dev/v4l/by-id/` and `/dev/serial/by-id/`); record actual format, resolution, delivered frame rate, and bandwidth per [`architecture.md`](architecture.md) §2. Calibrate camera intrinsics and distortion with a checkerboard or ArUco board; record reprojection error and coverage; verify no camera cable/conductor continuity to ESP32/carrier rails.
- [ ] **Camera–IMU co-registration:** rotate the headpiece in a fixture through known rotations while viewing a marker; compare camera-observed movement with IMU-propagated rotation mapped by candidate `R_H←S`; also check that the gravity vector mapped into C agrees with the fixture vertical. Report residual angle; repeat with the headpiece worn/moving if a fixture exists. This measures the extrinsic not derivable from any one sensor.
- [ ] **Tracking cone and detection noise:** test ArUco detection at known distances/angles across the 120° FOV, static and while moving the pointer/head; record detection rate, PnP position error vs tape, and dropout near the FOV edge; verify global-shutter behaviour (no marker skew during fast motion) separately from exposure blur. Camera mounting pitch/aperture relative to the face **[OPEN]**.
- [ ] **Magnetometer magnitude, update, and disturbance:** before calibration check for clipping at range limits and count data-ready cadence (~75 Hz); after ellipsoid calibration (in the final worn assembly) report `b`, `A`, residual magnitude stats on calibration and held-out sweeps. Run disturbance sweeps over distance to headphones/speakers, camera streaming on/off, ESP32 radio on/off, cable position, and hand: record field and heading changes and use them to drive placement.
- [ ] **Timing, drift, and latency:** capture ≥10 min of `t_us`, `imu_t_us`, `mag_t_us`, `seq`, flags with host receive timestamps; assert monotonic non-decreasing hosts+timestamps, measure inter-sample intervals, count gaps/malformed/reset events, and test USB disconnect/reconnect and device reboot handling. Optionally run past 71.58 min to exercise the `micros()` wrap. Estimate ESP32-vs-host clock offset/drift by regression for diagnostics only (not for pairing). Measure host serial receive timestamp jitter, UVC frame-age/dequeue latency, and effective exposure-to-timestamp offset; record per-stage latency distributions in the event stream. All are **[UNMEASURED]** initially.
- [ ] **End-to-end bench validation (once fusion exists):** with pointer aimed at known targets while the head turns, compare reported `(az, el, d)` against ground truth (tape/fixture/marker targets) static and dynamic; report error with units and test conditions, plus failure cases (marker FOV loss, stale IMU, magnetometer disturbance, USB reset). Also run synthetic-data unit tests of the landing-point formula at axis and near-FOV-edge cases, injecting the bias/drift/noise terms above to check sensitivity; none run.

## 7. Open items and coordination

- **Hardware/fixture [OPEN]:** a provisional 96 × 48 mm carrier layout/PCB and SolidCraft/Three.js model exist (CAM1 front-left, U2/U3 front centre-right, U1 back-right, H1–H8), but no physical build/fixture exists; camera module dimensions and mounting pattern are assumed, and camera orientation relative to the face, camera–IMU–carrier extrinsics, magnetometer axis alignment, head/ear-to-camera lever arm, and all heights await measurement. Do not present any provisional placement as measured.
- **Host calibration/fusion [OPEN]:** unimplemented. Any filter choice (complementary or EKF for roll/pitch; magnetometer heading fusion; relative-rotation fusion with the pointer; FOV/quality gating) is a future implementation decision; the formulas above are the target contract, not a validated algorithm.
- **Firmware contract sync [OPEN]:** `architecture.md` now matches the implemented H1 emitter's field count/format, age-based freshness (`imu_fresh` <=20 ms, `mag_fresh` <=100 ms), repeated `mag_t_us` on repeated magnetometer samples, retention of last valid values/timestamps across failed reads, and the `@STATUS`/`@REBOOT` diagnostic path. Still verify on hardware: actual `imu_t_us`/`mag_t_us` capture points, `mag_t_us` repetition, emitted formatting, and I²C identity/bring-up diagnostics. The H1 names `ax_g`/`mx_g` use the same `_g` suffix for g and gauss — keep units separate in host code.
- **Pointer contract [sync]:** [`../pointer/sensing.md`](../pointer/sensing.md) now defines the pointer P frame provisionally (working origin at the beam aperture, `u_b^P = (0, 0, −1)` out the back normal), the W0→W convention (gravity vertical; onboard Mahony gyro+accel only, raw magnetometer streamed, host calibration/yaw correction to shared W), and the pointer marker/lever-arm/beam-origin constants. Still **[OPEN]**: magnetic yaw sign/handedness match between head and pointer, all pointer extrinsics/lever-arm/aperture-height measurements, and hardware verification (pointer firmware is landed/host-tested/compiled, not hardware-run; confirm P1 flags/format/timing on the physical board).
- **Renderer interface [OPEN]:** pin azimuth/elevation sign conventions, units (degrees vs radians), coordinate axes (`+Y` down working convention vs renderer's up convention), and the update/age fields with `audio-rendering`; the transform between H axes and the renderer frame should exist in one place.
- **User/hci-research [OPEN]:** acceptable angular error, distance error, latency, and update rate for the head-tracking loop are not set; the tentative calibration residual targets in §6.3 need their sign-off after a baseline measurement. All accuracy/latency figures remain unknown until the bench checks are run.
- **Not verified:** no item in §6 has been performed; no calibration, chip identity, UVC mode, or sensor measurement has been confirmed on hardware.

## 8. Companion records

- [`hardware.md`](hardware.md) — component selection, pin map/netlist, module identification, magnetometer placement/isolation constraints, and hardware bring-up checklist.
- [`architecture.md`](architecture.md) — H1 contract, USB topology, clock/pairing decisions, latency budget, and flashing path.
- [`../../firmware/headpiece/headpiece_sensor_node/`](../../firmware/headpiece/headpiece_sensor_node/) — firmware source; constants in [`src/config.h`](../../firmware/headpiece/headpiece_sensor_node/src/config.h), scaling in [`src/scaling.cpp`](../../firmware/headpiece/headpiece_sensor_node/src/scaling.cpp), wrap extension in [`src/clock.cpp`](../../firmware/headpiece/headpiece_sensor_node/src/clock.cpp).
- [`../pointer/hardware.md`](../pointer/hardware.md) — pointer board reference for the shared GY-521/GY-271 modules; pointer sensing/geometry contract in [`../pointer/sensing.md`](../pointer/sensing.md).
- [`AGENTS.md`](../../AGENTS.md) — project split and the head-frame triangle definition; [`electronics/headpiece/AGENTS.md`](AGENTS.md) — headpiece constraints.
