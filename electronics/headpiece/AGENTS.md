# Headpiece electronics

The headpiece board carries the head inertial measurement unit, the magnetometer, the OV9281 USB camera module, and an ESP32, with **no audio hardware**. Headpiece wiring, schematic, PCB, mechanical layout, and 3D model records live here. The camera looks forward and sees the ArUco marker on the pointer; the IMU and magnetometer measure head orientation and heading.

## Current components

| Component | Part | Notes |
| --- | --- | --- |
| MCU | **30-pin ESP32 DevKit V1** (ESP32-WROOM-32 class, USB-UART bridge) | Same board/pinout as the pointer. Physical pinout verified from the supplied image: horizontal antenna-left/USB-right top row `D23,D22,TX0,RX0,D21,D19,D18,D5,GPIO17,GPIO16,D4,D2,D15,GND,3V3`; bottom row `EN,GPIO36,GPIO39,D34,D35,D32,D33,D25,D26,D27,D14,D12,D13,GND,VIN` (U1 on B.Cu row y=12.57 pads15..1 EN..VIN; row y=35.43 pads30..16 D23..3V3). Footprint corrected 180° to physical rows; pad numbers/nets retained (pad1 net name keeps old `VN` label; silkscreen VIN). Current design uses SDA=GPIO21 (pad26), SCL=GPIO22 (pad29), 3V3 pad16, GND pads 2/17. Flashed from the Pi over its own USB link. |
| Head IMU | **GY-521 / MPU6050 breakout** (same as pointer) | 3-axis accelerometer and gyroscope; `AD0` grounded → I²C `0x68`; shares GPIO21/22. Large raw accel offset requires host-side calibration. |
| Magnetometer | **GY-271 / HMC5883L** (same as pointer) | 3-axis compass at `0x1E`; shared I²C; verify delivered chip against QMC5883L clones (`0x0D`). Orientation/calibration host-side; placement away from magnets/currents. |
| Camera | **OV9281 USB UVC camera module** (1 MP, 1280×720, 120 fps, global shutter, 120° FOV) | **Mechanically** screwed/standoff-mounted on the carrier front; **no electrical connection** to the ESP32 or carrier rails. Its own USB-C cable goes directly to the Pi 5 host. The ESP32 never reads or forwards camera frames. |
| Passives | 2 × 100 nF decoupling, 1 × 100 µF bulk, 2 × 4.7 kΩ DNP pull-ups | C1/C2 at U2/U3; C3 bulk near U1 3V3; R1/R2 pull-up footprints from +3V3 to SDA/SCL, **DNP by default** until the module pull-ups are measured. |
| Audio / hub / external 5 V / laser | **None** | Headphones are passive, driven from the host's USB audio dongle. No hub on the board; two direct host USB links (camera and ESP32). |

The architecture deliberately does not pin the ESP32 module family, USB versions/connectors, audio dongle part, or audio-interface buffer latency; the current carrier layout uses the 30-pin DevKit V1 and two direct USB connections. Camera module board dimensions/mounting pattern are **assumed** (common 25×25 mm class, 20×20 mm M2 holes, lens centered, USB-C on the -x edge) until the delivered module is measured.

## Wiring and pin map (30-pin DevKit V1)

- I²C `SDA`: GPIO21 (right row, silkscreen `SDA`) → U2 `SDA`, U3 `SDA`, R1.2 (DNP).
- I²C `SCL`: GPIO22 (right row, silkscreen `SCL`) → U2 `SCL`, U3 `SCL`, R2.2 (DNP).
- `+3V3`: U1 `3V3` → U2/U3 `VCC`, C1–C3, R1.1/R2.1 (DNP). Never feed from a battery or 5 V.
- `GND`: U1 `GND` pads (2, 17) → U2 `GND` and `AD0` (grounds AD0 → `0x68`), U3 `GND`, C1–C3. R1/R2 are **not** on GND.
- Unused U1/U2/U3 pins are no-connect; `TX0`/`RX0` belong to the onboard USB-UART bridge and are not routed to peripherals; GPIO2 is the onboard LED only.
- No nets touch CAM1; its footprint has only four Ø2.2 mm NPTH camera mounting holes H5–H8 (with 2.5 mm copper-free rings on both copper layers for electrical isolation). Board mounting holes H1–H4 are Ø2.8 mm NPTH that take the four M2.5 casing bolts. The provisional casing adds integral left/right strap keepers (22 × 4 mm slots); the strap itself is not modeled/tested.
- Authoritative wiring/netlist and bring-up checklist: [`hardware.md`](hardware.md). Schematic/PCB verification: [`pcb-design.md`](pcb-design.md). Interface/timing: [`architecture.md`](architecture.md). Sensing/calibration contract: [`sensing.md`](sensing.md).

## Layout, PCB, firmware, and 3D lockstep

- Canonical provisional geometry: [`layout/headpiece-layout.json`](layout/headpiece-layout.json), explained in [`layout/headpiece-layout.md`](layout/headpiece-layout.md), with printable 1:1 mockup and `layout/check_layout.py`. The KiCad 10 project is `headpiece.kicad_pro/.kicad_sch/.kicad_pcb/.kicad_sym`, local libraries in `headpiece.pretty/`, and reproducible checks in `check_pcb.py` (includes the independent physical U1 pinout check, the 2.5 mm copper-free `CAM_RING_H5..H8` rings on both layers around the camera mounting holes, and pour-to-edge clearance).
  - **96 × 48 × 1.6 mm** 2-layer FR4 carrier: front (`F.Cu`, +z) = camera/outward side; back (`B.Cu`, -z) = head side.
  - Front: CAM1 camera mount zone x7.5..32.5, y11.5..36.5; U2 head IMU at (58, 13.5); U3 magnetometer at (58, 34.5); C1 at (49.11, 24.25); C2 at (52.92, 45.5); C3 at (41, 6); DNP R1/R2 at (72, 3.5)/(72, 7.5).
  - Back: U1 ESP32 at (66, 24), USB feature at +x; antenna keep-out x37..46.5, y10..38 on both layers.
  - Holes: H1–H4 Ø2.8 at (5,5),(91,5),(5,43),(91,43); H5–H8 Ø2.2 camera holes at (10,14),(30,14),(10,34),(30,34).
- 3D models under `layout/solidcraft/` (uncased `headpiece-assembly.sc` with 23 bodies, `headpiece-casing.sc` with 10 bodies, and `headpiece-cased-assembly.sc` with 33 separate bodies; `.step`/`.stl`/renders) and the dashboard `/headpiece` Three.js view in `dashboard/src/` plus its `.superdesign/` design source and tests follow this layout in lockstep. Model component sets, sides, positions, and camera mounting/direct-USB separation must match the PCB/layout; update them together whenever geometry changes.
- **Provisional casing:** two shells `Case_Front` (camera side; Ø26 camera aperture, left camera-USB opening, and **two integral side strap keepers** with 22 × 4 mm slots for a ~20 mm elastic head strap) and `Case_Back` (head side; right ESP32-USB opening), split at Z=0.8, outer 102 × 54 mm with 2 mm walls, bolted through H1–H4 with 4× M2.5 hex bolts/nuts (standard hardware; only the two shells are intended to 3D print). Strap itself is not modeled/fit-tested; material/process/tolerances and all heights are provisional. No separate head fixture is designed; the strap keepers are the attachment feature.
- Firmware lives in [`../../firmware/headpiece/`](../../firmware/headpiece/): fixed-clock 200 Hz IMU sampling, ~75 Hz magnetometer ready polling, 100 Hz `H1,` telemetry over USB serial at 460800 8N1; no fusion/calibration/camera/audio/network code on the ESP32.
- Working rules: hardware owned by `embedded-hardware`, firmware by `embedded-firmware`, sensing contract by `sensing-fusion`; report assumptions (`[ASSUME]`) and unverified items (`[OPEN]`) explicitly. Do not present provisional layout heights/blockouts as measurements or fabrication authority; verify delivered modules, pull-ups, chip identity, camera UVC/bandwidth, and physical fit before building.
