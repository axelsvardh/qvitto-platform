# NNN: Plan

## Today
How the code works now, with file paths. Only what this spec touches.

## Changes
Numbered, with file paths, each naming the ACs it serves.
1. **`path/to/file`**: what changes. *(AC1)*

## How the ACs are proven
- **AC1:** test `AC1: ...` in `path/to/test`.
- Infra or manual ACs: say which run, screenshot or check proves it.

## Rollout and rollback
- How it reaches staging (and later production), and anything to do by hand (env vars, settings).
- How to undo it: revert the PR, plus anything a revert doesn't undo (migrations, data, external settings).

## Risks
What could go wrong, and what we do if it does.
