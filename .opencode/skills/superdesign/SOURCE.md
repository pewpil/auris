# superdesign

- Upstream: https://github.com/superdesigndev/superdesign-skill
- Upstream path: `skills/superdesign`
- Upstream commit: `f9f05cd988c247dce6c072eaf9ac6b162f2ffc4b`
- Upstream commit date: 2026-08-21
- Retrieved: 2026-11-29
- License: MIT
- License URL: https://github.com/superdesigndev/superdesign-skill/blob/main/LICENSE
- Modifications: replaced every `npx --yes @superdesign/cli@latest` invocation with the globally installed `superdesign` CLI (0.14.0) to avoid running an unpinned package on each call. Added a project override allowing placeholder or invented copy and logos when the project has none; existing project copy, logos, tokens, and brand assets win. This `SOURCE.md` and a copy of the upstream `LICENSE` were added.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan after modification — 14/LOW, recommendation SAFE. The four MEDIUM “autonomous decision making” findings are workflow instructions and were manually triaged. Manual review found no executable files and no hidden network or credential access. The skill sends selected source context and assets to superdesign.dev with user approval; it requires the global `superdesign` CLI and login.
- Scope: vendored MIT skill; it writes `.superdesign/` in the project and uploads explicitly selected design context to the Superdesign service.
