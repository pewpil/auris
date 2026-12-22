# design-taste-frontend

- Upstream: https://github.com/Leonxlnx/taste-skill
- Upstream path: `skills/taste-skill`
- Upstream commit: `952435f63acece7d2fcb4b4d3c1786c1c43603e0`
- Upstream commit date: 2026-12-15
- Retrieved: 2026-12-15
- License: MIT
- License URL: https://github.com/Leonxlnx/taste-skill/blob/main/LICENSE
- Installed: project-root `.opencode/skills/design-taste-frontend`, 2026-12-15; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `952435f63acece7d2fcb4b4d3c1786c1c43603e0`, `computedHash` `b10eab0a9684cd09cf34c31ef04a3bf530a5f4404422f9c520d42372d670c7fc`, `installMode` `copy`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content. This `SOURCE.md` and a copy of the repository-root `LICENSE` were added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) — 100/CRITICAL, `DO_NOT_INSTALL`, 48 findings, 93.2% coverage. Manual triage: 24 analysis-evasion findings are reference-coverage limits, 20 prompt-injection findings are example HTML and instructions, plus one YARA match, one system-prompt-leakage finding, and MCP least-privilege/rug-pull findings from unpinned `npx` hints. No hidden exfiltration was found. The 12 `.mjs` scripts drive headless Chrome over CDP, start loopback-only HTTP servers on `127.0.0.1`, reference `cdn.jsdelivr.net` icons and Google Fonts, write `.taste-skill/` markers in the working directory and Chrome profiles under temp, and read `CHROME_PATH` and `TASTE_SKILL_*` environment variables. `SKILL.md` frontmatter declares a Claude Code Stop hook that runs `gate.mjs`; OpenCode does not interpret `hooks`, and the sandbox has no external network.
- Sandbox: run only through `.opencode/scripts/taste-sandbox [--target <project>] <script> [args...]`, with one of `gate`, `shoot`, `start`, `consistency`, `copy-lint`, `moments`, `effects`, `icons`, `perf`, `photos`. The wrapper requires a target under the project root (or an explicitly approved `TASTE_SANDBOX_ALLOWED_ROOT` / `--allowed-root`), copies the target into sandbox tmpfs, clears the environment, strips symlinks, special files, secret directories, `.env`, and key material, blocks non-local URLs, and runs with no network and loopback only. Its only writable host surface is `.sandbox/taste/out`, and only `taste-out/` plus top-level `.taste-skill/*.json` files are promoted after a verifier checks type, magic, JSON validity, secrets, and size.
- Browser: pinned Chromium (Chrome for Testing 160.0.8195.19, Playwright chromium v1259 from `playwright@1.66.0`) installed sandbox-locally under `.sandbox/taste/browsers` by `.opencode/scripts/taste-sandbox-setup`. It is not a project dependency. The Chrome shim adds `--no-sandbox` only inside the bubblewrap boundary.
- Toolchain: Node 26.4.0 from the host nvm installation, bound read-only into the sandbox as `/node`.
- Regeneration: `.opencode/scripts/skill-install design-taste-frontend` reinstalls the skill from the pinned lock commit and verifies it with `.opencode/scripts/skill-verify`.
- Scope: MIT; keep attribution. Assigned to the uiux-designer and frontend roles.
