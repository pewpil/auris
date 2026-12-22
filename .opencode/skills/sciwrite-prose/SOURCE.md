# sciwrite-prose

- Upstream: https://github.com/dvdsosa/scientific-writing-skills
- Upstream path: `skills/sciwrite-prose`
- Upstream commit: `2eb42c9afb4c9edd4ad5c3a4ae9351e139bae0a0`
- Upstream commit date: 2026-11-08
- Retrieved: 2026-12-22
- License: MIT
- License URL: https://github.com/dvdsosa/scientific-writing-skills/blob/master/LICENSE
- Installed: project-root `.opencode/skills/sciwrite-prose`, 2026-12-22; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `2eb42c9afb4c9edd4ad5c3a4ae9351e139bae0a0`, `computedHash` `4db53328bd6b30d5e65d43ef91ad8fda5917d611aca37db6ac32c8aa15e59461`, `installMode` `copy`, `skillPath` `skills/sciwrite-prose/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/sciwrite-prose` — 51/HIGH, recommendation `DO_NOT_INSTALL`, 5 findings, coverage 100.0% (12/12 components). Manual triage: 1 HIGH `Rogue Agent` false positive on the `extract_text.py` docstring phrase `write skill`; 1 MEDIUM `MCP Least Privilege` is the missing tool-scope declaration (detected `file_read`); 2 MEDIUM `MCP Rug Pull` findings are unpinned `npx skills` install instructions in `SKILL.md`; 1 MEDIUM `Output Handling` finding is prose (`no cutting`) in `references/verbs-and-voice.md`. The four bundled Python scripts (1,394 lines, stdlib only) read local files and zip archives with no network, subprocess, eval, or credential access. Static review cannot prove safety.
- Gate: loading requires the `ask` permission; assigned to `hci-research`.
- Regeneration: `.opencode/scripts/skill-install sciwrite-prose` reinstalls the skill from the pinned commit into `.opencode/skills/sciwrite-prose` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) 2026 David Sosa-Trejo; keep attribution. The shared tracked license copy is `.opencode/skills/LICENSE-dvdsosa-scientific-writing-skills`; the upstream `NOTICE` on the Stanford course material is preserved at `.opencode/skills/NOTICE-dvdsosa-scientific-writing-skills`. The repository is independent of Stanford; MIT covers the code and original prose, not the course.
