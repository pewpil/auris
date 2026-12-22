# emc

- Upstream: https://github.com/aklofas/kicad-happy
- Upstream path: `skills/emc`
- Upstream commit: `6b9767e19979cdef91631573753b1547efdbeab9`, tag `v3.0.2`
- Upstream commit date: 2026-11-15
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/aklofas/kicad-happy/blob/main/LICENSE
- Installed: project-root `.opencode/skills/emc`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `6b9767e19979cdef91631573753b1547efdbeab9`, `computedHash` `ea2a3ca7f09b0623935bb968c782e5f1cec28c9354e9b44f5b1fb7180af68e93`, `installMode` `copy`, `skillPath` `skills/emc/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/emc` — 30/MEDIUM, recommendation `CAUTION`, 6 findings, coverage 100.0% (14/14 components). Manual triage: 4 MEDIUM `analysis-evasion` findings are Unicode mixed-script false positives; MEDIUM `MCP Least Privilege` is the missing tool-scope declaration; MEDIUM `Dangerous Code Execution` is a test invoking a bundled script with `--help`. Local formula/rule scripts only; no network calls were found.
- Gate: loading is allowed (`allow`) for `embedded-hardware` and `verification-test`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install emc` reinstalls the skill from the pinned commit into `.opencode/skills/emc` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
