# threejs-postprocessing

- Upstream: https://github.com/CloudAI-X/threejs-skills
- Upstream path: `skills/threejs-postprocessing`
- Upstream commit: `208aaaf983468db1eb9d110ad3cb53afbd0039eb`
- Upstream commit date: 2026-12-22
- Retrieved: 2026-12-22
- License: MIT
- License URL: https://github.com/CloudAI-X/threejs-skills/blob/main/LICENSE
- Installed: dashboard project `.opencode/skills/threejs-postprocessing`, 2026-12-22; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `208aaaf983468db1eb9d110ad3cb53afbd0039eb`, `computedHash` `d6560fbdb33b0c8e8053ec03013b3140fdd18f407f84465cc0c159e358819946`, `installMode` `copy`, `skillPath` `skills/threejs-postprocessing/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of the pinned upstream repository copy (repo-level, not per-skill): 58/HIGH, recommendation `DO_NOT_INSTALL`, 30 findings, coverage 76.2% (16/21 components; 5 partially inspected, 0 uninspected). Manual triage: the findings are unpinned `npx @gltf-transform/cli` and `npx gltfjsx` documentation commands in `threejs-asset-pipeline`, README install commands (`mkdir ~/.claude`, `npx skills`), and prose/comment false positives (a console-warning sentence in the excluded React Three Fiber skill, and a raycaster comment in `threejs-interaction`). No scripts, hooks, MCP configuration, network tools, credential reads, or `allowed-tools` declarations are present; the package is instruction-only Markdown. Static review cannot prove safety. No findings touch this skill's directory.
- Gate: loading requires the `ask` permission; assigned to the frontend and reviewer roles. It is a community skill, not an official Three.js skill; the official `llms.txt`/`llms-full.txt` remains the baseline reference.
- Regeneration: `.opencode/scripts/skill-install threejs-postprocessing` reinstalls the skill from the pinned commit into `.opencode/skills/threejs-postprocessing` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) CloudAI-X; keep attribution. The shared tracked license copy is `.opencode/skills/LICENSE-cloudai-x-threejs-skills`; the per-skill `LICENSE` added by `skill-install` is ignored and not tracked.
