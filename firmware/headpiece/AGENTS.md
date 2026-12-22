# Headpiece firmware

Source code for the headpiece ESP32 binary lives here.

- Read the camera feed and the head inertial measurement unit, and send both to the compute unit over USB.
- Do not run ArUco tracking, fusion, or audio rendering on the ESP32; those stay on the compute unit.
- The camera's view of the pointer's ArUco marker supplies pointer position in the head frame; the head IMU supplies head orientation. Keep camera frames and inertial samples time-ordered for the Pi.
- The headpiece output path is USB; the USB version or connector and ESP32 module or variant are not pinned. The board is flashed from the compute unit.
