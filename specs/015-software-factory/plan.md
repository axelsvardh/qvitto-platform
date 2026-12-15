# 015: Plan

## Today
- `.github/workflows/ci.yml` runs customer lint and tests and API tests, then mentions Axel. It doesn't look at the PR title, body or spec.
- `main` is protected by the `Protect main` ruleset (PR required, `Customer app` and `API` checks).
- Spec `Status:` lines are written once and never updated, so they're wrong after merge.
- There are no templates under `.github/` or `specs/`.

## Changes
1. **`tools/spec-gate/gate.mjs`**: a dependency-free Node script. It exports `checkPr({ title, body, author, changedFiles, readFile, listSpecDirs })`, which returns `{ errors, warnings }`, so it can be tested without GitHub. *(AC1–AC5)*
2. **`tools/spec-gate/run.mjs`**: reads `PR_TITLE`, `PR_BODY`, `PR_AUTHOR` from env and the changed files from `git diff --name-only BASE...HEAD`, prints errors as `::error::` and warnings as `::warning::`, and writes a summary. *(AC7)*
3. **`tools/spec-gate/gate.test.mjs`**: `node:test` tests, one per AC, named `AC1: ...`. Run with `node --test "tools/**/*.test.mjs"`. *(AC1–AC5)*
4. **`.github/workflows/spec-gate.yml`**: its own workflow, on `pull_request` types `opened, edited, synchronize, reopened, ready_for_review`. It's separate from `CI` so editing a PR description doesn't rerun the app tests or post another ready-for-review comment. It runs the tests, then the gate. *(AC6, AC7)*
5. **Templates**: `specs/_template/{spec,plan,tasks}.md`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/spec.yml`. *(AC8)*
6. **Docs**: add `docs/factory.md`, point `CLAUDE.md`, `specs/README.md` and `README.md` at both, and drop the stale `Status:` convention (the board is the only status). *(AC8)*

## How the ACs are proven
- **AC1–AC5:** tests in `tools/spec-gate/gate.test.mjs`.
- **AC6:** edit this PR's description and watch the check rerun.
- **AC7:** read `spec-gate.yml`.
- **AC8:** the files exist (read the PR diff).

## Rollout and rollback
- After merge, Axel adds `Spec gate` to the required checks in the `Protect main` ruleset (a repo setting, not code).
- Rollback: revert the PR. A revert PR passes the gate by design (AC5). If the gate itself is broken, remove it from the ruleset first.

## Risks
- **The gate blocks a legit PR** (a typo fix with no spec). That's intended: "no spec, no PR". If it gets in the way, add a small `000-housekeeping` spec rather than a bypass label.
- **Spec-only PRs** (writing a spec for review) have no tests yet, so AC4 has nothing to warn about. That's fine.
