# datasheets

- Upstream: https://github.com/aklofas/kicad-happy
- Upstream path: `skills/datasheets`
- Upstream commit: `6b9767e19979cdef91631573753b1547efdbeab9`, tag `v3.0.2`
- Upstream commit date: 2026-11-15
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/aklofas/kicad-happy/blob/main/LICENSE
- Installed: project-root `.opencode/skills/datasheets`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `6b9767e19979cdef91631573753b1547efdbeab9`, `computedHash` `60730b8a43832a316dd7beaeccd84bd109410c6ce3b5406a428ce7d2c918240f`, `installMode` `copy`, `skillPath` `skills/datasheets/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/datasheets` — 43/MEDIUM, recommendation `CAUTION`, 12 findings, coverage 100.0% (69/69 components). Manual triage: 4 MEDIUM `analysis-evasion` findings are Unicode mixed-script false positives; MEDIUM `MCP Least Privilege` is the missing tool-scope declaration (detected file_read, file_write, network, and shell capabilities); 7 `Dangerous Code Execution` findings are 4 MEDIUM local `subprocess` calls to the bundled analyzer and `pdfinfo`/`pdftotext` (poppler) plus 3 LOW `getattr` dynamic access. No outbound network calls were found in the skill's own scripts.
- Gate: loading is allowed (`allow`) for `embedded-hardware`, `embedded-firmware`, `embedded-systems`, `sensing-fusion`, and `verification-test`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install datasheets` reinstalls the skill from the pinned commit into `.opencode/skills/datasheets` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
