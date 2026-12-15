<!-- Title: `NNN: <spec title>`. The Spec gate check fails without it. -->

Closes #

**Spec:** `specs/NNN-name/`

## What changed
One or two sentences. The spec says why; this says what.

## Acceptance criteria
| AC | How it's proven |
|---|---|
| AC1 | test `AC1: ...` in `path` |
| AC2 | run / screenshot / manual check: ... |

## Checklist
- [ ] Every task in `tasks.md` is ticked, or marked as Axel's
- [ ] Lint and tests pass locally
- [ ] No secrets, `.env` files or personal data in the diff
- [ ] Migrations (if any) are safe to deploy before the code, or the plan says why not

## Rollback
Revert this PR. Anything a revert doesn't undo (migrations, data, settings):
