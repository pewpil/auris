# digikey

- Upstream: https://github.com/aklofas/kicad-happy
- Upstream path: `skills/digikey`
- Upstream commit: `6b9767e19979cdef91631573753b1547efdbeab9`, tag `v3.0.2`
- Upstream commit date: 2026-11-15
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/aklofas/kicad-happy/blob/main/LICENSE
- Installed: project-root `.opencode/skills/digikey`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `6b9767e19979cdef91631573753b1547efdbeab9`, `computedHash` `09f040e4887152df6849ef8de2006f7dd69a0ec2f334c4318aae1c94949e1ec8`, `installMode` `copy`, `skillPath` `skills/digikey/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/digikey` — 100/CRITICAL, recommendation `DO_NOT_INSTALL`, 14 findings, coverage 100.0% (6/6 components). Manual triage: CRITICAL `Data Flow`/MEDIUM `Data Exfiltration` findings are `urllib` requests to `api.digikey.com` (OAuth token and part search); HIGH `Privilege Escalation` documents loading DigiKey credentials from `~/.config/secrets.env`; MEDIUM `analysis-evasion` is a Unicode false positive; MEDIUM `MCP Least Privilege` is the missing tool-scope declaration. Network use is limited to the DigiKey API.
- Gate: loading is allowed (`allow`) for `embedded-hardware`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install digikey` reinstalls the skill from the pinned commit into `.opencode/skills/digikey` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Andrew Klofas; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-happy`.
