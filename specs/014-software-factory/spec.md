# 014: Software factory

Owner: Axel
Areas: infra
Issue: #TBD

## Why
The loop (spec → build → CI → review → merge → staging) works, but only because Claude reads `CLAUDE.md` and remembers the rules. Nothing checks them. A PR without a spec, with the wrong title or without an issue link gets the same green CI as a good one. Every spec and PR is also shaped by hand, so they drift: the spec `Status:` lines are stale (001 says "ready for review" but is merged with no tasks done).

## Goal
Every feature goes through the same stations, and CI fails a PR that skips one. Starting a new spec means copying a template, not reading old specs to guess the shape.

## Out of scope
- API lint, a migration check and Dependabot (next spec).
- The `@claude` GitHub workflow (its own spec).
- Changing the board columns or the constitution.
- Checking that every AC has a test in a way that blocks the PR. Infra ACs are proven by runs, not tests, so this is a warning only.

## Acceptance criteria
- **AC1**: Given a PR whose title doesn't start with `NNN: `, then the `Spec gate` check fails and says why.
- **AC2**: Given a PR titled `NNN: ...` where `specs/NNN-*/` doesn't exist or lacks `spec.md`, `plan.md` or `tasks.md`, then the check fails and names what's missing.
- **AC3**: Given a PR whose body has no `Closes #N` (or `Fixes`/`Resolves`), then the check fails.
- **AC4**: Given a PR that changes test files, and the spec has ACs that none of those changed test files name (`ACn:`), then the check passes with a warning listing those ACs.
- **AC5**: Given a revert PR (title starts with `Revert "`) or a PR from Dependabot, then the check passes without the spec rules, so a rollback or security bump is never blocked.
- **AC6**: Given the PR title or body is edited, then the check runs again.
- **AC7**: The check uses only `contents: read`, and PR text reaches the script through env vars, never pasted into a shell command.
- **AC8**: `specs/_template/` holds `spec.md`, `plan.md` and `tasks.md`, the repo has a PR template and a "New spec" issue form, and `docs/factory.md` describes the whole loop on one page.

## Data
None. The check reads the PR title, body and changed file names.

## Open questions
None.
