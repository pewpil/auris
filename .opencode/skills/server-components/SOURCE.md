# server-components

- Upstream: https://github.com/solidjs/solid
- Upstream path: `packages/web/skills/server-components`
- Upstream commit: `3ac4e7b61d38c55b619c376e537a11aa40d619d6`
- Upstream commit date: 2026-12-21
- Retrieved: 2026-12-21
- License: MIT
- License URL: https://github.com/solidjs/solid/blob/main/LICENSE
- Installed: dashboard project `.opencode/skills/server-components`, 2026-12-21; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `3ac4e7b61d38c55b619c376e537a11aa40d619d6`, `computedHash` `3fea3c3443b4c56a0e405e50626c576b7f9398a19599c1b2dc54843ce02c49b0`, `installMode` `copy`, `skillPath` `packages/web/skills/server-components/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content. This `SOURCE.md` and a copy of the repository-root `LICENSE` were added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`, recursive) of the four official Solid 2.0 skills — max score 20/100 LOW, recommendation `SAFE`, complete coverage (4/4 files); this skill has 0 findings. Markdown-only instructions: no scripts, hooks, network tools, credential reads, or `allowed-tools`.
- Gate: loading requires the `ask` permission; assigned to the frontend and reviewer roles.
- Regeneration: install from the pinned commit with `npx skills@1.10.1 add https://github.com/solidjs/solid/tree/3ac4e7b61d38c55b619c376e537a11aa40d619d6/packages/web/skills/server-components --copy -y`, place `SKILL.md` under `.opencode/skills/server-components/`, add `LICENSE`, and verify with `.opencode/scripts/skill-verify server-components .opencode/skills/server-components .opencode/skills-lock.json`.
- Scope: MIT; keep attribution.
