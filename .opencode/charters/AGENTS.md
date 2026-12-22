# Dashboard role charters

This directory holds the generic charters for the dashboard web GUI roles (`backend`, `database`, `devops`, `frontend`, `orchestrator`, `reviewer`, `tester`, `uiux-designer`). Each defines the role, scope, boundaries, working method, expected output, and skill assignments.

- Charters are not agent discovery files; active agents live in `../agents/`.
- Keep each charter in lockstep with its active role definition in `../agents/`. Update both in the same task when scope, responsibilities, boundaries, or skill assignments change.
- Keep charters generic: no harness frontmatter, tool names, commands, project paths, stack conventions, or platform behavior.
