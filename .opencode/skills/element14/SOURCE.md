# element14

- Upstream: https://github.com/aklofas/kicad-happy
- Upstream path: `skills/element14`
- Upstream commit: `6b9767e19979cdef91631573753b1547efdbeab9`, tag `v3.0.2`
- Upstream commit date: 2026-11-15
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/aklofas/kicad-happy/blob/main/LICENSE
- Installed: project-root `.opencode/skills/element14`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `6b9767e19979cdef91631573753b1547efdbeab9`, `computedHash` `5ce9e80ceaa9c39e92bbdc9a2d97dcbd138eec327a7d2c0fc33074c9f52441f7`, `installMode` `copy`, `skillPath` `skills/element14/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/element14` — 42/MEDIUM, recommendation `CAUTION`, 6 findings, coverage 100.0% (6/6 components). Manual triage: HIGH `Privilege Escalation` documents loading element14 API credentials from `secrets.env`; MEDIUM `Data Exfiltration` is the `api.element14.com` catalog endpoint; MEDIUM `MCP Least Privilege` is the missing tool-scope declaration. Network use is limited to the element14 API.
- Gate: loading is allowed (`allow`) for `embedded-hardware`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install element14` reinstalls the skill from the pinned commit into `.opencode/skills/element14` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
