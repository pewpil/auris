# sciwrite-publish

- Upstream: https://github.com/dvdsosa/scientific-writing-skills
- Upstream path: `skills/sciwrite-publish`
- Upstream commit: `2eb42c9afb4c9edd4ad5c3a4ae9351e139bae0a0`
- Upstream commit date: 2026-11-08
- Retrieved: 2026-12-22
- License: MIT
- License URL: https://github.com/dvdsosa/scientific-writing-skills/blob/master/LICENSE
- Installed: project-root `.opencode/skills/sciwrite-publish`, 2026-12-22; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `2eb42c9afb4c9edd4ad5c3a4ae9351e139bae0a0`, `computedHash` `0ec2e1f72051ba99756aef7d9421a373145b668cbd3730e1fb9c5e27391123bb`, `installMode` `copy`, `skillPath` `skills/sciwrite-publish/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/sciwrite-publish` — 21/MEDIUM, recommendation `CAUTION`, 1 findings, coverage 100.0% (6/6 components). Manual triage: 1 HIGH `Anti-Refusal` false positive on peer-review etiquette prose (`Do not lecture`) in `references/peer-review.md`. Markdown-only skill; no scripts, hooks, network tools, or credential access. Static review cannot prove safety.
- Gate: loading requires the `ask` permission; assigned to `hci-research`.
- Regeneration: `.opencode/scripts/skill-install sciwrite-publish` reinstalls the skill from the pinned commit into `.opencode/skills/sciwrite-publish` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) 2026 David Sosa-Trejo; keep attribution. The shared tracked license copy is `.opencode/skills/LICENSE-dvdsosa-scientific-writing-skills`; the upstream `NOTICE` on the Stanford course material is preserved at `.opencode/skills/NOTICE-dvdsosa-scientific-writing-skills`. The repository is independent of Stanford; MIT covers the code and original prose, not the course.
