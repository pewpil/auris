# Dashboard

This directory holds only the web GUI application for test administration. It is reachable only from other machines on the same local network and must never be exposed to the internet.

- UI runtime: Solid 2.0 (`solid-js` 2.x and `@solidjs/web`).
- 3D visualizations: Three.js.
- Pointer and headpiece Three.js models are kept in lockstep with the electronics design records under `electronics/`, their wiring/netlist-driven PCB placement, and their SolidCraft/mechanical layouts; update scene geometry, readouts, design records, and tests together whenever the electronic geometry or placement changes.
- Web GUI rules: `.opencode/dashboard-guidelines.md`, loaded for every session through `instructions` in `.opencode/opencode.json`.
- Design source: `dashboard/.superdesign/` — `design-system.md`, `auris-dashboard.design.html`, `auris-dashboard.figcraft`, and `handoff.md`. `uiux-designer` owns it and uses the FigCraft MCP server (confined to `.superdesign/`, headless by default) for the native `.figcraft` file.
- Dashboard specialist roles: `backend`, `database`, `devops`, `frontend`, `reviewer`, `tester`, and `uiux-designer`, coordinated by the orchestrator; their generic charters are in `.opencode/charters/`. There is no separate dashboard OpenCode directory.
- Keep this directory limited to the web application; OpenCode agents, skills, plugins, scripts, and MCP configuration belong under `.opencode/`.
