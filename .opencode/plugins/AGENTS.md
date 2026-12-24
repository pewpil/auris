# OpenCode plugins

Local OpenCode server plugins in this directory are auto-discovered when OpenCode loads this project.

- `model-fallback.ts` implements the subagent fallback chain (DeepSeek V4.1 Flash 1214 → DeepSeek V4.1 Flash 1214 Free) on token exhaustion or provider unavailability through the `session.retry` hook and `session.switchModel`, because OpenCode 2.6.6 has no native fallback-model configuration. Keep its model IDs, agent scope, and error classification aligned with `../AGENTS.md` and `../AGENT_ROLES.md`.
- A switch persists for the rest of the session; primary agents (`build`, `plan`, `chat`) and hidden internal agents are intentionally outside the fallback chains.
- Validate plugin changes with `opencode plugin list --print-logs`, `bun build <file> --external @opencode/plugin`, and a mock-hook unit harness; do not add network access or project dependencies.
- The plugin API is runtime-version sensitive; check the installed OpenCode hook and client shapes before changing calls.
