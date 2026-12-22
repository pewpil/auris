# Headpiece electronics

The headpiece board carries the camera, the head inertial measurement unit, and an ESP32. It has no audio hardware. Headpiece wiring diagrams, schematics, PCB layouts, and related board files live here.

- The camera looks forward and sees the ArUco marker on the pointer. The known marker size and mounting offset give the pointer's position in the camera frame, which is the head frame because the camera is rigidly mounted on the head; the same detection yields the head-to-pointer distance.
- The inertial measurement unit measures the head orientation. The ESP32 reads both sensors and sends them to the compute unit over USB. Tracking and fusion stay on the Pi.
- The marker's orientation is not used for the beam direction: the inertial units supply orientation and the marker supplies position.
- Keeping the compute and audio hardware off the headpiece is deliberate; the headphones are passive and driven by the compute unit through the USB audio dongle.
- The USB link is deliberate for low camera-to-sound latency; the USB version or connector and the ESP32 module or variant are not pinned.
