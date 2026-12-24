#!/usr/bin/env bash
# Build the pointer sensor-node firmware.
#
# Outputs the application image and companions into dist/ (gitignored). Flash
# from the Raspberry Pi over the pointer board's USB-UART link with:
#   arduino-cli upload --profile pointer-sensor-node --port /dev/ttyUSB0
# (the actual port depends on host enumeration; the pointer is a direct USB
# device of the host, and this same USB link carries its P1 stream and console).
#
# Inputs:  the sketch and src/ in this directory.
# Outputs: dist/pointer_sensor_node.ino.bin and companion images.
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p dist
arduino-cli compile --profile pointer-sensor-node --output-dir dist
ls -lh dist/*.bin
