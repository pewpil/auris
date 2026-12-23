# Headpiece electronics

The headpiece carries the camera, the head inertial measurement unit, the magnetometer, and an ESP32. It has no audio hardware. Headpiece wiring diagrams, schematics, PCB layouts, and related board files live here.

## Current selected components

- **Camera:** OV9281 USB camera module — 1 MP, 1280 × 720, 120 fps, global shutter, 120° field of view. Selected for motion-robust marker capture (global shutter) and a wide tracking cone (120° FOV).
- **Head IMU:** head inertial measurement unit (part to be recorded when the headpiece design is specified).
- **Magnetometer:** GY-271 HMC5883L 3-axis magnetometer module (3–5 V) — the same module selected for the pointer. Shares the I²C heading-sensor role on the headpiece; verify the delivered chip (HMC5883L `0x1E` vs QMC5883L clone `0x0D`), pull-ups, and address against the head IMU. Magnitude calibration (hard-/soft-iron) and placement away from magnets/current paths are required; keep it away from the IMU and other ferromagnetic parts.
- **MCU:** ESP32 board; specific module/variant is not pinned.
- **Audio:** none on the headpiece; headphones are passive and driven by the host through the USB audio dongle.

Open interface items:
- The OV9281 is a **USB camera module**; its USB routing (direct to the host USB port vs through the headpiece ESP32/USB path), connector, bandwidth, and latency are to be confirmed for the headpiece hardware design.
- The magnetometer's I²C bus/pull-up arrangement and mount orientation relative to the head IMU are to be confirmed.

## Behavior and constraints

- The camera looks forward and sees the ArUco marker on the pointer. The known marker size and mounting offset give the pointer's position in the camera frame, which is the head frame because the camera is rigidly mounted on the head; the same detection yields the head-to-pointer distance. The 120° FOV widens the cone in which the pointer marker can be tracked; the global shutter avoids motion distortion while the pointer/head move.
- The inertial measurement unit measures the head orientation; the added magnetometer provides a heading reference for the head. Tracking and fusion stay on the Raspberry Pi host, not on the headpiece.
- The marker's orientation is not used for the beam direction: the inertial units supply orientation and the marker supplies position.
- Keeping the compute and audio hardware off the headpiece is deliberate; the headpiece stays a sensing and transport device.
- The USB link is deliberate for low camera-to-sound latency; the USB version or connector and the ESP32 module or variant are not pinned. The camera stream is the heaviest link in the system and its interface/latency budget must be verified as part of the headpiece design.

## 3D model lockstep

When the headpiece layout is designed, maintain its SolidCraft 3D model/renders under this directory and its dashboard Three.js model in lockstep with the headpiece schematic, wiring/netlist, PCB layout and component placement, camera/IMU/magnetometer mounting, fields of view, and mechanical/ergonomic records. Component positions, sides, orientations, and connectors in the models must reflect the wiring-driven PCB placement. Update the electronic design files, SolidCraft model/renders, and dashboard scene geometry/readouts/design records/tests in the same task whenever that geometry or placement changes; record provisional assumptions and do not present visualization as measurement authority.
