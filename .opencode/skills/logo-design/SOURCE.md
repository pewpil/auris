# logo-design

- Upstream: https://github.com/kaankiziltug/logo-design-skill
- Upstream path: `skills/logo-design`
- Upstream commit: `e9eaddc07895575253d6663320354a708f53e955`
- Upstream commit date: 2026-11-13
- Retrieved: 2026-11-29
- License: MIT
- License URL: https://github.com/kaankiziltug/logo-design-skill/blob/main/LICENSE
- Modifications: none to the skill content. This `SOURCE.md` and a copy of the repository-root `LICENSE` were added.
- Evaluation: NVIDIA SkillSpector 2.13.7 static scan on the instructions, references, and scripts — 100/CRITICAL raw score, 14 findings. Manual triage: the anti-refusal hits are design text; the credential-access hits are Chrome flags that avoid the real keychain; the subprocess findings are local renderer calls (`rsvg-convert`, `inkscape`, Chrome headless, `qlmanage`) using argument lists, not shell strings. No network access or credential reads were found. The bundled logo library was separately checked for scripts, event handlers, and external references; none were found.
- Caveat: the preview/export scripts execute locally installed rendering tools and a headless browser. Run them only when a preview or export is requested.
