# lcsc

- Upstream: https://github.com/aklofas/kicad-happy
- Upstream path: `skills/lcsc`
- Upstream commit: `6b9767e19979cdef91631573753b1547efdbeab9`, tag `v3.0.2`
- Upstream commit date: 2026-11-15
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/aklofas/kicad-happy/blob/main/LICENSE
- Installed: project-root `.opencode/skills/lcsc`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `6b9767e19979cdef91631573753b1547efdbeab9`, `computedHash` `d29df04d97a0150bcade1e3bd5bee20fdcf8c46813cdbca2e900eb6dc0131fb2`, `installMode` `copy`, `skillPath` `skills/lcsc/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/lcsc` — 20/LOW, recommendation `SAFE`, 3 findings, coverage 100.0% (8/8 components). Manual triage: 2 MEDIUM `analysis-evasion` findings are Unicode mixed-script false positives; MEDIUM `MCP Least Privilege` is the missing tool-scope declaration. Scripts query `jlcsearch.tscircuit.com` and `wmsc.lcsc.com` for search and part data.
- Gate: loading is allowed (`allow`) for `embedded-hardware`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install lcsc` reinstalls the skill from the pinned commit into `.opencode/skills/lcsc` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
