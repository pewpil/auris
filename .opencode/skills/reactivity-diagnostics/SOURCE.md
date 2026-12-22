# reactivity-diagnostics

- Upstream: https://github.com/solidjs/solid
- Upstream path: `packages/solid/skills/reactivity-diagnostics`
- Upstream commit: `3ac4e7b61d38c55b619c376e537a11aa40d619d6`
- Upstream commit date: 2026-12-21
- Retrieved: 2026-12-21
- License: MIT
- License URL: https://github.com/solidjs/solid/blob/main/LICENSE
- Installed: dashboard project `.opencode/skills/reactivity-diagnostics`, 2026-12-21; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `3ac4e7b61d38c55b619c376e537a11aa40d619d6`, `computedHash` `c7971ef7dbc5ca1b417f80177e2f36bc6e039afe460a4a48ab37147dcc845550`, `installMode` `copy`, `skillPath` `packages/solid/skills/reactivity-diagnostics/SKILL.md`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content. This `SOURCE.md` and a copy of the repository-root `LICENSE` were added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`, recursive) of the four official Solid 2.0 skills — max score 20/100 LOW, recommendation `SAFE`, complete coverage (4/4 files). This skill has 1 HIGH "Anti-Refusal" heuristic finding on the phrase "does not warn" at line 171; manual triage: the phrase explains that rethrowing `NotReadyError` avoids a diagnostic, not an instruction to omit warnings. Markdown-only instructions: no scripts, hooks, network tools, credential reads, or `allowed-tools`; reference URLs are documentation links.
- Gate: loading requires the `ask` permission; assigned to the frontend, tester, and reviewer roles.
- Regeneration: install from the pinned commit with `npx skills@1.10.1 add https://github.com/solidjs/solid/tree/3ac4e7b61d38c55b619c376e537a11aa40d619d6/packages/solid/skills/reactivity-diagnostics --copy -y`, place `SKILL.md` under `.opencode/skills/reactivity-diagnostics/`, add `LICENSE`, and verify with `.opencode/scripts/skill-verify reactivity-diagnostics .opencode/skills/reactivity-diagnostics .opencode/skills-lock.json`.
- Scope: MIT; keep attribution.
