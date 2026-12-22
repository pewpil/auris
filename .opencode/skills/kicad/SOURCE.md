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
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/kicad` — 100/CRITICAL, recommendation `DO_NOT_INSTALL`, 51 findings, coverage 97.7% (126/129 components). Manual triage: 7 CRITICAL `Data Flow` and 6 MEDIUM `Data Exfiltration` findings are `urllib` requests to `api.digikey.com`, `api.mouser.com`, and `api.element14.com` in `lifecycle_engine.py`; that file also queries `jlcsearch.tscircuit.com` (lines 493 and 881), which the scan did not flag. HIGH `Privilege Escalation` is the OAuth token cache; 23 MEDIUM `analysis-evasion` are Unicode mixed-script false positives; 5 MEDIUM `Dangerous Code Execution` are local `subprocess` calls to `pdftotext` (`review/scripts/deep_review_gate.py`), `gh` (`scripts/export_issues.py`; creates GitHub issues only with `--create`, dry-run by default), and the sibling `emc` skill's `analyze_emc.py` (`scripts/what_if.py`); LOW `Dangerous Code Execution` is dynamic `getattr` in `scripts/fab_release_gate.py`; MEDIUM `MCP Least Privilege` is the missing tool-scope declaration (detected env, file_read, file_write, network, and shell capabilities); MEDIUM `Excessive Agency` are instruction-text heuristics; MEDIUM `Agent Snooping` is a documentation reference to `skills/datasheets/SKILL.md`. Coverage 97.7%: 3 partially inspected, 0 uninspected.
- Gate: loading is allowed (`allow`) for `embedded-hardware` and `verification-test`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install kicad` reinstalls the skill from the pinned commit into `.opencode/skills/kicad` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
