# pcb-current-check

- Upstream: https://github.com/hminhphi/kicad-pcb-workflow
- Upstream path: `skills/pcb-current-check`
- Upstream commit: `7d457ccd2f8246f9cb9e9ef71db79e9de0bae45d`
- Upstream commit date: 2026-11-28
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/hminhphi/kicad-pcb-workflow/blob/main/LICENSE
- Installed: project-root `.opencode/skills/pcb-current-check`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `7d457ccd2f8246f9cb9e9ef71db79e9de0bae45d`, `computedHash` `59b7f2398c68a893d5888242e475e601f73c2d35fbcddda896d5a8c6856f3dbe`, `installMode` `copy`, `skillPath` `skills/pcb-current-check/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/pcb-current-check` — 7/LOW, recommendation `SAFE`, 1 findings, coverage 100.0% (4/4 components). Manual triage: MEDIUM `MCP Least Privilege` is the missing tool-scope declaration (detected file write capability); Python scripts compute current from netlist and pad data.
- Gate: loading is allowed (`allow`) for `embedded-hardware` and `verification-test`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install pcb-current-check` reinstalls the skill from the pinned commit into `.opencode/skills/pcb-current-check` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) hminhphi; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-pcb-workflow`.
