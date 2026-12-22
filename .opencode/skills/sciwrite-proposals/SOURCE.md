# sciwrite-proposals

- Upstream: https://github.com/dvdsosa/scientific-writing-skills
- Upstream path: `skills/sciwrite-proposals`
- Upstream commit: `2eb42c9afb4c9edd4ad5c3a4ae9351e139bae0a0`
- Upstream commit date: 2026-11-08
- Retrieved: 2026-12-22
- License: MIT
- License URL: https://github.com/dvdsosa/scientific-writing-skills/blob/master/LICENSE
- Installed: project-root `.opencode/skills/sciwrite-proposals`, 2026-12-22; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `2eb42c9afb4c9edd4ad5c3a4ae9351e139bae0a0`, `computedHash` `5530a7e82719f14aa032331b30e65433616423cf120119aceab39a0dd8aee3bd`, `installMode` `copy`, `skillPath` `skills/sciwrite-proposals/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/sciwrite-proposals` — 43/MEDIUM, recommendation `CAUTION`, 3 findings, coverage 75.0% (3/4 components). Manual triage: 3 HIGH `analysis-evasion` findings report `references/letters.md` as only partially inspected by the static parser (coverage 75.0%; 3/4 components, 0 uninspected). Manual review found only Markdown guidance and letter templates in `letters.md` (262 lines); no scripts, hooks, network tools, or credential access. Static review cannot prove safety.
- Gate: loading requires the `ask` permission; assigned to `hci-research`.
- Regeneration: `.opencode/scripts/skill-install sciwrite-proposals` reinstalls the skill from the pinned commit into `.opencode/skills/sciwrite-proposals` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) 2026 David Sosa-Trejo; keep attribution. The shared tracked license copy is `.opencode/skills/LICENSE-dvdsosa-scientific-writing-skills`; the upstream `NOTICE` on the Stanford course material is preserved at `.opencode/skills/NOTICE-dvdsosa-scientific-writing-skills`. The repository is independent of Stanford; MIT covers the code and original prose, not the course.
