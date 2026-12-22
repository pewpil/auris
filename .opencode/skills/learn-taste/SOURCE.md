# learn-taste

- Upstream: https://github.com/emilkowalski/skills
- Upstream path: `skills/learn-taste`
- Upstream commit: `8660acef2380863cd8a6f40febd208e4f396d0d2`
- Upstream commit date: 2026-12-13
- Retrieved: 2026-12-15
- License: MIT
- License URL: https://github.com/emilkowalski/skills/blob/main/LICENSE
- Installed: project-root `.opencode/skills/learn-taste`, 2026-12-15; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `8660acef2380863cd8a6f40febd208e4f396d0d2`, `computedHash` `0aab0d9315aa10e211c3a43b66d8bf5924257777767e483773f2409576ccab83`, `installMode` `copy`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content. This `SOURCE.md` and a copy of the repository-root `LICENSE` were added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of the 22-skill repository — 100/CRITICAL, `DO_NOT_INSTALL`, 21 findings, 81.2% partial coverage. Manual triage: 10 prompt-injection and 2 YARA findings are the skills' own defense against repository prompt injection; 1 excessive-agency finding is "Never fix them without asking"; 2 anti-refusal findings are design-tone guidance; 4 hidden-instruction findings are zero-width spaces before code fences in `improve-animations/PLAN-TEMPLATE.md` and 1 is an intentional ZWJ emoji example in `break-ui/CATALOG.md`; 5 MCP rug-pull findings are unpinned `npx expo install` and `npx playwright-core`/`npm i -D playwright-core` install hints. No malicious code, exfiltration, hooks, scripts, or MCP servers were found. Instruction-only skill: no executable scripts, no network fetches, and no `allowed-tools`; reference URLs are documentation links only.
- Behavior: Reads the current conversation; when the user asks, may read earlier Claude Code session transcripts under `~/.claude/projects/`. Writes `DESIGN.md`, a project skill, or a check only after approval and never edits component code. `disable-model-invocation: true` is a Claude Code field that OpenCode does not interpret.
- Gate: loading requires the `ask` permission in `.opencode/opencode.json`; dependency installations and session-transcript reads require explicit user approval.
- Regeneration: `.opencode/scripts/skill-install learn-taste` reinstalls the skill from the pinned lock commit and verifies it with `.opencode/scripts/skill-verify`.
- Scope: MIT; keep attribution. Assigned to the frontend, and uiux-designer roles.
