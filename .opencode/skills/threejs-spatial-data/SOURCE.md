# threejs-spatial-data

- Upstream: https://github.com/cesartevisual/threejs-skills
- Upstream path: `skills/threejs-spatial-data`
- Upstream commit: `b7d31cb4a05806ace4143fb33f840e51fc871827`
- Upstream commit date: 2026-12-08
- Retrieved: 2026-12-22
- License: MIT
- License URL: https://github.com/cesartevisual/threejs-skills/blob/main/LICENSE
- Installed: dashboard project `.opencode/skills/threejs-spatial-data`, 2026-12-22; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `b7d31cb4a05806ace4143fb33f840e51fc871827`, `computedHash` `83860c1003eb8a8e519bf86849698f90a5eb633f751dff43a244afc33d720eed`, `installMode` `copy`, `skillPath` `skills/threejs-spatial-data/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of the pinned upstream repository copy (repo-level, not per-skill): 100/CRITICAL, recommendation `DO_NOT_INSTALL`, 35 findings, coverage 100.0% (53/53 components; 0 partially inspected, 0 uninspected). Manual triage: 26 findings are README table-of-contents paths classified as skill enumeration, 4 are unpinned `npx skills` install commands in the README, 2 are 'reset state' game/particle prose, 1 is 'pad input' game prose, 1 is an 'Edit skill' README sentence, and 1 is the CI-only `.github/validate.py`. All are false positives for malicious intent; the skills are instruction-only Markdown with no scripts, hooks, MCP configuration, network tools, credential reads, or `allowed-tools` declarations. Static review cannot prove safety. No findings touch this skill's directory.
- Gate: loading requires the `ask` permission; assigned to the frontend and reviewer roles. It is a community skill, not an official Three.js skill; the official `llms.txt`/`llms-full.txt` remains the baseline reference.
- Regeneration: `.opencode/scripts/skill-install threejs-spatial-data` reinstalls the skill from the pinned commit into `.opencode/skills/threejs-spatial-data` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) Three.js Skills contributors; keep attribution. The shared tracked license copy is `.opencode/skills/LICENSE-cesartevisual-threejs-skills`; the per-skill `LICENSE` added by `skill-install` is ignored and not tracked.
