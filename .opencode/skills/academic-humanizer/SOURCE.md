# academic-humanizer

- Upstream: https://github.com/AIScientists-Dev/academic-humanizer
- Upstream path: repository root (`SKILL.md`)
- Upstream commit: `4055cde3ef36c60e2deffde5eb73a50bc0d27c64`
- Upstream commit date: 2026-12-10
- Retrieved: 2026-12-22
- License: MIT
- License URL: https://github.com/AIScientists-Dev/academic-humanizer/blob/main/LICENSE
- Installed: project-root `.opencode/skills/academic-humanizer`, 2026-12-22; contents gitignored, only `SOURCE.md` tracked
- Lock: `.opencode/skills-lock.json` pins commit `4055cde3ef36c60e2deffde5eb73a50bc0d27c64`, `computedHash` `e9bd0f0ac02a511dd01298f636bacfd71a2b99bd2b03146b5cd704b5eec57c45`, `installMode` `copy`, `skillPath` `SKILL.md`
- Lock note: `SOURCE.md` is a local provenance file and is not part of the upstream hash; the `LICENSE` file is excluded from the hash. Restore `SOURCE.md` from git after `skills install` or `skills update` replaces the folder.
- Modifications: none to the skill content; the vendored files are byte-identical to the upstream commit. This `SOURCE.md` was added for provenance.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan (`--no-llm`) of `.opencode/skills/academic-humanizer` — 5/LOW, recommendation `SAFE`, 1 finding, coverage 100.0% (9/9 components). Manual triage: a MEDIUM `Data Exfiltration` finding on the star-history badge image URL `https://api.star-history.com/` in `README.md`; the URL is documentation-only and absent from `SKILL.md`, and the skill is instruction-only Markdown with no scripts, hooks, network tools, or credential access. Static review cannot prove safety.
- Gate: loading requires the `ask` permission; assigned to `hci-research`.
- Regeneration: `.opencode/scripts/skill-install academic-humanizer` reinstalls the skill from the pinned commit into `.opencode/skills/academic-humanizer` and verifies the installed hash against `.opencode/skills-lock.json`.
- Scope: MIT, copyright (c) 2026 AIScientists-Dev; keep attribution. The LICENSE notes it builds on "humanizer" by blader (MIT) and adopts standards from ARMS. The shared tracked license copy is `.opencode/skills/LICENSE-aiscientists-dev-academic-humanizer`.
