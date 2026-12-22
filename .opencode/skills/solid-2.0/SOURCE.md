# solid-2.0

- Upstream: https://github.com/solidjs/solid
- Upstream path: `packages/solid/skills/solid-2.0`
- Upstream commit: `3ac4e7b61d38c55b619c376e537a11aa40d619d6`
- Upstream commit date: 2026-12-21
- Retrieved: 2026-12-21
- License: MIT
- License URL: https://github.com/solidjs/solid/blob/main/LICENSE
- Installed: dashboard project `.opencode/skills/solid-2.0`, 2026-12-21; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `3ac4e7b61d38c55b619c376e537a11aa40d619d6`, `computedHash` `78419b4ce9dc2c12163c825ca532a05887cc8ddc2ca9a40cad3381828d64d0d4`, `installMode` `copy`, `skillPath` `packages/solid/skills/solid-2.0/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content. This `SOURCE.md` and a copy of the repository-root `LICENSE` were added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`, recursive) of the four official Solid 2.0 skills — max score 20/100 LOW, recommendation `SAFE`, complete coverage (4/4 files). This skill has 2 MEDIUM "Agent Snooping / Skill Enumeration" findings for prose pointers to sibling skill paths under `node_modules/solid-js/skills/`; manual triage: it only names the paths as documentation, does not read them, and contains no code. Markdown-only instructions: no scripts, hooks, network tools, credential reads, or `allowed-tools`; reference URLs are documentation links.
- Gate: loading requires the `ask` permission; assigned to the frontend, tester, and reviewer roles.
- Regeneration: install from the pinned commit with `npx skills@1.10.1 add https://github.com/solidjs/solid/tree/3ac4e7b61d38c55b619c376e537a11aa40d619d6/packages/solid/skills/solid-2.0 --copy -y`, place `SKILL.md` under `.opencode/skills/solid-2.0/`, add `LICENSE`, and verify with `.opencode/scripts/skill-verify solid-2.0 .opencode/skills/solid-2.0 .opencode/skills-lock.json`.
- Scope: MIT; keep attribution. The npm `solid-js` package also ships `CHEATSHEET.md` and a generated `solid-2.0-cheatsheet` skill once the dependency is installed.
