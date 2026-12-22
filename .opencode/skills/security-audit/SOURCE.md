# security-audit

- Upstream: https://github.com/cloudflare/security-audit-skill
- Upstream path: `skills/security-audit`
- Upstream commit: `c1c8a8c1471069fb0e188eeaff69b8e8db6564a8`
- Upstream commit date: 2026-09-14
- Retrieved: 2026-11-29
- License: MIT
- License URL: https://github.com/cloudflare/security-audit-skill/blob/main/LICENSE
- Installed: project-root `.opencode/skills/security-audit`, 2026-12-08; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `c1c8a8c1471069fb0e188eeaff69b8e8db6564a8`, `computedHash` `8513eb3b2c39b8d05ef4f47b32ef4d18280b93a5efb91d8df6272f7435034af5`, `installMode` `copy`
- Lock note: `SOURCE.md` and the added `LICENSE` copy are local provenance files and are not part of the upstream hash. `skills install` and `skills update` remove them, so restore them from git after either command.
- Modifications: none to the skill content. This `SOURCE.md` and a copy of the repository-root `LICENSE` were added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) — 100/CRITICAL, 14 findings, 75% coverage. Manual triage: the findings are attack-class reference text and defensive validation tests. The production validators, `validate-findings.cjs` and `validate-coverage-ledger.cjs`, read a caller-supplied JSON file, use bounded parsing, and make no network, `child_process`, or `eval` calls. The two `.test.cjs` files create temporary fixture directories, spawn Node to run the validators, and remove their own temporary directories. Run the validators only on generated audit artifacts and only inside the sandbox; full audit mode defaults its output to `~/security-audit-skill/<repo>/run-<N>`, so pass an explicit sandbox-local output directory and do not use the host home. Assigned only to the reviewer and devops roles.
- Scope: trusted security gate skill. Its bundled scripts are not pre-approved for arbitrary use; the sandbox rules in `AGENTS.md` apply.
