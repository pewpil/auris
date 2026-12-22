# pcb-design-workflow

- Upstream: https://github.com/hminhphi/kicad-pcb-workflow
- Upstream path: `skills/pcb-design-workflow`
- Upstream commit: `7d457ccd2f8246f9cb9e9ef71db79e9de0bae45d`
- Upstream commit date: 2026-11-28
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/hminhphi/kicad-pcb-workflow/blob/main/LICENSE
- Installed: project-root `.opencode/skills/pcb-design-workflow`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `7d457ccd2f8246f9cb9e9ef71db79e9de0bae45d`, `computedHash` `dde6c033bf9d8f28f3d3889d5df631818bbe54a112044d55980f4c52d9cb57df`, `installMode` `copy`, `skillPath` `skills/pcb-design-workflow/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/pcb-design-workflow` — 100/CRITICAL, recommendation `DO_NOT_INSTALL`, 24 findings, coverage 54.2% (26/48 components). Manual triage: HIGH findings: 8 `analysis-evasion` are references to `.mjs` scripts only partially inspected because of the static parser limit, 1 `Agent Snooping` is the upstream case-study mention of `~/.gemini/config/skills/`, 1 `Tool Misuse` is a code comment, 2 `Data Exfiltration` are `subprocess` environments that pass `KIPRJMOD`; MEDIUM findings are `subprocess` calls to `kicad-cli`/KiCad Python, MCP bridge timeout settings, and the missing tool-scope declaration. Coverage 54.2%: 22 of 48 components are partially inspected `.mjs` scripts (0 uninspected); inspect the `.mjs` scripts before treating the strict gate as passed.
- Gate: loading requires the `ask` permission; assigned to `embedded-hardware`.
- Regeneration: `.opencode/scripts/skill-install pcb-design-workflow` reinstalls the skill from the pinned commit into `.opencode/skills/pcb-design-workflow` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) hminhphi; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-pcb-workflow`.
