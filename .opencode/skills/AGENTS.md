# Installed agent skills

Installed skill contents live in `<skill-id>/` and are local only. `../.gitignore` ignores skill contents while keeping tracked `SOURCE.md` provenance, shared license and notice copies, and the authored `design-guidelines/SKILL.md`.

- Every installed skill is pinned in `../skills-lock.json` and has a tracked `SOURCE.md` recording upstream, commit, license, hash, evaluation, gate, and regeneration. Do not edit installed skill contents; reinstall or regenerate instead.
- Use `../scripts/skill-install <skill-id>` to restore or reinstall a pinned skill and `../scripts/skill-verify <skill-id> .opencode/skills/<skill-id> .opencode/skills-lock.json` to verify it.
- Assign every installed skill to at least one active agent in `../agents/` and in `../AGENT_ROLES.md`; `chat` has no skills. See `../AGENTS.md` for the installed sets and role assignments.
- Keep upstream license and attribution files visible; never commit installed skill contents into tracked files.
- New skills require evaluation and the installed security and provenance rules in `../dashboard-guidelines.md` where applicable.
