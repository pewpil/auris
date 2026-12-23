# Auris agent roles

This is the role roster for the project-local OpenCode setup. All OpenCode setup lives under `.opencode/`: executable role prompts are in `.opencode/agents/`, dashboard web GUI role charters are in `.opencode/charters/`, and web GUI rules are in `.opencode/dashboard-guidelines.md`. The orchestrator routinely writes and maintains this roster and the role markdown files for the chat agent and subagents, and creates a new subagent role whenever necessary, including when a need has no owner.

## Chat agent: chat

| Field | Value |
|---|---|
| Agent ID | `chat` |
| Mode | primary |
| Role | User-facing conversation: clarifies requests, routes work through the orchestrator, reports verified results, and does not edit or run shell work directly |
| Role file | `.opencode/agents/chat.md` |

The chat agent is a primary conversation agent. It owns the conversation and launches the orchestrator subagent for project work; it does not call specialist subagents or modify project files.

## Orchestrator agent: orchestrator

| Field | Value |
|---|---|
| Agent ID | `orchestrator` |
| Mode | all, default primary agent for the project; also launchable by the chat agent as a subagent |
| Role | Receives the user's request or chat's brief, assigns and delegates tasks to embedded and dashboard specialist subagents, integrates and verifies results, reports the outcome, and maintains or creates the role markdown files |
| Role file | `.opencode/agents/orchestrator.md` |

The orchestrator is the only agent that edits `AGENTS.md`, `.opencode/opencode.json`, `.opencode/AGENT_ROLES.md`, `.opencode/dashboard-guidelines.md`, the role files in `.opencode/agents/`, and the dashboard charters in `.opencode/charters/`. The user can select it directly as a primary agent, or the chat agent can launch it as a subagent.

## Specialist subagents

| Agent ID | Role | Delegate when | Main outputs |
|---|---|---|---|
| `embedded-firmware` | Embedded Firmware Engineer | ESP32 firmware, sensor drivers, sampling and timestamps, USB device transport, flashing and firmware tests need work | Firmware changes, timing and build evidence, interface notes |
| `embedded-hardware` | Embedded Hardware Engineer | Schematics, PCB, power, USB, connectors, sensor and camera integration, BOM, 3D mechanical visualization, or manufacturing checks need work | Board design and checks, part choices, 3D mockups and renders, bring-up requirements |
| `embedded-systems` | Embedded Systems Architect | Interfaces, USB topology, Pi integration, timing and latency budgets, or cross-board decisions need work | Architecture notes, interface contracts, decision records, risk list |
| `sensing-fusion` | Sensing and Fusion Engineer | Coordinate frames, calibration, ArUco or inertial processing, time sync, or landing-point estimation need work | Algorithms, calibration and test data, error and uncertainty metrics |
| `audio-rendering` | Audio Rendering Engineer | Binaural rendering, spatial cues, DSP, USB audio output, or audio latency behavior need work | Renderer design or code, latency and cost estimates or measurements |
| `hci-research` | HCI Research Engineer | Accessibility, research questions, study design, ethics, metrics, thesis documents (APA and IEEE versions), or thesis claims need work | Study protocols, instruments, analysis plans, updates across the whole `thesis/` directory (APA/IEEE Markdown and WordCraft `.docx`) kept in lockstep with Auris development, evidence-backed claims |
| `verification-test` | Verification and Test Engineer and independent reviewer | Acceptance criteria, review of tasks and processes, bench or hardware-in-the-loop tests, measurements, or re-review after fixes need work | Review findings with owners, test plans, measured results, pass or fail verdicts, unresolved issues |
| `backend` | Backend Engineer (dashboard) | Server-side behavior, APIs, boundary validation, authorization, or local-network-only exposure need work | API and service changes, validation and authorization checks, follow-ups |
| `database` | Database Engineer (dashboard) | Schema, migrations, data access, seed data, or query performance for test-administration data need work | Schema changes, data assumptions, indexes, verification |
| `devops` | DevOps Engineer (dashboard) | Build tooling, environment configuration, local-network-only deployment, or health checks need work | Build/environment changes, local-network checks, rollback notes |
| `frontend` | Frontend Engineer (dashboard) | Dashboard UI, Solid 2.0 components, Three.js 3D visualizations, accessibility, or surface states need work | UI changes, screens and states covered, verification |
| `reviewer` | Independent Reviewer (dashboard) | Dashboard changes need independent review for correctness, security, Solid 2.0 and Three.js behavior, accessibility, or conventions | Findings by severity with file/line, verdict, follow-ups |
| `tester` | Tester (dashboard) | Automated tests for test-administration behavior, Solid reactivity, or boundaries need work | Tests added, commands and results, defects, coverage gaps |
| `uiux-designer` | UI/UX Designer (dashboard) | Design direction, test-administration flows, component/state specifications, the `dashboard/.superdesign/` design source, or native FigCraft design work need work | Flows, screens, tokens, component specs, handoff and evidence, native `.figcraft` design source via the FigCraft MCP server |

**3D model lockstep:** the pointer and headpiece SolidCraft models/renders (`embedded-hardware`, MCP server `solidcraft`) and the dashboard Three.js models (`frontend`, with scene specs by `uiux-designer` and review by `reviewer`) are kept in lockstep with the electronic design records under `electronics/`. When board geometry, wiring-driven component placement, orientation, apertures/beam axes, or ergonomic clearances change, update all affected models, renders, scene data/readouts, design records, and tests in the same task; component sets, sides, positions, and connectors in the models must reflect the schematic/wiring netlist and PCB layout rather than a separate arrangement. Report mismatches rather than leaving stale visuals.

## Skill assignments

Skill permissions are deny-by-default. `.opencode/opencode.json` denies every skill by default and lists the scaffold skill IDs that may be requested with `ask`; each role file in `.opencode/agents/` denies `*` before allowing or requesting only the skill IDs that role can use. `chat` has no skills. OpenCode's built-in `browser` skill stays denied by OpenCode's own agent policy.

| Agent | Assigned skills |
|---|---|
| `orchestrator` | `opencode`, `report` |
| `chat` | none |
| `embedded-firmware` | `datasheets` |
| `embedded-hardware` | `bom`, `datasheets`, `digikey`, `element14`, `emc`, `jlcpcb`, `kicad`, `kicad-mcp`, `lcsc`, `mouser`, `pcb-current-check`, `pcb-design-workflow`, `pcb-fab-export`, `pcb-placement`, `pcb-routing`, `pcb-schematic`, `pcb-verify`, `pcbway`, `spice` |
| `embedded-systems` | `datasheets` |
| `sensing-fusion` | `datasheets` |
| `audio-rendering` | none |
| `hci-research` | `academic-humanizer`, `sciwrite-manuscript`, `sciwrite-outreach`, `sciwrite-process`, `sciwrite-proposals`, `sciwrite-prose`, `sciwrite-publish` |
| `verification-test` | `datasheets`, `emc`, `kicad`, `pcb-current-check`, `pcb-verify`, `spice` |
| `backend` | `security-review` |
| `database` | none |
| `devops` | `security-review`, `security-audit` |
| `frontend` | `design-guidelines`, `frontend-design`, `design-taste-frontend`, `unslop`, `security-review`, `animate`, `animate-expo`, `animation-performance`, `animation-vocabulary`, `apple-design`, `ask-emil`, `ask-sonner`, `break-ui`, `choreograph`, `emil-design-eng`, `find-animation-opportunities`, `fix-layout-shift`, `gestures`, `improve-animations`, `interrupt-ui`, `learn-taste`, `mobile-native`, `pick-ui-library`, `prototype`, `remove-animations`, `review-animations`, `write-swift`, `impeccable`, `solid-2.0`, `reactivity-diagnostics`, `server-components`, `agent-loops`, `threejs-animation`, `threejs-asset-pipeline`, `threejs-audio`, `threejs-exporters`, `threejs-fundamentals`, `threejs-geometry`, `threejs-interaction`, `threejs-labels`, `threejs-lighting`, `threejs-loaders`, `threejs-materials`, `threejs-performance`, `threejs-physics`, `threejs-postprocessing`, `threejs-shaders`, `threejs-textures`, `threejs-webxr`, `threejs-accessibility`, `threejs-debugging`, `threejs-scene`, `threejs-spatial-data`, `threejs-testing`, `threejs-upgrade`, `threejs-web` |
| `reviewer` | `design-guidelines`, `frontend-design`, `security-review`, `security-audit`, `graphify`, `apple-design`, `emil-design-eng`, `review-animations`, `solid-2.0`, `reactivity-diagnostics`, `server-components`, `agent-loops`, `threejs-animation`, `threejs-asset-pipeline`, `threejs-audio`, `threejs-exporters`, `threejs-fundamentals`, `threejs-geometry`, `threejs-interaction`, `threejs-labels`, `threejs-lighting`, `threejs-loaders`, `threejs-materials`, `threejs-performance`, `threejs-physics`, `threejs-postprocessing`, `threejs-shaders`, `threejs-textures`, `threejs-webxr`, `threejs-accessibility`, `threejs-debugging`, `threejs-scene`, `threejs-spatial-data`, `threejs-testing`, `threejs-upgrade`, `threejs-web` |
| `tester` | `solid-2.0`, `reactivity-diagnostics`, `agent-loops`, `threejs-testing`, `threejs-performance` |
| `uiux-designer` | `design-guidelines`, `frontend-design`, `design-taste-frontend`, `unslop`, `animation-vocabulary`, `apple-design`, `ask-emil`, `choreograph`, `emil-design-eng`, `find-animation-opportunities`, `learn-taste`, `pick-ui-library`, `impeccable` |

`datasheets` is shared by the subagents that read component specifications: hardware design, firmware drivers, interface contracts, sensor error budgets, and independent verification. `embedded-hardware` owns the sourcing, KiCad, and PCB design workflow skills; `verification-test` has the analysis and verification skills it needs to review boards independently and runs the `pcb-verify` scripts from `.opencode/skills/pcb-design-workflow/scripts/` by path without loading the design-authoring workflow. The dashboard design and UI roles share the design-guidelines, frontend-design, and design skills; `frontend` owns the Solid 2.0 skills and `reviewer`/`tester` share the review and test subsets. `orchestrator` keeps the OpenCode tooling skills it needs to maintain this setup and report OpenCode defects upstream. The Three.js community skills are assigned by use: `frontend` and `reviewer` can request all 24, `tester` can request only `threejs-testing` and `threejs-performance`, and every other agent is denied. `hci-research` holds the academic and research writing skills (`academic-humanizer`, `sciwrite-manuscript`, `sciwrite-outreach`, `sciwrite-process`, `sciwrite-proposals`, `sciwrite-prose`, `sciwrite-publish`) for thesis drafting and editing; all other agents are denied. It keeps the whole `thesis/` directory — APA/IEEE Markdown and WordCraft `.docx` files — in lockstep with Auris development.

OpenCode's skill permission rules gate the model-invoked `skill` tool, the advertised skills list, and `skill://` reads. Treat the assignment as a model-tool policy rather than a hard security boundary against deliberate user-supplied attachments (`@skill-id` mentions) or the `/api/experimental/session/{id}/skill` endpoint, and do not use those paths to load skills outside an agent's assignment.

Every project or newly installed skill is assigned to at least one subagent that can use it; deny it for all other agents and never leave it available to every agent or to `chat`. Update the role file frontmatter, the dashboard charter when applicable, and this table together.

## Subagent models and fallback

`verification-test` sets `model: opencode/deepseek-v4.1-flash-free` (DeepSeek V4.1 Flash 1214 Free) and falls back to `opencode-go/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214). Every other specialist subagent role and `.opencode/agents/orchestrator.md` sets `model: opencode-go/subq-savant-1.4-free` (SubQ Savant 1.4 Free) and falls back to `opencode/deepseek-v4.1-flash-free`, then `opencode-go/deepseek-v4.1-flash`, when the primary is token-exhausted or unavailable. `.opencode/opencode.json` applies the same SubQ default to the built-in `general` and `explore` subagents, which share the SubQ fallback chain. `.opencode/plugins/model-fallback.ts` implements these chains through the `session.retry` hook because OpenCode 2.6.6 has no native fallback-model configuration; a switch persists for the rest of that session. `chat` keeps the session model chosen by the user.

## Delegation chain

- `orchestrator` is the default primary agent; the user can also select `chat` as a primary agent.
- `chat` launches only `orchestrator` when project work needs execution.
- `orchestrator` launches the embedded and dashboard specialist subagents. Each specialist does not launch further subagents.
- Every task is compartmentalized into independent units once identified, with each unit assigned to a subagent; the number of subagents working on a task and the number of shells, processes, or threads used are maximized, running independent units and commands in parallel without conflicting writes.
- After work is integrated or a process changes, `orchestrator` sends embedded or process work to `verification-test` and dashboard changes to `reviewer` for independent review. Issues go back to the owning specialist or orchestrator for fixes, then the reviewer re-reviews until all blocking issues are resolved. Remaining issues require explicit user acceptance.
- Specialists work from `AGENTS.md`, `.opencode/dashboard-guidelines.md` when relevant, and their own role prompt. They do not edit `AGENTS.md`, `.opencode/opencode.json`, or `.opencode/**`.
- Decisions that pin something listed as unpinned in `AGENTS.md` go back to the user, directly or through the chat agent.
- The orchestrator reports failed checks and unresolved risks; a claim without evidence is not complete.

## Maintaining and creating role documents

- The orchestrator routinely writes the markdown files describing the chat agent and the subagents: `.opencode/agents/chat.md`, `.opencode/agents/<id>.md`, its own `.opencode/agents/orchestrator.md`, the dashboard role charters in `.opencode/charters/`, `.opencode/dashboard-guidelines.md`, and this roster.
- After every completed work cycle, and whenever responsibilities, delegation patterns, boundaries, tools, or recurring failure modes change, the orchestrator reviews and updates them to match actual practice.
- Whenever a skill is installed or changed, the orchestrator assigns it to the subagent(s) that can use it in their role files (`skill` resource `*` denied first, then only the assigned skill IDs allowed), updates the dashboard charter when the role is a dashboard role, updates the skill assignment table here, and leaves it denied for every other agent and for `chat`. The relevant reviewer checks the effective per-agent skill permissions on review.
- Keep the chat agent's role description current for how it clarifies, routes, and reports. Keep each subagent's role current for what it receives and returns.
- Creating a new subagent when necessary is a first-class part of orchestration. When a task needs a capability the roster does not cover, or a responsibility has no suitable owner, the orchestrator creates a new subagent role file `.opencode/agents/<kebab-case-id>.md` with valid frontmatter (description, `mode: subagent`, color, and permissions denying subagent launches, edits to `AGENTS.md`, `.opencode/**`, and all skills by default before allowing only the skills that role can use), adds that agent ID to its own allowed subagent targets, and updates this roster and any affected role description or `AGENTS.md` text. Do not stretch an ill-fitting existing role or leave the need unassigned.
- Do not duplicate existing roles; if an existing specialist fits the need, extend its scope instead of creating a near-duplicate. Verify new agents load with the intended mode and permissions.
- Updates are durable and concise, with valid agent frontmatter and unchanged existing agent IDs. One-off task details belong in task results, not in role documents.

## Dashboard web GUI

`dashboard/` contains only the web GUI application, built with Solid 2.0 and Three.js and reachable only on the local network. Its OpenCode setup is part of the unified root setup: dashboard agents are in `.opencode/agents/`, their generic charters in `.opencode/charters/`, web GUI rules in `.opencode/dashboard-guidelines.md` (loaded through `instructions` in `.opencode/opencode.json`), installed skills in `.opencode/skills/`, scripts in `.opencode/scripts/`, and the skill lock in `.opencode/skills-lock.json`. There is no separate dashboard `.opencode/` directory. The orchestrator keeps each dashboard charter and its active definition in lockstep.
