# Firmware

This directory holds the source code for the binaries flashed onto the ESP32 boards, under `pointer/` and `headpiece/`. Each board directory has its own `AGENTS.md` with board-specific details.

- Both boards are ESP32 microcontrollers, not Linux-class computers. They sense, timestamp, and send over USB; tracking, fusion, and binaural rendering remain on the Raspberry Pi 5 host.
- Keep sampling and timestamps tied to a fixed clock and keep the USB streams clean.
- Both firmware trees are provisional: host tests and target compilation are evidence, but neither binary has been flashed or verified on physical hardware. Keep that evidence class explicit and report hardware checks separately.
- The system codebase lives on the Pi and the boards are USB devices of it, so firmware is built and flashed from the host over the USB links, not from a separate development machine.
- The ESP32 module or variant and the USB version or connector are not pinned. Do not add audio hardware or audio processing to the board firmware.
