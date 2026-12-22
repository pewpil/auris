# icon-set-generator

- Upstream: https://github.com/jezweb/claude-skills
- Upstream path: `plugins/design-assets/skills/icon-set-generator`
- Upstream commit: `1260fa7439b36b18dbf16648ccc7fb44783f6c23`
- Upstream commit date: 2026-10-09
- Retrieved: 2026-11-29
- License: MIT
- License URL: https://github.com/jezweb/claude-skills/blob/main/LICENSE
- Modifications: one line added to `SKILL.md` requiring user-supplied strings in the preview page to be HTML-escaped before insertion. This `SOURCE.md` and a copy of the upstream `LICENSE` were added.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan — 0/LOW, SAFE, 0 issues. Manual review found no scripts, executable files, network requests, credential access, external URLs, embedded JavaScript, or event handlers. Only static SVG examples and the SVG namespace URL are present.
- Compatibility: the skill declares `claude-code-only`; OpenCode may still load it, but this is not officially tested by the upstream.
