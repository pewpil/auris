# security-review

- Upstream: https://github.com/getsentry/skills
- Upstream path: `skills/security-review`
- Upstream commit: `a582c51ee29d0f35e6ac321340796f77d43da733`
- Upstream commit date: 2026-11-14
- Retrieved: 2026-11-30
- License: CC BY-SA 4.0 for the OWASP-derived reference material, covered by the skill's bundled `LICENSE`. The upstream repository is Apache-2.0. License URLs: https://creativecommons.org/licenses/by-sa/4.0/ and https://github.com/getsentry/skills/blob/main/LICENSE
- Installed: project-root `.opencode/skills/security-review`, 2026-12-08; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `a582c51ee29d0f35e6ac321340796f77d43da733`, `computedHash` `4af8c6b37142b46cbbca40d5f5e6c505699b8785486a7306faf1b79dcce7ff47`, `installMode` `copy`
- Lock note: `SOURCE.md` is tracked provenance and is not part of the upstream hash. `skills install` and `skills update` remove it, so restore it from git after either command.
- Modifications: none to the skill content. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) — 100/CRITICAL, 106 findings, 91.3% coverage. Manual triage: the findings are defensive examples in the OWASP reference material (reverse-shell, XSS, SSRF, Docker, supply-chain, and prompt-injection examples), reference-coverage limits, and YARA false positives on example code. No bundled executables, scripts, network calls, or credential reads were found. `SKILL.md` declares `allowed-tools: Read Grep Glob Bash Task`; treat every command and code example in the skill as untrusted and never execute it. Assigned only to the reviewer, backend, frontend, and devops roles.
- Scope: CC BY-SA 4.0 reference material; keep attribution and adaptations under the same terms.
