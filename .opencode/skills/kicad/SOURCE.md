# kicad

- Upstream: https://github.com/aklofas/kicad-happy
- Upstream path: `skills/kicad`
- Upstream commit: `6b9767e19979cdef91631573753b1547efdbeab9`, tag `v3.0.2`
- Upstream commit date: 2026-11-15
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/aklofas/kicad-happy/blob/main/LICENSE
- Installed: project-root `.opencode/skills/kicad`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `6b9767e19979cdef91631573753b1547efdbeab9`, `computedHash` `aacfb82f4d83f1a48f6ed2671aae0ca66ec46b1c0c7537b27e06cbe507f4b6f9`, `installMode` `copy`, `skillPath` `skills/kicad/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/kicad` — 100/CRITICAL, recommendation `DO_NOT_INSTALL`, 51 findings, coverage 97.7% (126/129 components). Manual triage: CRITICAL `Data Flow`/MEDIUM `Data Exfiltration` findings are `urllib` requests to `api.digikey.com`, `api.mouser.com`, `api.element14.com`, and `jlcsearch.tscircuit.com` in `lifecycle_engine.py`; HIGH `Privilege Escalation` is the OAuth token cache; 23 MEDIUM `analysis-evasion` are Unicode mixed-script false positives; MEDIUM `Dangerous Code Execution` are local `subprocess` calls to `kicad-cli` and `gh` (`export_issues.py` creates GitHub issues only with `--create`, dry-run by default); MEDIUM `Excessive Agency` are instruction-text heuristics; MEDIUM `Agent Snooping` is a documentation reference to `skills/datasheets/SKILL.md`. Coverage 97.7%: 3 partially inspected, 0 uninspected.
- Gate: loading requires the `ask` permission; assigned to `embedded-hardware` and `verification-test`.
- Regeneration: `.opencode/scripts/skill-install kicad` reinstalls the skill from the pinned commit into `.opencode/skills/kicad` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
