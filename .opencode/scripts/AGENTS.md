# OpenCode helper scripts

This directory holds executable helper scripts, sandbox wrappers, and bridges for OpenCode workflows: skill installation and verification (`skill-install`, `skill-verify`), sandbox verification and output scripts, `wordcraft-mcp`, `figcraft-mcp`, `solidcraft-mcp`, and related tooling.

- Keep scripts executable and portable; use `$HOME`, XDG variables, environment overrides, or paths relative to the repository instead of machine-specific absolute paths.
- Do not store secrets in scripts or commit generated caches.
- Tools invoke scripts only through permissions explicitly listed in `../opencode.json`; do not broaden shell or edit permissions without need.
- Preserve sandbox isolation and output-verification boundaries; do not bypass them by running the underlying tools directly.
- Check changes with `bash -n` or `node --check` and the script's own verification; keep related documentation and lock files in sync.
