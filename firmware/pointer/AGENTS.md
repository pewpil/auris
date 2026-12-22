# Pointer firmware

Source code for the pointer ESP32 binary lives here.

- Time the time-of-flight ranging, read the pointer inertial measurement unit, handle the button, and send timestamped measurements to the compute unit over USB.
- The button gates the measurement: keep the measurement live only while it is held.
- Keep ranging on a fixed clock. The pointer ESP32 fuses the pointer's own orientation onboard and sends a conclusion; heavier fusion and rendering stay on the Pi.
- The pointer board is a USB device of the compute unit and is flashed from the Pi over that USB link.
