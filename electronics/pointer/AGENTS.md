# Pointer electronics

The pointer board carries the time-of-flight sensor, the inertial measurement unit, the button, and the ESP32 that times them. Pointer wiring diagrams, schematics, PCB layouts, and related board files live here.

- The time-of-flight sensor emits an invisible infrared beam and measures the distance to the nearest surface along it. The pointing line and the measuring line are one; there is no visible laser or dot.
- The inertial measurement unit measures the pointer's orientation in three dimensions and turns the range into a direction.
- The button gates the measurement: the beam is live only while the button is held, so the aid answers only while the user is asking.
- The ESP32 times the ranging, reads the inertial unit, and sends measurements onward. It exists to keep sampling on a fixed clock, not to do the heavy processing.
- The board is a USB device of the compute unit and is flashed from the Raspberry Pi over that USB link because the system codebase lives on the Pi.
- The ESP32 module or variant and the USB version or connector are not pinned.
