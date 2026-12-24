# Headpiece firmware

Source code for the headpiece ESP32 binary lives under [`headpiece_sensor_node/`](headpiece_sensor_node/), with the protocol and bring-up notes in [`README.md`](README.md). The implementation is provisional, host-tested and compiled for the target board, but **not yet flashed or verified on physical hardware**.

- The headpiece ESP32 is a 30-pin ESP32 DevKit V1 (`esp32:esp32:esp32doit-devkit-v1`, Arduino core 3.3.12). Its USB connector goes to the onboard USB-UART bridge (460800 8N1), not native USB.
- Sensors are the same as the pointer's: GY-521 / MPU6050 (`0x68`, `AD0` grounded) and GY-271 / HMC5883L (`0x1E`, verify against QMC5883L clones at `0x0D`), sharing I²C SDA GPIO21 / SCL GPIO22 at 400 kHz on the DevKit's 3V3 rail.
- Sample the head IMU on a fixed 200 Hz clock and poll the magnetometer for ready data (up to ~75 Hz); emit timestamped raw scaled samples as `H1,...` lines at 100 Hz. Keep boot, status and console output on `#` lines and leave calibration, frame remapping and fusion on the host. The firmware does no bias correction, fusion, NVS calibration, networking or audio.
- The OV9281 camera is a USB UVC device with its own direct USB cable to the Pi host. It has no electrical connection to the ESP32 and is **not** read, processed or forwarded by this firmware.
- The board is flashed from the Pi over the ESP32's USB link (`arduino-cli`, profile `headpiece-sensor-node` or FQBN `esp32:esp32:esp32doit-devkit-v1`). Keep build outputs (`dist/`, `build/`) gitignored and never commit exported binaries.
- Validate changes with the host unit tests (`g++` on `test/test_headpiece.cpp`) and an `arduino-cli compile` for the 30-pin DevKit; report compile/test results separately from any hardware run.
- Update this directory's README, `firmware/AGENTS.md` references (via the orchestrator), and the headpiece architecture/hardware records in lockstep when the pin map, protocol, rates or build flow changes.
