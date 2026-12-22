# bom

- Upstream: https://github.com/aklofas/kicad-happy
- Upstream path: `skills/bom`
- Upstream commit: `6b9767e19979cdef91631573753b1547efdbeab9`, tag `v3.0.2`
- Upstream commit date: 2026-11-15
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/aklofas/kicad-happy/blob/main/LICENSE
- Installed: project-root `.opencode/skills/bom`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `6b9767e19979cdef91631573753b1547efdbeab9`, `computedHash` `089b7196adb5b1db7573cff4b25a980fd0c471fcd485abec051758d5bdf767cf`, `installMode` `copy`, `skillPath` `skills/bom/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/bom` — 46/MEDIUM, recommendation `CAUTION`, 4 findings, coverage 100.0% (12/12 components). Manual triage: 2 HIGH `Tool Misuse` findings are documented cleanup commands (`rm -f datasheets/*.pdf`, `rm -rf bom/orders/`); MEDIUM `MCP Least Privilege` is the missing tool-scope declaration (detected file_read, file_write, and network capabilities); MEDIUM `Agent Snooping` is a documentation reference to `skills/jlcpcb/SKILL.md`. By inspection, scripts read and write KiCad files and make no outbound network calls.
- Gate: loading is allowed (`allow`) for `embedded-hardware`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install bom` reinstalls the skill from the pinned commit into `.opencode/skills/bom` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
