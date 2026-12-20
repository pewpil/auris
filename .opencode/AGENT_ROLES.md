# Auris agent roles

This is the role roster for the project-local OpenCode setup. The executable role prompts are in `.opencode/agents/`; the orchestrator routinely writes and maintains this roster and the role markdown files for the chat agent and subagents, and creates a new subagent role whenever necessary, including when a need has no owner.

## Chat agent: chat

| Field | Value |
|---|---|
| Agent ID | `chat` |
| Mode | primary, default agent for this project |
| Role | User-facing conversation: clarifies requests, routes work through the orchestrator, reports verified results, and does not edit or run shell work directly |
| Role file | `.opencode/agents/chat.md` |

The chat agent is the agent the user talks to by default. It owns the conversation and launches the orchestrator subagent for project work; it does not call specialist subagents or modify project files.

## Orchestrator agent: orchestrator

| Field | Value |
|---|---|
| Agent ID | `orchestrator` |
| Mode | all (selectable as a primary agent; also launchable by the chat agent as a subagent) |
| Role | Receives the user's request or chat's brief, assigns and delegates tasks to specialist subagents, integrates and verifies results, reports the outcome, and maintains or creates the role markdown files |
| Role file | `.opencode/agents/orchestrator.md` |

The orchestrator is the only agent that edits `AGENTS.md`, `.opencode/opencode.json`, `.opencode/AGENT_ROLES.md`, and the role files in `.opencode/agents/`. The user can select it directly as a primary agent, or the chat agent can launch it as a subagent.

## Specialist subagents

| Agent ID | Role | Delegate when | Main outputs |
|---|---|---|---|
| `embedded-firmware` | Embedded Firmware Engineer | ESP32 firmware, sensor drivers, sampling and timestamps, USB device transport, flashing and firmware tests need work | Firmware changes, timing and build evidence, interface notes |
| `embedded-hardware` | Embedded Hardware Engineer | Schematics, PCB, power, USB, connectors, sensor and camera integration, BOM, or manufacturing checks need work | Board design and checks, part choices, bring-up requirements |
| `embedded-systems` | Embedded Systems Architect | Interfaces, USB topology, Pi integration, timing and latency budgets, or cross-board decisions need work | Architecture notes, interface contracts, decision records, risk list |
| `sensing-fusion` | Sensing and Fusion Engineer | Coordinate frames, calibration, ArUco or inertial processing, time sync, or landing-point estimation need work | Algorithms, calibration and test data, error and uncertainty metrics |
| `audio-rendering` | Audio Rendering Engineer | Binaural rendering, spatial cues, DSP, USB audio output, or audio latency behavior need work | Renderer design or code, latency and cost estimates or measurements |
| `hci-research` | HCI Research Engineer | Accessibility, research questions, study design, ethics, metrics, or thesis claims need work | Study protocols, instruments, analysis plans, evidence-backed claims |
| `verification-test` | Verification and Test Engineer and independent reviewer | Acceptance criteria, review of tasks and processes, bench or hardware-in-the-loop tests, measurements, or re-review after fixes need work | Review findings with owners, test plans, measured results, pass or fail verdicts, unresolved issues |

## Skill assignments

Skill permissions are deny-by-default. `.opencode/opencode.json` denies every skill globally, and each role file in `.opencode/agents/` denies `*` before allowing only the skill IDs that role can use. `chat` has no skills. OpenCode's built-in `browser` skill stays denied by OpenCode's own agent policy.

| Agent | Assigned skills |
|---|---|
| `orchestrator` | `opencode`, `report` |
| `embedded-firmware` | `datasheets` |
| `embedded-hardware` | `bom`, `datasheets`, `digikey`, `element14`, `emc`, `jlcpcb`, `kicad`, `kicad-mcp`, `lcsc`, `mouser`, `pcb-current-check`, `pcb-design-workflow`, `pcb-fab-export`, `pcb-placement`, `pcb-routing`, `pcb-schematic`, `pcb-verify`, `pcbway`, `spice` |
| `embedded-systems` | `datasheets` |
| `sensing-fusion` | `datasheets` |
| `audio-rendering` | none |
| `hci-research` | none |
| `verification-test` | `datasheets`, `emc`, `kicad`, `pcb-current-check`, `pcb-verify`, `spice` |

`datasheets` is shared by the subagents that read component specifications: hardware design, firmware drivers, interface contracts, sensor error budgets, and independent verification. `embedded-hardware` owns the sourcing, KiCad, and PCB design workflow skills; `verification-test` has the analysis and verification skills it needs to review boards independently and runs the `pcb-verify` scripts from `.opencode/skills/pcb-design-workflow/scripts/` by path without loading the design-authoring workflow. `orchestrator` keeps the OpenCode tooling skills it needs to maintain this setup and report OpenCode defects upstream.

OpenCode 2.5.1 enforces skill permissions for the model-invoked `skill` tool, the advertised skills list, and `skill://` reads, but it does not block explicit user-supplied prompt skill attachments (`@skill-id` mentions) or the `/api/experimental/session/{id}/skill` endpoint. Treat the assignment as a model-tool policy rather than a hard security boundary against deliberate user-supplied attachments, and do not use those paths to load skills outside an agent's assignment.

Every project or newly installed skill is assigned to at least one subagent that can use it; deny it for all other agents and never leave it available to every agent or to `chat`. Update the role file frontmatter and this table together.

## Delegation chain

- The user can talk to `chat` or select `orchestrator` directly as a primary agent.
- `chat` launches only `orchestrator` when project work needs execution.
- `orchestrator` launches the specialist subagents. Each specialist does not launch further subagents.
- Every task is compartmentalized into independent units once identified, with each unit assigned to a subagent; the number of subagents working on a task and the number of shells, processes, or threads used are maximized, running independent units and commands in parallel without conflicting writes.
- After work is integrated or a process changes, `orchestrator` sends it to `verification-test` for independent review. Issues go back to the owning specialist or orchestrator for fixes, then `verification-test` re-reviews until all blocking issues are resolved. Remaining issues require explicit user acceptance.
- Specialists work from `AGENTS.md` and their own role prompt. They do not edit `AGENTS.md`, `.opencode/opencode.json`, or `.opencode/**`.
- Decisions that pin something listed as unpinned in `AGENTS.md` go back to the user, directly or through the chat agent.
- The orchestrator reports failed checks and unresolved risks; a claim without evidence is not complete.

## Maintaining and creating role documents

- The orchestrator routinely writes the markdown files describing the chat agent and the subagents: `.opencode/agents/chat.md`, `.opencode/agents/<id>.md`, its own `.opencode/agents/orchestrator.md`, and this roster.
- After every completed work cycle, and whenever responsibilities, delegation patterns, boundaries, tools, or recurring failure modes change, the orchestrator reviews and updates them to match actual practice.
- Whenever a skill is installed or changed, the orchestrator assigns it to the subagent(s) that can use it in their role files (`skill` resource `*` denied first, then only the assigned skill IDs allowed), updates the skill assignment table here, and leaves it denied for every other agent and for `chat`. `verification-test` checks the effective per-agent skill permissions on review.
- Keep the chat agent's role description current for how it clarifies, routes, and reports. Keep each subagent's role current for what it receives and returns.
- Creating a new subagent when necessary is a first-class part of orchestration. When a task needs a capability the roster does not cover, or a responsibility has no suitable owner, the orchestrator creates a new subagent role file `.opencode/agents/<kebab-case-id>.md` with valid frontmatter (description, `mode: subagent`, color, and permissions denying subagent launches, edits to `AGENTS.md`, `.opencode/opencode.json`, and `.opencode/**`, and all skills by default before allowing only the skills that role can use), adds that agent ID to its own allowed subagent targets, and updates this roster and any affected role description or `AGENTS.md` text. Do not stretch an ill-fitting existing role or leave the need unassigned.
- Do not duplicate existing roles; if an existing specialist fits the need, extend its scope instead of creating a near-duplicate. Verify new agents load with the intended mode and permissions.
- Updates are durable and concise, with valid agent frontmatter and unchanged existing agent IDs. One-off task details belong in task results, not in role documents.
