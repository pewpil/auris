---
description: Create a git commit with a consistent message
agent: orchestrator
subagent: true
---

Create a git commit for the current changes. Do not push.

Use `type(scope): summary` with one of these types: `feat`, `fix`, `docs`, `chore`, `refactor`, or `test`. The scope is optional.

Prefer to explain WHY something was done from an end user or project perspective instead of WHAT was done. Do not use generic messages; be very specific about what changed and why.

Stage only the changes that belong to the request. Leave unrelated changes uncommitted and say so. If there are conflicts, DO NOT FIX THEM; report the conflict and stop. Do not rewrite history.

Before committing, review `git status --short` and the diffs. After committing, report the commit hash and the files changed.

## GIT STATUS --short

!`git status --short`

## GIT LOG

!`git log -5 --oneline`

## GIT DIFF

!`git diff`

## GIT DIFF --cached

!`git diff --cached`
