# Electronics

This directory holds everything about the pointer and headpiece electronics: wiring diagrams, schematics, PCB layouts, and related board design files. Board-specific files live under `pointer/` and `headpiece/`; read each child `AGENTS.md` before working there.

- The pointer board carries the time-of-flight sensor, the inertial measurement unit, the button, and the ESP32 that times them.
- The headpiece board carries the camera, the head inertial measurement unit, and an ESP32, with no audio hardware.
- Both boards connect directly to the compute unit by USB. The compute unit is a Raspberry Pi 5 with a USB audio dongle; the dongle only provides the stereo audio port for the worn headphones.
- The boards sense and send; ArUco tracking, fusion, and binaural rendering run on the compute unit. Neither board is a Linux-class computer.
- The USB links are deliberate: the headpiece link carries the camera feed and head IMU samples, the pointer link carries its measurements and is also used to flash the pointer, and the camera feed's latency sits on the headpiece link.

## Board design constraints

- The ESP32 module and variant used on each board are not pinned; both boards are ESP32 designs, but the specific module is not fixed.
- The USB version and connector on each board are not pinned; both links are USB.
- The USB audio dongle part is not pinned; only the stereo audio port it presents is fixed by the requirement.
- The audio-interface buffer latency is typically one to three milliseconds, is not yet measured, and belongs in the in-study event stream.

Hardware work is owned by `embedded-hardware` (see `.opencode/agents/embedded-hardware.md`); use the KiCad and PCB skills assigned to that role for board capture, layout, and checks.
