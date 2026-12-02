# Auris PCB layout workspace

This repository is retained for PCB layout. The rest of Auris' development has moved elsewhere; the KiCad project and its fabrication outputs are produced here.

The `kicad-happy` skill is installed under `.opencode/skills/kicad-happy/`, and the KiCad MCP server is configured in `opencode.json` as the `kicad` server.

## No hard-coded absolute paths

Never write machine-specific absolute paths into project configuration files, setup scripts, project files, or reusable documentation. This includes paths such as `/home/<user>/...`, `/Users/<user>/...`, and `C:\Users\<user>\...`.

This rule applies to:

- project-level configs, scripts, and examples
- OpenCode config (`opencode.json`, MCP `command`/`args`, instruction paths)
- any other project file that may be reused on another machine

Use portable forms instead:

- `PATH` lookup for executables: `"command": ["vv-mcp"]`
- home-relative paths: `~/...` or `$HOME/...`
- tool-supported environment expansion: `{env:HOME}`, `${HOME}`, etc.
- XDG base directories: `$XDG_CONFIG_HOME`, `$XDG_DATA_HOME`, ...
- paths relative to the config or project file

If a tool genuinely requires an absolute path, derive it at runtime from `$HOME`, an XDG variable, or another environment variable. Never bake in a username or a machine-specific directory.

When editing an existing project file, check for hard-coded absolute paths and replace them with a portable form when it is safe to do so. If an absolute path is unavoidable, document why and derive it from the environment.
