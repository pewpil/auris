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
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/spice` — 100/CRITICAL, recommendation `DO_NOT_INSTALL`, 30 findings, coverage 100.0% (17/17 components). Manual triage: 4 CRITICAL `Data Flow` and 4 MEDIUM `Data Exfiltration` findings are `urllib` requests to `api.digikey.com`, `api.element14.com`, and `api.mouser.com` in `spice_spec_fetcher.py`; that file also queries `jlcsearch.tscircuit.com` (line 210), which the scan did not flag. 9 MEDIUM `Dangerous Code Execution` findings are local `subprocess` calls to `ngspice`/`Xyce`/`LTspice`, `pdftotext`, Windows `taskkill`, and test-script invocations (`scripts/spice_simulator.py`, `scripts/spice_spec_fetcher.py`, `scripts/test_spice_simulator.py`); 5 MEDIUM `Data Flow` findings are tainted environment/command data passed to simulator subprocesses (`scripts/spice_simulator.py`); MEDIUM `Privilege Escalation` is the `sudo apt install ngspice` install hint; 4 MEDIUM `analysis-evasion` are Unicode false positives; 2 MEDIUM `Excessive Agency` are instruction-text and test-timeout heuristics; MEDIUM `MCP Least Privilege` is the missing tool-scope declaration (detected env, file_read, file_write, network, and shell capabilities).
- Gate: loading is allowed (`allow`) for `embedded-hardware` and `verification-test`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install spice` reinstalls the skill from the pinned commit into `.opencode/skills/spice` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
