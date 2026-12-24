#!/usr/bin/env bash
# Build the headpiece sensor-node firmware.
#
# Outputs the application image and companions into dist/ (gitignored). Flash
# from the Raspberry Pi over the ESP32 board's USB-UART link with:
#   arduino-cli upload --profile headpiece-sensor-node --port /dev/ttyUSB0
# (the actual port depends on host enumeration; the OV9281 camera is its own
# USB device and is not programmed by this script).
#
# Inputs:  the sketch and src/ in this directory.
# Outputs: dist/headpiece_sensor_node.ino.bin and companion images.
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p dist
arduino-cli compile --profile headpiece-sensor-node --output-dir dist
ls -lh dist/*.bin
