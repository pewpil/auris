# Electronics

This directory holds everything about the pointer and headpiece electronics: wiring diagrams, schematics, PCB layouts, and related board design files. Board-specific files live under `pointer/` and `headpiece/`; read each child `AGENTS.md` before working there.

- The pointer board carries the time-of-flight sensor, the inertial measurement unit, the magnetometer GY-271 (HMC5883L), the button, and the ESP32 that times them.
- The headpiece carries the OV9281 USB camera module (1 MP, 1280 × 720, 120 fps, global shutter, 120° FOV), the head inertial measurement unit (GY-521 / MPU6050, same as pointer), the magnetometer GY-271 (HMC5883L, same as pointer), and an ESP32, with no audio hardware.
- The OV9281 camera is a USB UVC device and connects directly to the host by its own USB cable; it is mechanically attached to the headpiece carrier PCB (screwed/standoffs) with no electrical connection to the ESP32 or carrier rails. The headpiece ESP32 has its own direct USB link for sensor samples and flashing. The pointer connects by its own direct USB link.
- The host is a Raspberry Pi 5 with a USB audio dongle; the dongle only provides the stereo audio port for the worn headphones.
- The boards sense and send; ArUco tracking, fusion, and binaural rendering run on the host. Neither board's ESP32 is a Linux-class computer.
- The USB links are deliberate: the headpiece has two direct USB connections to the host — the camera's UVC feed and the ESP32's timestamped head IMU + magnetometer samples — the pointer carries its measurements and is also flashed over USB, and the camera feed's latency sits on the camera's direct USB link.
- Keep each board's SolidCraft 3D model/renders and its dashboard Three.js model in lockstep with that board's schematics, wiring/netlist, PCB layout and component placement, and mechanical/ergonomic records. Component sets, sides, positions, orientations, and connectors in the models must reflect the wiring-driven PCB layout, not a separate visual arrangement. Update them together in the same task whenever the electronic geometry or placement changes; report provisional assumptions instead of presenting 3D visuals as fabrication or measurement authority.

## Board design constraints

- The ESP32 module and variant used on each board are not pinned by the architecture; both boards are ESP32 designs, and the current pointer and headpiece carrier boards both use a 30-pin ESP32 DevKit V1.
- The USB versions and connectors are not pinned; all links are USB (the headpiece uses two direct host USB cables: camera and ESP32).
- The USB audio dongle part is not pinned; only the stereo audio port it presents is fixed by the requirement.
- The audio-interface buffer latency is typically one to three milliseconds, is not yet measured, and belongs in the in-study event stream.

Hardware work is owned by `embedded-hardware` (see `.opencode/agents/embedded-hardware.md`); use the KiCad and PCB skills assigned to that role for board capture, layout, and checks.
