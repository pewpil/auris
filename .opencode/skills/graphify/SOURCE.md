# graphify

- Upstream: https://github.com/Graphify-Labs/graphify
- Upstream path: `skills/graphify`
- Upstream commit: `27692ddcecec0e183315329e8f418a7c1ff62244`
- Upstream commit date: 2026-12-13
- Retrieved: 2026-12-14
- License: Apache-2.0
- License URL: https://github.com/Graphify-Labs/graphify/blob/main/LICENSE
- Installed: project-root `.opencode/skills/graphify`, 2026-12-14; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `27692ddcecec0e183315329e8f418a7c1ff62244`, `computedHash` `452a6b2af2a109876bf2cb246579e09fe6f4d55e19cfc011a77134558f11b30e`, `installMode` `copy`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content. This `SOURCE.md` and a copy of the repository-root `LICENSE` were added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) on the skill — 100/CRITICAL, `DO_NOT_INSTALL`, 14 findings, 77.8% coverage. Manual triage: excessive-agency and tool-misuse findings from the raw shell blocks, plus unpinned `graphifyy` install hints. No malicious exfiltration was found, but the default workflow installs and runs a broad CLI. Approved only as a pinned, code-only, sandboxed exception.
- CLI scan: a targeted SkillSpector scan of the pinned package entry, installer, security, query-log, LLM, PR, export, and transcribe modules — 100/CRITICAL, `DO_NOT_INSTALL`, 59 findings, 91.7% coverage. The full-wheel scan was stopped after 11 minutes. Manual triage: the findings are real capabilities (installer writes, subprocess calls, provider environment variables, SSRF guards), not hidden exfiltration. The sandbox clears the environment, disables all LLM backends, blocks installer/exporter/hook/URL subcommands, and has no network.
- Sandbox: run only through `.opencode/scripts/graphify-sandbox`, and only the `gfy` entrypoint. The wrapper requires a target under the project root (or an explicitly approved `GRAPHIFY_SANDBOX_ALLOWED_ROOT` / `--allowed-root`), uses a target copy and cache in sandbox tmpfs, has no network, no host home, `GRAPHIFY_BACKEND=none`, `GRAPHIFY_NO_AUTO_REFRESH=1`, and `GRAPHIFY_QUERY_LOG_DISABLE=1`. It clears the environment, removes symlinks, special files, docs/media, secret directories, and `.env`/key material, and blocks installer, exporter, hook, URL, and LLM flags. The CLI runs as `python -I -m graphify` from a fixed entrypoint, so target files cannot shadow the installed package, and the environment preflight verifies `graphifyy==0.9.130` against its RECORD hashes and rejects unexpected site-packages startup files; `.opencode/scripts/requirements.lock` pins all runtime dependencies with hashes. The output verifier rejects symlinks, secrets, host paths, and active content, and promotes only top-level `graph.json`, `manifest.json`, and `GRAPH_REPORT.md` to `.sandbox/graphify/out/graphify-out/`. Do not use docs, papers, images, audio/video, URL ingestion, hooks, or API keys.
- CLI: `graphifyy==0.9.130`, wheel SHA256 `2c591e202f0b90f5f48cd29243ecbd064673795af09d38e911c3747d38b24846`; provision it with `.opencode/scripts/graphify-sandbox-setup` and the hashed `.opencode/scripts/requirements.lock`.
- Regeneration: `.opencode/scripts/graphify-skill-install` reinstalls the skill from the pinned lock commit and verifies the installed skill hash against `.opencode/skills-lock.json` with `.opencode/scripts/graphify-skill-verify`.
- Scope: Apache-2.0; keep attribution. Assigned to the reviewer role only.
