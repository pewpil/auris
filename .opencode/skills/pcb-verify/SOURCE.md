# pcb-verify

- Upstream: https://github.com/hminhphi/kicad-pcb-workflow
- Upstream path: `skills/pcb-verify`
- Upstream commit: `7d457ccd2f8246f9cb9e9ef71db79e9de0bae45d`
- Upstream commit date: 2026-11-28
- Retrieved: 2026-12-20
- License: MIT
- License URL: https://github.com/hminhphi/kicad-pcb-workflow/blob/main/LICENSE
- Installed: project-root `.opencode/skills/pcb-verify`, 2026-12-20; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `7d457ccd2f8246f9cb9e9ef71db79e9de0bae45d`, `computedHash` `362cc821e2b915a1df53fd756088c1d5895c47e9ce4409ea4f3c9de525939680`, `installMode` `copy`, `skillPath` `skills/pcb-verify/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/pcb-verify` — 0/LOW, recommendation `SAFE`, 0 findings, coverage 100.0% (2/2 components). Manual triage: No findings; Markdown-only skill.
- Gate: loading is allowed (`allow`) for `embedded-hardware` and `verification-test`. This KiCad set was vendored before the installed security gate and is not gated by `security-review`/`security-audit`; see the evaluation above.
- Regeneration: `.opencode/scripts/skill-install pcb-verify` reinstalls the skill from the pinned commit into `.opencode/skills/pcb-verify` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) hminhphi; keep attribution. The vendored license copy is `.opencode/skills/LICENSE-kicad-pcb-workflow`.
