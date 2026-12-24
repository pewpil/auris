# Auris

Auris is a research capstone project for a Bachelor of Science in Computer Engineering, in the area of Human-Computer Interaction and Embedded Systems. It is a navigation aid for blind and visually impaired people. The user holds a pointer and wears a headpiece. The pointer and the headpiece each carry their own ESP32 board, and both connect directly to a separate host by USB. The pointer aims an invisible beam and measures how far away the first surface is; the headpiece senses which way the user is facing and watches the pointer. The host combines those measurements and renders a sound at the point where the beam landed. Sweeping the beam across a room turns the space ahead into a sequence of heard positions.

## The three devices

| Device | How it is carried | What it carries | Connection | What it contributes |
|---|---|---|---|---|
| Headpiece | worn on the head | ESP32 board: camera, inertial measurement unit | USB to the host | head orientation; the camera's view of the pointer's marker |
| Pointer | held in the hand | ESP32 board: time-of-flight sensor, inertial measurement unit, button | USB to the host | the beam's direction and the range along it |
| Host | carried on the body, away from the head | Raspberry Pi 5, USB audio dongle | USB host for the sensing boards | tracking, fusion, binaural rendering, audio output |

The headphones are worn by the user and are the system's only sound output. The dongle is part of the host: it presents the stereo audio port the headphones connect to and does nothing else.

## The pointer

The pointer is the user's question to the environment. Its time-of-flight sensor emits an invisible infrared beam and measures the distance to the nearest surface along it. The same beam is the line the user aims, so the pointing line and the measuring line are one. There is no separate visible laser and no dot on the obstacle: the user aims by holding the pointer and listening, and the sound is what tells them where the beam went.

The pointer's inertial measurement unit measures its orientation in three dimensions. That is what turns the range into a direction. The time-of-flight sensor says how far away the surface is; the inertial unit says which way the pointer was aimed when the measurement was taken. Without it, the range would be a distance along an unknown line.

The button gates the measurement. The beam is live only while the button is held, so the aid answers only while the user is asking. The sound follows the beam, so the answer is present only while the button is held. This gives the user a simple rhythm: press, aim, listen, release.

An ESP32 on the pointer times the ranging, reads the inertial unit, and sends the measurements onward. It is there to keep the sampling on a fixed clock, not to do the heavy processing. The current board sockets an ESP32 module; the architecture does not depend on that particular module.

The board is a USB device of the host. Because the system codebase lives on the Pi, the pointer is flashed from the Pi over that same USB link rather than from a separate development machine.

## The headpiece

The headpiece has its own board: an ESP32. The board carries the head inertial measurement unit (MPU6050 on a GY-521 breakout), a magnetometer (GY-271/HMC5883L), and the camera, and no audio hardware. The camera — the OV9281 USB camera module — looks forward and sees the ArUco marker on the pointer; it is mechanically mounted on the headpiece PCB but is its own USB UVC device with a direct USB cable to the host and has no electrical connection to the ESP32. The ESP32 reads the inertial unit and magnetometer and sends timestamped samples to the host over its own USB link. It is a microcontroller, not a Linux-class computer, so the tracking and fusion stay on the Pi. A provisional two-shell casing around the board carries integral left/right strap keepers with 22 × 4 mm slots for a ~20 mm elastic head strap (strap not included); only the two shells are intended to be 3D printed, and the casing is a provisional design-assist record, not fabrication authority.

The camera's job is to locate the pointer relative to the head. The marker is a printed square of known size with a known mounting offset on the pointer, so a detection gives the host the pointer's position in the camera's frame. Because the camera is rigidly mounted on the head, that frame is the head's frame. The distance from the head to the pointer falls out of the same detection, and it is the quantity that anchors how far the sound sits from the listener.

The detection also yields the marker's orientation, but the system does not use it for the beam direction. The inertial units supply orientation; the marker supplies position. The marker's orientation estimate is noisier and is only available while the marker is in view, while the inertial units run continuously. Using each source for what it is best at is what keeps the fusion simple.

The board senses and it sends. Keeping the compute off the head is what keeps the headpiece light; keeping the audio off the head is what keeps it free of an amplifier and a digital-to-analog converter. The headphones are the only thing at the ears, and they are passive transducers driven by the host.

The USB links are deliberate. The camera produces a live video feed and streams it to the host over its own USB cable; the ESP32 sends its sensor samples over its own USB link. Direct USB is what keeps the delay between the marker being seen and the sound being rendered low; a radio would put variable delay and dropouts between the aim and the answer. The USB versions and connectors are not pinned; the medium is USB.

## The host

The host is where the measurements become a sound. It runs the ArUco tracking on the camera feed, takes the head inertial unit's samples and the pointer's fused orientation and range, and combines them into a single point in the head's frame. It then renders the binaural audio in software and sends it through the USB audio dongle to the headphones.

The host is a Raspberry Pi 5 with 8 GB of memory. It is the only device in the system with a Linux-class computer, because it is the only one that runs vision and audio rendering at the same time. The system codebase lives on the Pi, and both peripheral boards are USB devices of it. Each board carries an ESP32: the pointer's times its own sensors, and the headpiece's reads its inertial unit and magnetometer and sends them to the Pi, while the headpiece camera is its own USB device on the Pi. Neither ESP32 is a Linux-class computer, so the tracking and fusion stay on the host.

## How the pointer and the headpiece work together

The two devices answer different halves of the same question. The pointer says what the user is aiming at and how far away it is. The headpiece says where that aim sits relative to the user's head. Neither half is enough alone.

The coordinate system fixed to the head is the head frame: its origin is the head, and its axes turn with the face. The geometry is a triangle with three points in that frame: the head, the pointer, and the landing point where the beam meets a surface.

- The head-to-pointer side comes from the camera seeing the marker. Its length is the distance from the head to the pointer; its direction is where the pointer appears in the camera's view.
- The pointer-to-landing side comes from the time-of-flight sensor. Its length is the range; its direction is the pointer's aim axis, which the pointer's inertial unit measures.
- The angle at the pointer between the beam and the line back to the head comes from combining the camera's line with the pointer's beam direction, using the relative orientation the two inertial units provide. With that angle, the head-to-pointer distance, and the range, the triangle is solved.
- The beam's direction relative to the head comes from the two inertial units. The pointer's unit gives the beam's direction in space; the head's unit gives the head's orientation in the same space; the difference between the two is what the renderer needs.

The host places the head at the origin of the head frame, puts the pointer at the position the camera reports, and lays the beam along the direction the two inertial units agree on. The far end of the beam is the landing point. In the head frame it has an azimuth (how far left or right), an elevation (how far up or down), and a distance (how far away).

That is the answer to where the sound goes: it goes to the landing point, expressed relative to the head.

### The signal chain

```mermaid
flowchart LR
  subgraph P[Pointer]
    PT[Time-of-flight]
    PI[Inertial unit]
    PB[Button]
    PE[ESP32]
    PT --> PE
    PI --> PE
    PB --> PE
  end
  subgraph W[Headpiece]
    WC[Camera]
    WI[Inertial unit]
    WE[ESP32]
    WC --> WE
    WI --> WE
  end
  subgraph C[Host]
    CU[ArUco tracking and fusion]
    BR[Binaural renderer]
    DA[USB audio dongle]
  end
  PE -->|USB| CU
  WE -->|USB| CU
  CU --> BR
  BR --> DA
  DA --> HP[Worn headphones]
```

### What each measurement fixes

| Measurement | Source | What it fixes | What fails without it |
|---|---|---|---|
| Beam direction | pointer inertial unit | the line the range is measured along | the range is a distance with no direction |
| Range | pointer time-of-flight | how far along the beam the surface is | the direction has no distance |
| Pointer position relative to the head | head camera and marker | the beam's origin in the head frame | the landing point is unknown |
| Head orientation | head inertial unit | the frame the beam's direction is expressed in | the beam's direction cannot be related to the listener |

### Why the head's position is not sensed

The head's absolute position in the room cancels out of the calculation. If the user walks while keeping the same relative geometry, every quantity that matters (the azimuth, the elevation, and the distance of the landing point in the head frame) is unchanged. Sensing the head's position would add hardware and drift without changing the sound.

For the same reason, the system does not try to dead-reckon position from the inertial units. Double-integrating acceleration accumulates error far too quickly for room-scale use. The camera supplies the only position measurement the system needs, and it supplies it relative to the head, which is the frame the sound is rendered in.

### Why both inertial units are needed

Distance and range alone cannot place the sound. Rotating the whole head-and-pointer configuration about the head leaves the head-to-pointer distance and the range unchanged, while the landing point moves around the listener. Something has to say how the beam is oriented relative to the head, and that is what the two inertial units provide.

The headpiece is indispensable, but not because the system needs to know which way north is. What the renderer needs is the beam's direction relative to the head, and that is the difference between the pointer's orientation and the head's orientation. The headpiece supplies one side of that difference. Its absolute compass heading cancels; only the difference survives.

The pointer unit supplies the other side. With only the headpiece, the system would know which way the head faces but not where the beam points. With only the pointer unit, it would know where the beam points in space but not how that direction sits relative to the head. The two together give the relative rotation the renderer needs.

Both units estimate orientation from gravity and their gyroscopes. Gravity anchors pitch and roll; yaw is the weakest axis, and it drifts or distorts in a room. The system does not need an absolute heading for rendering, but the relative rotation is only as stable as the two yaw estimates it is built from. That drift is a known residual of the sensing split, not something the fusion hides.

### When the marker is out of view

The camera can only report the pointer's position while the marker is in its field of view. If the user aims the pointer outside that field, the host loses the pointer's position, and the inertial units cannot replace it: they measure orientation, not position. The camera's field of view therefore sets the cone in which the aid can answer. Outside it, the pointer's position is unobserved.

This is a limitation of the sensing split, not a bug in the fusion. It is also why the head and the hand cooperate: the hand aims the beam, and the head keeps the marker in view.

### How the sound is placed

Once the landing point is known in the head frame, the renderer projects the sound to that point by synthesizing the two ear signals a source there would produce. A source to the right reaches the right ear first and slightly louder; the head casts a shadow on the left ear at high frequencies. The shape of the pinna colors the sound differently for elevation and for front versus back. The renderer reproduces these differences, so the sound carries a direction rather than merely a channel.

Distance is carried by level and by the balance of direct sound to reflections. A nearer landing point is louder and drier; a farther one is quieter and more reverberant. The exact mapping is a design choice, but the direction and the distance both come from the same landing point.

The headphones are worn, and that is what makes the rendering true. The drivers sit at the ears and move with the head, so a given pair of ear signals always means the same direction relative to the listener. A speaker sitting in the room would not move with the head, and the same signals would not produce a stable external source.

### The head-tracking loop

The rendering is not a fixed stereo image. As the user turns the head, the landing point's coordinates in the head frame change, so the azimuth and elevation the renderer uses change with them. The perceived source stays at the physical spot the beam hit while the head turns around it. That is the difference between a sound that is merely in stereo and a sound that is placed in the room.

The loop has to be fast enough that the source does not lag when the head turns. The USB link keeps the camera delay low; the head inertial unit supplies orientation at a high rate; the audio buffer adds its own delay, typically one to three milliseconds. The buffer delay is not yet measured in the system, and it belongs in the in-study event stream alongside the render timings.

### What the user does

The user aims the beam and listens. When the beam lands on an obstacle, the sound appears at the obstacle's position relative to the head. Sweeping the beam moves the sound; turning the head keeps the sound at the same world point and moves it around the listener. The button makes the aid answer only while the user is asking, so the scene is sampled rather than continuously broadcast.

## Why the split is where it is

The host is separate because the work is heavy and the head should not carry it. Both sensing boards carry an ESP32 but no audio hardware, and neither is a Linux-class computer: the boards sense and send, and the Pi does the processing. The pointer's ESP32 must time its own sensors and send a clean stream; the headpiece's reads the head inertial unit and magnetometer and sends them onward, while its camera streams directly to the host over USB. The dongle exists only to give the Pi a stereo output; it is part of the host, not a fourth device.

The asymmetry between the two sensing devices is deliberate. The pointer fuses its own orientation onboard and sends a conclusion. The headpiece's board sends the head inertial unit and magnetometer samples, and its camera sends its own USB video feed to the host; the host does the fusion. The pointer's ESP32 is there because its ranging needs a fixed clock; the headpiece's ESP32 only has to present its sensors over USB, so the processing stays on the Pi.

Both boards connect directly to the host by USB. The headpiece has two direct USB connections to the host: the camera's own UVC link carries the camera feed, and the ESP32's link carries the head inertial unit and magnetometer samples; the pointer's link carries its measurements and is also the path used to flash the pointer board. The camera feed is the heaviest stream in the system, and the camera's USB link is where its latency sits directly between the aim and the answer. The pointer's measurements matter for their timebase rather than their bandwidth. Taking the compute off the headpiece is what makes the USB links acceptable: the camera feed has to travel somewhere, and on this design it travels over USB rather than a radio.

## What is deliberately not pinned

- The ESP32 module and variant used on each board. Both boards are ESP32s; the specific module is not fixed, though the current pointer and headpiece designs both use a 30-pin ESP32 DevKit V1 (the architecture does not depend on that particular module).
- The USB versions and connectors on each board. All links are USB; the specific versions and connectors are not fixed.
- The USB audio dongle part. The stereo audio port it presents is fixed by the requirement; the specific interface is not.
- The audio-interface buffer latency. It is typically one to three milliseconds and is not yet measured; it belongs in the in-study event stream.

## The boards

The pointer board carries the time-of-flight sensor, the inertial unit, the magnetometer, the button, and the ESP32 that times them. The headpiece board carries the OV9281 USB camera module, the head inertial measurement unit (MPU6050), the magnetometer (GY-271/HMC5883L), and an ESP32, inside a provisional two-shell casing with integral side strap keepers. The camera is mechanically mounted on the headpiece PCB but connects directly to the host by its own USB cable, with no electrical connection to the ESP32; the ESP32 connects to the host by its own USB link. Both boards connect directly to the host by USB, and the system codebase lives on the Pi, so both boards are flashed from the Pi over their USB links. The pointer board's job is to turn the beam and the hand's orientation into a timestamped stream; the headpiece board's job is to present the head IMU and magnetometer samples while the camera delivers its feed directly; everything that turns those streams into sound happens on the host.

The electronic design records are authoritative for physical geometry. The SolidCraft 3D models and renders under `electronics/` and the corresponding Three.js pointer and headpiece models in the dashboard are kept in lockstep with each board's schematics and wiring/netlist, PCB layout, component placement, and mechanical/ergonomic records; component positions, sides, orientations, and connector/aperture locations in the models must reflect the wiring-driven PCB layout rather than an independent arrangement. When one changes, update the others in the same task rather than leaving a stale visualization.

## Repository layout and directory instructions

Directories up to two levels deep from the repository root carry their own `AGENTS.md` file with instructions specific to that directory, except OpenCode's executable discovery directories (`.opencode/agents/` and `.opencode/commands/`), whose guidance is kept in `.opencode/AGENTS.md` so it is not loaded as an agent or command. This root `AGENTS.md` holds only general instructions, guidance, and shared project context; put directory-specific instructions in the nearest directory `AGENTS.md`.

- `.opencode/` — OpenCode agents, charters, commands, plugins, scripts, skills, and MCP server setup. See `.opencode/AGENTS.md`.
- `dashboard/` — local-network web GUI for test administration. See `dashboard/AGENTS.md`.
- `electronics/` — pointer and headpiece electronics: wiring diagrams, schematics, PCB layouts, and related board design files. See `electronics/AGENTS.md`.
- `firmware/` — source code for the binaries flashed onto the ESP32 boards. See `firmware/AGENTS.md`.
- `thesis/` — the written paper in APA and IEEE versions, kept in lockstep with Auris development. See `thesis/AGENTS.md`.

Read the nearest directory `AGENTS.md` before working in a directory; its rules apply within that directory's subtree.

## Working with agents

All OpenCode setup lives under `.opencode/`; the agent roster, model assignments and fallback, skills, plugins, and MCP servers are documented in `.opencode/AGENTS.md`. The orchestrator coordinates specialist subagents, integrates and verifies their work, and sends changed processes through independent review; specialist subagents return their work to the orchestrator and do not edit `AGENTS.md`, `.opencode/opencode.json`, or `.opencode/**`. The `chat` agent holds the conversation and routes project work through the orchestrator.

For any task, maximize the number of subagents working on it and the number of shells, processes, or threads used to carry it out. Once the task's parts are identified, compartmentalize them into independent units and assign each unit to a subagent, running independent units in parallel rather than serially. Parallelize shell work the same way, with a separate shell or process per independent command and separate outputs so concurrent commands do not conflict.
