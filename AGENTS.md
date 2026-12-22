# Auris

Auris is a research capstone project for a Bachelor of Science in Computer Engineering, in the area of Human-Computer Interaction and Embedded Systems. It is a navigation aid for blind and visually impaired people. The user holds a pointer and wears a headpiece. The pointer and the headpiece each carry their own ESP32 board, and both connect directly to a separate compute unit by USB. The pointer aims an invisible beam and measures how far away the first surface is; the headpiece senses which way the user is facing and watches the pointer. The compute unit combines those measurements and renders a sound at the point where the beam landed. Sweeping the beam across a room turns the space ahead into a sequence of heard positions.

## The three devices

| Device | How it is carried | What it carries | Connection | What it contributes |
|---|---|---|---|---|
| Headpiece | worn on the head | ESP32 board: camera, inertial measurement unit | USB to the compute unit | head orientation; the camera's view of the pointer's marker |
| Pointer | held in the hand | ESP32 board: time-of-flight sensor, inertial measurement unit, button | USB to the compute unit | the beam's direction and the range along it |
| Compute unit | carried on the body, away from the head | Raspberry Pi 5, USB audio dongle | host for both boards | tracking, fusion, binaural rendering, audio output |

The headphones are worn by the user and are the system's only sound output. The dongle is part of the compute unit: it presents the stereo audio port the headphones connect to and does nothing else.

## The pointer

The pointer is the user's question to the environment. Its time-of-flight sensor emits an invisible infrared beam and measures the distance to the nearest surface along it. The same beam is the line the user aims, so the pointing line and the measuring line are one. There is no separate visible laser and no dot on the obstacle: the user aims by holding the pointer and listening, and the sound is what tells them where the beam went.

The pointer's inertial measurement unit measures its orientation in three dimensions. That is what turns the range into a direction. The time-of-flight sensor says how far away the surface is; the inertial unit says which way the pointer was aimed when the measurement was taken. Without it, the range would be a distance along an unknown line.

The button gates the measurement. The beam is live only while the button is held, so the aid answers only while the user is asking. The sound follows the beam, so the answer is present only while the button is held. This gives the user a simple rhythm: press, aim, listen, release.

An ESP32 on the pointer times the ranging, reads the inertial unit, and sends the measurements onward. It is there to keep the sampling on a fixed clock, not to do the heavy processing. The current board sockets an ESP32 module; the architecture does not depend on that particular module.

The board is a USB device of the compute unit. Because the system codebase lives on the Pi, the pointer is flashed from the Pi over that same USB link rather than from a separate development machine.

## The headpiece

The headpiece has its own board: an ESP32. The board carries two sensors and no audio hardware. Its inertial measurement unit measures the orientation of the head. Its camera looks forward and sees the ArUco marker on the pointer. The ESP32 reads both and sends them to the compute unit over its USB link. It is a microcontroller, not a Linux-class computer, so the tracking and fusion stay on the Pi.

The camera's job is to locate the pointer relative to the head. The marker is a printed square of known size with a known mounting offset on the pointer, so a detection gives the compute unit the pointer's position in the camera's frame. Because the camera is rigidly mounted on the head, that frame is the head's frame. The distance from the head to the pointer falls out of the same detection, and it is the quantity that anchors how far the sound sits from the listener.

The detection also yields the marker's orientation, but the system does not use it for the beam direction. The inertial units supply orientation; the marker supplies position. The marker's orientation estimate is noisier and is only available while the marker is in view, while the inertial units run continuously. Using each source for what it is best at is what keeps the fusion simple.

The board senses and it sends. Keeping the compute off the head is what keeps the headpiece light; keeping the audio off the head is what keeps it free of an amplifier and a digital-to-analog converter. The headphones are the only thing at the ears, and they are passive transducers driven by the compute unit.

The USB link is deliberate. The camera produces a live video feed, and the link is what keeps the delay between the marker being seen and the sound being rendered low. A radio would put variable delay and dropouts between the aim and the answer. The USB version and connector are not pinned; the medium is USB.

## The compute unit

The compute unit is where the measurements become a sound. It runs the ArUco tracking on the camera feed, takes the head inertial unit's samples and the pointer's fused orientation and range, and combines them into a single point in the head's frame. It then renders the binaural audio in software and sends it through the USB audio dongle to the headphones.

The compute unit is a Raspberry Pi 5 with 8 GB of memory. It is the only device in the system with a Linux-class computer, because it is the only one that runs vision and audio rendering at the same time. The system codebase lives on the Pi, and both peripheral boards are USB devices of it. Each board carries an ESP32: the pointer's times its own sensors, and the headpiece's reads its camera and inertial unit and sends them to the Pi. Neither is a Linux-class computer, so the tracking and fusion stay on the compute unit.

## How the pointer and the headpiece work together

The two devices answer different halves of the same question. The pointer says what the user is aiming at and how far away it is. The headpiece says where that aim sits relative to the user's head. Neither half is enough alone.

The coordinate system fixed to the head is the head frame: its origin is the head, and its axes turn with the face. The geometry is a triangle with three points in that frame: the head, the pointer, and the landing point where the beam meets a surface.

- The head-to-pointer side comes from the camera seeing the marker. Its length is the distance from the head to the pointer; its direction is where the pointer appears in the camera's view.
- The pointer-to-landing side comes from the time-of-flight sensor. Its length is the range; its direction is the pointer's aim axis, which the pointer's inertial unit measures.
- The angle at the pointer between the beam and the line back to the head comes from combining the camera's line with the pointer's beam direction, using the relative orientation the two inertial units provide. With that angle, the head-to-pointer distance, and the range, the triangle is solved.
- The beam's direction relative to the head comes from the two inertial units. The pointer's unit gives the beam's direction in space; the head's unit gives the head's orientation in the same space; the difference between the two is what the renderer needs.

The compute unit places the head at the origin of the head frame, puts the pointer at the position the camera reports, and lays the beam along the direction the two inertial units agree on. The far end of the beam is the landing point. In the head frame it has an azimuth (how far left or right), an elevation (how far up or down), and a distance (how far away).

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
  subgraph C[Compute unit]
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

The camera can only report the pointer's position while the marker is in its field of view. If the user aims the pointer outside that field, the compute unit loses the pointer's position, and the inertial units cannot replace it: they measure orientation, not position. The camera's field of view therefore sets the cone in which the aid can answer. Outside it, the pointer's position is unobserved.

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

The compute unit is separate because the work is heavy and the head should not carry it. Both sensing boards carry an ESP32 but no audio hardware, and neither is a Linux-class computer: the boards sense and send, and the Pi does the processing. The pointer's ESP32 must time its own sensors and send a clean stream; the headpiece's reads its two sensors and sends them onward. The dongle exists only to give the Pi a stereo output; it is part of the compute unit, not a fourth device.

The asymmetry between the two sensing devices is deliberate. The pointer fuses its own orientation onboard and sends a conclusion. The headpiece's board sends the camera feed and the head inertial unit's samples, and the compute unit does the fusion. The pointer's ESP32 is there because its ranging needs a fixed clock; the headpiece's ESP32 only has to present its sensors over USB, so the processing stays on the Pi.

Both boards connect directly to the compute unit by USB. The headpiece's link carries the camera feed and the head inertial unit's samples; the pointer's link carries its measurements and is also the path used to flash the pointer board. The camera feed is the heaviest stream in the system, and the headpiece's link is where its latency sits directly between the aim and the answer. The pointer's measurements matter for their timebase rather than their bandwidth. Taking the compute off the headpiece is what makes the USB link acceptable: the camera feed has to travel somewhere, and on this design it travels over USB rather than a radio.

## What is deliberately not pinned

- The ESP32 module and variant used on each board. Both boards are ESP32s; the specific module is not fixed.
- The USB version and connector on each board. Both links are USB; the specific version and connector are not fixed.
- The USB audio dongle part. The stereo audio port it presents is fixed by the requirement; the specific interface is not.
- The audio-interface buffer latency. It is typically one to three milliseconds and is not yet measured; it belongs in the in-study event stream.

## The boards

The pointer board carries the time-of-flight sensor, the inertial unit, the button, and the ESP32 that times them. The headpiece board carries the camera, the head inertial unit, and an ESP32. Both boards connect directly to the compute unit by USB, and the system codebase lives on the Pi, so the pointer is flashed from the Pi over USB. The pointer board's job is to turn the beam and the hand's orientation into a timestamped stream; the headpiece board's job is to present the camera feed and the head orientation; everything that turns those streams into sound happens on the compute unit.

## Thesis

`thesis/` holds the written paper in two versions that must stay in lockstep: the APA version (`thesis/apa.md`, `thesis/apa.docx`) and the IEEE version (`thesis/ieee.md`, `thesis/ieee.docx`). Keep and do not delete the Markdown files; the `.docx` counterparts are created through the WordCraft MCP server and are the maintained Word documents from now on. In the `.docx` files, Markdown heading levels map directly to Word heading styles (`#` = Heading 1, `##` = Heading 2, `###` = Heading 3, `####` = Heading 4).

Heading and body rules for both versions:

- All `#`, `##`, and `###` heading titles are final, except the `###` headings under `## 2. Review of Related Literature`, which may be changed or removed as Auris develops; the bodies of those `###` sections may also change or be removed.
- The bodies under the `###` headings in `## 1. The Problem and Its Setting` may change as Auris develops.
- The `####` headings under `### 3.1 Research Study` in `## 3. Methodology` are final and none may be removed. New `####` headings may be added under `3.1 Research Study` when necessary.

Every substantive change — argument, claim, number, figure or table, citation, or reference — is applied to both versions in the same task; only the formatting and citation style required by each standard differs.

`thesis/` also stays in lockstep with the development of Auris: changes in this repository to the system design, hardware, firmware, software, measured evidence, results, scope, or terminology must be reflected in both thesis versions, and thesis claims must match `AGENTS.md` and the repository evidence. Use the writing skills assigned to `hci-research` (`academic-humanizer` and `sciwrite-*`) when drafting, editing, or revising thesis text.

## OpenCode agents

All OpenCode setup lives under `.opencode/`. The orchestrator in `.opencode/agents/orchestrator.md` is the default primary agent: the user can select it directly, or the chat agent in `.opencode/agents/chat.md` can launch it as a subagent. The chat agent is a primary conversation agent that holds the conversation and routes project work to the orchestrator. The orchestrator assigns and delegates tasks to the specialist subagents in `.opencode/agents/` for both the Auris system and the dashboard web GUI, integrates and verifies their results, and routinely writes the markdown role files that describe the chat agent and the subagents, creating a new specialist subagent and role file whenever necessary, including when a responsibility has no suitable specialist owner. Subagent creation is a first-class part of orchestration: when a task needs a capability the roster does not cover, the orchestrator creates the specialist rather than stretching an ill-fitting role or doing without. `.opencode/AGENT_ROLES.md` is the roster. The chat agent does not edit files or launch specialist subagents directly. Specialist subagents return their work to the orchestrator and do not edit `AGENTS.md`, `.opencode/opencode.json`, or `.opencode/**`. The `/commit` command in `.opencode/commands/commit.md` creates commits with `type(scope): summary` messages and a why-focused body. The `verification-test` subagent is the independent reviewer: the orchestrator sends integrated tasks and changed processes to it, routes issues back for fixes, and re-submits until all blocking issues are resolved.

Subagent models: `verification-test` sets `model: opencode/deepseek-v4.1-flash-free` (DeepSeek V4.1 Flash 1214 Free) and falls back to `opencode-go/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214). Every other subagent role (including `orchestrator`) and the built-in `general` and `explore` subagents use `model: opencode-go/subq-savant-1.4-free` (SubQ Savant 1.4 Free) and fall back to `opencode/deepseek-v4.1-flash-free`, then `opencode-go/deepseek-v4.1-flash`, when the primary is token-exhausted or unavailable. `.opencode/plugins/model-fallback.ts` implements these fallback chains with the `session.retry` hook because the configured OpenCode version has no native fallback-model configuration; a switch persists for the rest of that session. The `chat` agent keeps the session model chosen by the user, and `.opencode/opencode.json` applies the SubQ default to the built-in `general` and `explore` subagents.

### Dashboard web GUI

`dashboard/` holds only the web GUI application for test administration. It is accessible only from other machines on the same local network and never over the internet; its 3D visualizations use Three.js, and its UI runtime is Solid 2.0. Its web GUI rules (surface states, design lockstep, CSS Modules, TypeScript, design files, verification) are in `.opencode/dashboard-guidelines.md`, loaded for every session through `instructions` in `.opencode/opencode.json`.

All OpenCode setup lives under `.opencode/`: active agents for Auris and the dashboard in `.opencode/agents/`, dashboard role charters in `.opencode/charters/`, skills in `.opencode/skills/`, commands in `.opencode/commands/` (including the `impeccable` bridge and `/commit`), plugins in `.opencode/plugins/`, scripts in `.opencode/scripts/`, the skill lock in `.opencode/skills-lock.json`, and configuration in `.opencode/opencode.json`. The dashboard specialists (`backend`, `database`, `devops`, `frontend`, `reviewer`, `tester`, `uiux-designer`) are part of the same orchestrator roster; there is no separate dashboard `.opencode/`.

Agent skills are assigned per subagent and denied by default. `.opencode/opencode.json` denies all skills by default and lists the scaffold skill IDs that may be requested with `ask`; each role file in `.opencode/agents/` denies `*` and allows or asks only the skill IDs that subagent can use; `chat` has no skills; and `.opencode/AGENT_ROLES.md` records the current assignment. Any skill added later is assigned to the subagent(s) that can use it rather than left available to every agent. OpenCode's skill permission rules gate the model-invoked `skill` tool and the advertised skill list. Treat the assignment as a model-tool policy rather than a hard boundary: do not use explicit `@skill-id` prompt attachments or the experimental session skill endpoint to load skills outside an agent's assignment.

For any task, maximize the number of subagents working on it and the number of shells, processes, or threads used to carry it out. Once the task's parts are identified, compartmentalize them into independent units and assign each unit to a subagent, running independent units in parallel rather than serially. Parallelize shell work the same way, with a separate shell or process per independent command and separate outputs so concurrent commands do not conflict.

Project-local agent skills live in `.opencode/skills/<skill-id>/SKILL.md`. The `kicad-happy` KiCad skill set from `aklofas/kicad-happy` (MIT, tag `v3.0.2`, commit `6b9767e19979cdef91631573753b1547efdbeab9`) is vendored under `.opencode/skills/` for KiCad schematic, PCB, and Gerber review, EMC, SPICE, datasheet extraction, BOM management, and distributor sourcing; its license is `.opencode/skills/LICENSE-kicad-happy`. The `kicad-pcb-workflow` skill set from `hminhphi/kicad-pcb-workflow` (MIT, commit `7d457ccd2f8246f9cb9e9ef71db79e9de0bae45d`) is vendored there for PCB design from specification to fabrication (`kicad-mcp`, `pcb-design-workflow`, `pcb-schematic`, `pcb-placement`, `pcb-routing`, `pcb-verify`, `pcb-current-check`, `pcb-fab-export`); its license is `.opencode/skills/LICENSE-kicad-pcb-workflow`. The kicad-happy files keep upstream paths, so resolve upstream `skills/<skill-id>/...` references against `.opencode/skills/`. Both KiCad sets are pinned in `.opencode/skills-lock.json`, and each skill has a tracked `.opencode/skills/<skill-id>/SOURCE.md`; regenerate one with `.opencode/scripts/skill-install <skill-id>`. Upstream repo-root docs (`ARCHITECTURE.md`, `CHANGELOG.md`, `VALIDATION.md`, `CONTRIBUTING.md`, `spice-integration.md`) are not vendored; references to them are optional background, not required steps. The community Three.js skill set from `CloudAI-X/threejs-skills` (MIT, commit `208aaaf983468db1eb9d110ad3cb53afbd0039eb`) and `cesartevisual/threejs-skills` (MIT, commit `b7d31cb4a05806ace4143fb33f840e51fc871827`) is installed under `.opencode/skills/` for the dashboard's Three.js visualizations, pinned in `.opencode/skills-lock.json` with tracked `SOURCE.md` records and shared license copies `.opencode/skills/LICENSE-cloudai-x-threejs-skills` and `.opencode/skills/LICENSE-cesartevisual-threejs-skills`; it is community-maintained, not official Three.js guidance.

Writing skills: `.opencode/skills/` also holds `sciwrite-manuscript`, `sciwrite-outreach`, `sciwrite-process`, `sciwrite-proposals`, `sciwrite-prose`, and `sciwrite-publish` from `dvdsosa/scientific-writing-skills` (MIT, commit `2eb42c9afb4c9edd4ad5c3a4ae9351e139bae0a0`) and `academic-humanizer` from `AIScientists-Dev/academic-humanizer` (MIT, commit `4055cde3ef36c60e2deffde5eb73a50bc0d27c64`), pinned in `.opencode/skills-lock.json` with tracked `SOURCE.md` records, shared tracked copies `.opencode/skills/LICENSE-dvdsosa-scientific-writing-skills`, `.opencode/skills/NOTICE-dvdsosa-scientific-writing-skills`, and `.opencode/skills/LICENSE-aiscientists-dev-academic-humanizer`. They are assigned to `hci-research` and loaded with `ask`; regenerate one with `.opencode/scripts/skill-install <skill-id>`. They are community guidance, not official writing standards; `AGENTS.md` and the APA/IEEE targets take precedence.

KiCad MCP: `.opencode/opencode.json` registers the local `kicad` server from `mixelpixx/KiCAD-MCP-Server` (MIT, tag `v2.10.0`, commit `069e08bf48f44dc8ff648841eb76273d059b7e5d`) with `KICAD_MCP_TOOLBOXES=core` and `KICAD_MCP_OPERATING_MODE=write`. The `core` setting limits startup visibility, but `open_toolbox` can expose every other toolbox, including export, vendor network, and `gui-driver` tools. The server and its Python venv are installed outside the repository under `~/.local/share/auris/tools/KiCAD-MCP-Server`; the venv inherits KiCad 10's `pcbnew` and provides the workflow's required Python dependencies, while the user Python environment carries optional skill dependencies PyYAML, Playwright (Python package plus Chromium browser), and scipy. For workflow scripts, set `KICAD_MCP_SERVER` to `~/.local/share/auris/tools/KiCAD-MCP-Server/dist/index.js` and `KICAD_PYTHON` to `~/.local/share/auris/tools/KiCAD-MCP-Server/venv/bin/python`; launch the bridge with `KICAD_MCP_TOOLBOXES` unset so it can see all toolboxes, and stop it when finished. Known residual risk: `npm audit --omit=dev` on the pinned server reports advisories in cross-spawn, zod, and hono/@hono/node-server, while the server runs locally over stdio on Linux.

WordCraft MCP: `.opencode/opencode.json` registers the local `wordcraft` server through `.opencode/scripts/wordcraft-mcp`. The wrapper runs `wordcraft-cli mcp --headless` from the WordCraft AppImage discovered in `~/Applications/` (override with `WORDCRAFT_APPIMAGE`), caches the extracted CLI under the user cache directory (`auris/wordcraft-mcp`), and confines reads and writes to `thesis/` with `--automation-read-root` and `--automation-write-root`. It sets `WORDCRAFT_NO_PREFS=1` so headless runs do not touch the desktop app's preferences or logs. Use the `wordcraft` MCP tools for the thesis `.docx` documents.
