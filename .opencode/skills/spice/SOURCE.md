# spice

- Upstream: https://github.com/aklofas/kicad-happy
- Upstream path: `skills/spice`
- Upstream commit: `6b9767e19979cdef91631573753b1547efdbeab9`, tag `v3.0.2`
- Upstream commit date: 2026-11-15
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/aklofas/kicad-happy/blob/main/LICENSE
- Installed: project-root `.opencode/skills/spice`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `6b9767e19979cdef91631573753b1547efdbeab9`, `computedHash` `5a075730442a89bad984e7d7a1d0b344f6d45fed478a7f8523e747540dd9f7c2`, `installMode` `copy`, `skillPath` `skills/spice/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/spice` — 100/CRITICAL, recommendation `DO_NOT_INSTALL`, 30 findings, coverage 100.0% (17/17 components). Manual triage: CRITICAL `Data Flow`/MEDIUM `Data Exfiltration` findings are `urllib` requests to `api.digikey.com`, `api.mouser.com`, `api.element14.com`, and `jlcsearch.tscircuit.com` in `spice_spec_fetcher.py`; MEDIUM `Dangerous Code Execution` are local `subprocess` calls to `ngspice`/`Xyce`/`LTspice`, `pdftotext`, and Windows `taskkill`; MEDIUM `Privilege Escalation` is the `sudo apt install ngspice` install hint; 4 MEDIUM `analysis-evasion` are Unicode false positives; 2 MEDIUM `Excessive Agency` are instruction-text/test-timeout heuristics; MEDIUM `MCP Least Privilege` is the missing tool-scope declaration.
- Gate: loading requires the `ask` permission; assigned to `embedded-hardware` and `verification-test`.
- Regeneration: `.opencode/scripts/skill-install spice` reinstalls the skill from the pinned commit into `.opencode/skills/spice` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
