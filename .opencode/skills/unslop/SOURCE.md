# unslop

- Upstream: https://github.com/heydamir/unslop
- Upstream path: `skills/unslop`
- Upstream commit: `8091f22aaf303843caf45528541f746b4767e3de`
- Upstream commit date: 2026-12-04
- Retrieved: 2026-12-08
- License: CC BY 4.0
- License URL: https://github.com/heydamir/unslop/blob/main/LICENSE
- Installed: project-root `.opencode/skills/unslop`, 2026-12-08; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `8091f22aaf303843caf45528541f746b4767e3de`, `computedHash` `304629915f4c8a94e67a467c3b4d2bfe25d092de900a08441aacf0737b7db604`, `installMode` `copy`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content. This `SOURCE.md` and a copy of the repository-root `LICENSE` were added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) — 45/MEDIUM, CAUTION, 4 findings, 76.9% coverage. Manual triage: one incomplete-reference finding for a bundled `.webp` example, two unpinned `npx playwright` install hints in script error messages, and one finding that the skill declares no `allowed-tools`/permissions despite using environment and network capabilities. No credential access, secret reads, or exfiltration were found. `scripts/snapshot.mjs` reads the target page and its local assets, fetches the live page's assets, then writes an HTML snapshot and screenshot. `scripts/story.mjs` starts a loopback-only server on `127.0.0.1`, drives Playwright, invokes `ffmpeg` through `execFileSync`, and writes and removes its own `.story-frames` directory; `scripts/story-path.mjs` guards the story server against path traversal and symlink escapes.
- Scope: CC BY 4.0; keep the attribution and link back when copying or adapting. Optional Playwright, Chromium, and `ffmpeg` are not project dependencies; install them only with explicit approval, in the sandbox. Network access is limited to the page being snapshotted and any image service the user explicitly connects. Assigned to the uiux-designer and frontend roles.
